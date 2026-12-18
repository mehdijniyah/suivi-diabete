// Fonction Supabase « alertes » : appelée chaque minute par pg_cron.
// Demande à la base les alertes à envoyer (due_alerts) puis envoie les notifications push.
//
// Secrets nécessaires (Edge Functions > Secrets) :
//   VAPID_KEYS   clés VAPID au format JSON (publicKey / privateKey en JWK)
//   CRON_SECRET  mot de passe partagé avec la tâche pg_cron
//   VAPID_CONTACT (facultatif) adresse https:// ou mailto: de contact
// Fournis automatiquement par Supabase : SUPABASE_DB_URL
import postgres from "npm:postgres@3.4.5";
import * as webpush from "jsr:@negrel/webpush@0.5.0";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 2 });
const vapidKeys = await webpush.importVapidKeys(JSON.parse(Deno.env.get("VAPID_KEYS")!), { extractable: false });
const appServer = await webpush.ApplicationServer.new({
  contactInformation: Deno.env.get("VAPID_CONTACT") ?? "https://mehdijniyah.github.io/suivi-diabete/",
  vapidKeys,
});

type Alert = { endpoint: string; p256dh: string; auth: string; title: string; body: string; tag: string; action: string };

async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([a, b].map((x) => crypto.subtle.digest("SHA-256", enc.encode(x))));
  const va = new Uint8Array(ha), vb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < va.length; i++) diff |= va[i] ^ vb[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("CRON_SECRET") ?? "";
  if (!secret || !(await constantTimeEqual(req.headers.get("x-cron-secret") ?? "", secret))) {
    return new Response("Accès refusé", { status: 403 });
  }

  const rows = await sql<Alert[]>`select * from public.due_alerts()`;
  let sent = 0, gone = 0, failed = 0;

  await Promise.all(rows.map(async (a) => {
    const payload = JSON.stringify({ title: a.title, body: a.body, tag: a.tag, action: a.action });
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
