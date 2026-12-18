// Fonction Supabase « alertes » (Îlot)
//  - POST /alertes          appelée chaque minute par pg_cron : envoie les notifications dues
//  - POST /alertes/action   boutons des notifications (« C'est fait », « Dans 15 min »),
//                           touchés sur le téléphone ou la montre ; protégés par un jeton signé
//
// Secrets nécessaires (Edge Functions > Secrets) :
//   VAPID_KEYS   clés VAPID au format JSON (publicKey / privateKey en JWK)
//   CRON_SECRET  mot de passe partagé avec la tâche pg_cron
//   VAPID_CONTACT (facultatif) adresse https:// ou mailto: de contact
// Fournis automatiquement par Supabase : SUPABASE_DB_URL, SUPABASE_URL
import postgres from "npm:postgres@3.4.5";
import * as webpush from "jsr:@negrel/webpush@0.5.0";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const vapidKeys = await webpush.importVapidKeys(JSON.parse(Deno.env.get("VAPID_KEYS")!), { extractable: false });
const appServer = await webpush.ApplicationServer.new({
  contactInformation: Deno.env.get("VAPID_CONTACT") ?? "https://mehdijniyah.github.io/suivi-diabete/",
  vapidKeys,
});

type Alert = {
  endpoint: string; p256dh: string; auth: string; title: string; body: string; tag: string; action: string;
  pid: string; lday_out: Date | string | null; aud: string;
};

const enc = new TextEncoder();
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const isoDay = (d: Date | string | null) => !d ? "" : typeof d === "string" ? d.slice(0, 10) : d.toISOString().slice(0, 10);

// Clé des jetons des boutons, dérivée du secret de la tâche planifiée
let tokenKey: CryptoKey | null = null;
async function getTokenKey(): Promise<CryptoKey> {
  if (tokenKey) return tokenKey;
  const base = await crypto.subtle.importKey("raw", enc.encode(Deno.env.get("CRON_SECRET") ?? ""), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const raw = new Uint8Array(await crypto.subtle.sign("HMAC", base, enc.encode("ilot-boutons-v1")));
  tokenKey = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return tokenKey;
}
type Claims = { p: string; d: string; k: "ins" | "gly"; x: number };
async function makeToken(c: Claims): Promise<string> {
  const body = b64url(enc.encode(JSON.stringify(c)));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await getTokenKey(), enc.encode(body)));
  return body + "." + b64url(sig);
}
async function readToken(t: unknown): Promise<Claims | null> {
  if (typeof t !== "string" || t.length > 600) return null;
  const [body, sig] = t.split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await getTokenKey(), fromB64url(sig), enc.encode(body));
    if (!ok) return null;
    const c = JSON.parse(new TextDecoder().decode(fromB64url(body))) as Claims;
    if (typeof c.p !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(c.d) || !["ins", "gly"].includes(c.k) || !(c.x > Date.now())) return null;
    return c;
  } catch { return null; }
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type" };
const reply = (o: Record<string, unknown>, status = 200) => Response.json(o, { status, headers: CORS });

async function handleAction(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return reply({ erreur: "méthode" }, 405);
  let input: { token?: unknown; action?: unknown } = {};
  try { input = JSON.parse(await req.text()); } catch { /* corps invalide */ }
  const c = await readToken(input.token);
  if (!c) return reply({ title: "Rappel expiré", message: "Ouvrez Îlot pour noter.", open: true }, 403);

  if (input.action === "done" && c.k === "ins") {
    const [{ r }] = await sql`select public.confirm_injection(${c.p}::uuid, ${c.d}::date) as r`;
    switch (r.status) {
      case "ok": return reply({ status: "ok", title: "Injection enregistrée ✓",
        message: `${String(r.dose).replace(".0", "").replace(".", ",")} unités${r.insulin ? " de " + r.insulin : ""} à ${r.time}. C'est noté, merci !` });
      case "deja": return reply({ status: "deja", title: "Injection déjà notée",
        message: "Une injection est déjà enregistrée aujourd'hui. Rien n'a été ajouté." });
      case "sans-dose": return reply({ status: r.status, title: "Dose habituelle inconnue",
        message: "Ouvrez Îlot pour noter votre injection.", open: true });
      default: return reply({ status: r.status, title: "Rappel expiré", message: "Ouvrez Îlot pour noter.", open: true });
    }
  }
  if (input.action === "snooze") {
    const [{ r }] = await sql`select public.snooze_alert(${c.p}::uuid, ${c.k}, ${c.d}::date) as r`;
    if (r.status === "ok") return reply({ status: "ok", title: "D'accord, je vous le rappelle dans 15 minutes", message: "", quiet: true });
    if (r.status === "trop") return reply({ status: "trop", title: "Pensez à le faire maintenant", message: "Le rappel a déjà été repoussé plusieurs fois aujourd'hui.", open: true });
    return reply({ status: r.status, title: "Rappel expiré", message: "Ouvrez Îlot pour noter.", open: true });
  }
  return reply({ erreur: "action inconnue" }, 400);
}

async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([a, b].map((x) => crypto.subtle.digest("SHA-256", enc.encode(x))));
  const va = new Uint8Array(ha), vb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < va.length; i++) diff |= va[i] ^ vb[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (new URL(req.url).pathname.endsWith("/action")) return handleAction(req);
  const secret = Deno.env.get("CRON_SECRET") ?? "";
  if (!secret || !(await constantTimeEqual(req.headers.get("x-cron-secret") ?? "", secret))) {
    return new Response("Accès refusé", { status: 403 });
  }

  const rows = await sql<Alert[]>`select * from public.due_alerts()`;
  let sent = 0, gone = 0, failed = 0;

  await Promise.all(rows.map(async (a) => {
    const msg: Record<string, unknown> = { title: a.title, body: a.body, tag: a.tag, action: a.action };
    // Boutons pour la personne suivie (affichés aussi sur la montre connectée)
    if (a.aud === "owner" && (a.action === "ins" || a.action === "gly") && a.pid && a.lday_out) {
      msg.token = await makeToken({ p: a.pid, d: isoDay(a.lday_out), k: a.action, x: Date.now() + 20 * 3600e3 });
      msg.api = (Deno.env.get("SUPABASE_URL") ?? "") + "/functions/v1/alertes/action";
      msg.actions = a.action === "ins"
        ? [{ action: "done", title: "C'est fait" }, { action: "snooze", title: "Dans 15 min" }]
        : [{ action: "gly", title: "Noter ma glycémie" }, { action: "snooze", title: "Dans 15 min" }];
    }
    const payload = JSON.stringify(msg);
    try {
      await appServer.subscribe({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } })
        .pushTextMessage(payload, { urgency: webpush.Urgency.High, ttl: 6 * 3600, topic: a.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) });
      sent++;
    } catch (err) {
      const status = err instanceof webpush.PushMessageError ? err.response.status : 0;
      if (status === 404 || status === 410) {
        // Téléphone désinstallé ou notifications désactivées : on oublie cet abonnement
        await sql`delete from public.push_subscriptions where endpoint = ${a.endpoint}`;
        gone++;
      } else {
        failed++;
        console.error("Échec d'envoi", status, String(err));
      }
    }
  }));

  return Response.json({ alertes: rows.length, envoyees: sent, abonnements_supprimes: gone, echecs: failed });
});
