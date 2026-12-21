/* =====================================================================
   Îlot — compte en ligne (Supabase)
   Connexion, carnet partagé avec la famille, synchronisation hors ligne.
   Si config.js n'est pas rempli, l'application reste 100 % locale.
   ===================================================================== */
(function () {
  const cfg = window.SUPABASE_CONFIG || {};
  if (!cfg.url || !cfg.anonKey || !window.supabase || window.DEMO_MODE) return;

  const sb = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  const APP_URL = location.origin + location.pathname;
  const st = { user: null, pid: null, role: null, memberships: [], channel: null, syncing: false, again: false, lastSync: null, error: null };

  const K = {
    active: 'sd.activePatient',
    entries: pid => 'sd.entries.' + pid,
    since: pid => 'sd.since.' + pid,
    dels: pid => 'sd.pendingDeletes.' + pid,
    setPending: pid => 'sd.settingsPending.' + pid,
    viewerSent: 'sd.viewerNotified',
  };

  document.body.classList.add('cloud', 'booting');
  show('boot');

  /* ---------------- Messages d'erreur en français ---------------- */
  function frError(err) {
    const m = String((err && (err.message || err.error_description)) || err || '');
    if (/Invalid login credentials/i.test(m)) return 'Email ou mot de passe incorrect.';
    if (/Email not confirmed/i.test(m)) return 'Email pas encore confirmé : cliquez sur le lien reçu par email, puis reconnectez-vous.';
    if (/already registered|already exists/i.test(m)) return 'Un compte existe déjà avec cet email. Connectez-vous.';
    if (/Password should be|weak password|at least/i.test(m)) return 'Mot de passe trop faible : 8 caractères minimum.';
    if (/valid email|invalid email|Unable to validate email/i.test(m)) return 'Adresse email invalide.';
    if (/rate limit|too many|security purposes/i.test(m)) return 'Trop de tentatives. Patientez une minute puis réessayez.';
    if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Pas de connexion internet.';
    if (/Registration failed|push service|AbortError/i.test(m)) return 'le service de notifications du téléphone a refusé l\'inscription';
    if (/service worker indisponible/i.test(m)) return 'application pas encore prête, rouvrez-la';
    if (/Code invalide/i.test(m)) return 'Code invalide ou expiré. Demandez un nouveau code.';
    if (/Trop de codes/i.test(m)) return 'Trop de codes en attente : patientez qu\'ils soient utilisés.';
    return m || 'Une erreur est survenue.';
  }
  const msg = (el, text, kind = 'bad') => { $(el).innerHTML = text ? `<div class="alert ${kind}">${esc(text)}</div>` : ''; };
  const busy = (btn, on, label) => { btn.disabled = on; if (label) btn.textContent = label; };

  /* ---------------- Écran de connexion ---------------- */
  let authMode = 'login';
  function setAuthMode(mode) {
    authMode = mode;
    $('#auth-seg').hidden = mode === 'newpass' || mode === 'forgot';
    $('#auth-seg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    $('#a-name-wrap').hidden = mode !== 'signup';
    $('#a-email-wrap').hidden = mode === 'newpass';
    $('#a-pass-wrap').hidden = mode === 'forgot';
    $('#a-pass-hint').hidden = !(mode === 'signup' || mode === 'newpass');
    $('#a-pass').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    $('#a-forgot').textContent = mode === 'forgot' ? '← Retour à la connexion' : 'Mot de passe oublié ?';
    $('#a-forgot').hidden = mode === 'newpass';
    const t = { login: ['Connexion', 'Se connecter'], signup: ['Créer un compte', 'Créer mon compte'],
                forgot: ['Mot de passe oublié', 'Recevoir un lien par email'], newpass: ['Nouveau mot de passe', 'Enregistrer'] }[mode];
    $('#auth-title').textContent = t[0]; $('#a-submit').textContent = t[1];
    msg('#auth-msg', '');
  }
  $('#auth-seg').onclick = e => { const b = e.target.closest('button'); if (b) setAuthMode(b.dataset.mode); };
  $('#a-forgot').onclick = () => setAuthMode(authMode === 'forgot' ? 'login' : 'forgot');

  $('#f-auth').onsubmit = async ev => {
    ev.preventDefault();
    const email = $('#a-email').value.trim().toLowerCase();
    const password = $('#a-pass').value;
    const name = $('#a-name').value.trim();
    if (authMode !== 'newpass' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return msg('#auth-msg', 'Entrez une adresse email valide.');
    if (authMode !== 'forgot' && password.length < 8) return msg('#auth-msg', 'Le mot de passe doit faire au moins 8 caractères.');
    if (authMode === 'signup' && !name) return msg('#auth-msg', 'Entrez votre prénom.');
    const btn = $('#a-submit'), label = btn.textContent;
    busy(btn, true, 'Patientez…');
    try {
      if (authMode === 'login') {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await afterLogin(data.user);
      } else if (authMode === 'signup') {
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: APP_URL } });
        if (error) throw error;
        if (data.session) await afterLogin(data.user);
        else { setAuthMode('login'); msg('#auth-msg', `Compte créé ! Un email de confirmation a été envoyé à ${email}. Cliquez sur le lien qu'il contient, puis connectez-vous.`, 'ok'); }
      } else if (authMode === 'forgot') {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: APP_URL });
        if (error) throw error;
        msg('#auth-msg', 'Si un compte existe avec cet email, un lien pour choisir un nouveau mot de passe vient d\'être envoyé.', 'ok');
      } else if (authMode === 'newpass') {
        const { data, error } = await sb.auth.updateUser({ password });
        if (error) throw error;
        toast('Mot de passe modifié ✅');
        await afterLogin(data.user);
      }
    } catch (err) { msg('#auth-msg', frError(err)); }
    finally { busy(btn, false, label); if (authMode !== 'newpass') $('#a-pass').value = ''; if (window.setPwVisible) setPwVisible(false); }
  };

  function showAuth(mode = 'login') {
    document.body.classList.remove('booting', 'viewer');
    document.body.classList.add('auth-mode');
    Sync.active = false; Sync.readOnly = false;
    setAuthMode(mode);
    show('auth');
  }

  /* ---------------- Première configuration ---------------- */
  $('#setup-owner').onclick = async () => {
    const btn = $('#setup-owner'); busy(btn, true);
    try {
      const name = st.user.user_metadata?.name || settings.name || '';
      const { name: _n, ...rest } = { ...settings, name };
      const { data: pid, error } = await sb.rpc('create_patient', { p_name: name, p_settings: rest });
      if (error) throw error;
      // On importe les mesures déjà saisies sur ce téléphone (mode sans compte)
      const local = load(LS_ENTRIES, []);
      if (local.length) {
        const cache = load(K.entries(pid), []);
        const ids = new Set(cache.map(e => e.id));
        for (const e of local) if (!ids.has(e.id)) cache.push({ ...e, id: e.id.length >= 8 ? e.id : uid(), pending: true });
        save(K.entries(pid), cache);
        localStorage.removeItem(LS_ENTRIES);
        toast(`${local.length} mesure(s) déjà saisie(s) importée(s) ✅`);
      }
      await loadMemberships(pid);
    } catch (err) { msg('#setup-msg', frError(err)); }
    finally { busy(btn, false); }
  };
  $('#setup-viewer').onclick = () => { $('#f-join').hidden = false; $('#j-code').focus(); };
  $('#f-join').onsubmit = async ev => {
    ev.preventDefault();
    const code = $('#j-code').value.trim().toUpperCase().replace(/\s/g, '');
    if (code.length < 6) return msg('#setup-msg', 'Le code contient 6 caractères.');
    try {
      const { data: pid, error } = await sb.rpc('accept_invite', { p_code: code, p_display_name: st.user.user_metadata?.name || '' });
      if (error) throw error;
      $('#j-code').value = '';
      await loadMemberships(pid);
      toast('Vous suivez maintenant ce carnet ✅');
    } catch (err) { msg('#setup-msg', frError(err)); }
  };

  /* ---------------- Session ---------------- */
  async function afterLogin(user) {
    st.user = user;
    document.body.classList.remove('auth-mode');
    await loadMemberships();
  }

  async function loadMemberships(preferPid) {
    const { data, error } = await sb.from('members')
      .select('patient_id, role, display_name, patients(name, settings)')
      .eq('user_id', st.user.id);
    if (error) {
      // Hors ligne : on reprend le dernier carnet utilisé depuis le cache
      const cached = load(K.active, null);
      if (cached && cached.user === st.user.id) return activate(cached.m, true);
      showAuth(); return msg('#auth-msg', frError(error));
    }
    st.memberships = data;
    if (!data.length) {
      document.body.classList.remove('booting');
      document.body.classList.add('auth-mode');
      msg('#setup-msg', ''); $('#f-join').hidden = true;
      return show('setup');
    }
    const last = load(K.active, null);
    const m = data.find(x => x.patient_id === preferPid)
      || data.find(x => last && x.patient_id === last.m.patient_id)
      || data.find(x => x.role === 'owner') || data[0];
    activate(m);
  }

  function activate(m, offline) {
    st.pid = m.patient_id; st.role = m.role;
    save(K.active, { user: st.user.id, m });
    Sync.active = true;
    Sync.readOnly = m.role === 'viewer';
    document.body.classList.toggle('viewer', Sync.readOnly);
    document.body.classList.remove('booting', 'auth-mode');
    LS_KEY = K.entries(st.pid);
    entries = load(LS_KEY, []);
    if (!load(K.setPending(st.pid), false)) applyPatient(m.patients);
    // Le serveur envoie les rappels à l'heure locale de la personne suivie. On ne prend l'heure du téléphone
    // que la première fois : sinon un proche connecté depuis un autre pays décalerait ses rappels
    // (le pays se change dans Rappels).
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!Sync.readOnly && tz && !settings.tz) { settings.tz = tz; save(LS_SETTINGS, settings); Sync.settingsChanged(); }
    fillSettings();
    show('today');
    renderAccount();
    subscribe();
    ensurePush();
    if (!offline) syncNow();
  }

  function applyPatient(p) {
    if (!p) return;
    settings = { ...DEFAULTS, ...(p.settings || {}), name: p.name || '' };
    save(LS_SETTINGS, settings);
  }

  async function logout() {
    if (!confirm('Se déconnecter ? Les données restent enregistrées dans votre compte en ligne.')) return;
    const pend = entries.some(e => e.pending) || load(K.dels(st.pid), []).length;
    if (pend && !confirm('Certaines mesures ne sont pas encore envoyées (pas de connexion). Si vous vous déconnectez maintenant, elles seront perdues. Continuer ?')) return;
    await signOutAndClear();
  }
  async function signOutAndClear() {
    if (st.channel) { sb.removeChannel(st.channel); st.channel = null; }
    await dropPush();
    await sb.auth.signOut().catch(() => {});
    // On efface les données de ce téléphone (confidentialité)
    for (const m of st.memberships) ['entries', 'since', 'dels', 'setPending'].forEach(k => localStorage.removeItem(K[k](m.patient_id)));
    [K.active, LS_SETTINGS, K.viewerSent].forEach(k => localStorage.removeItem(k));
    st.user = st.pid = st.role = null; st.memberships = [];
    entries = []; settings = { ...DEFAULTS }; LS_KEY = LS_ENTRIES;
    fillSettings();
    showAuth();
  }
  document.querySelectorAll('[data-logout]').forEach(b => b.onclick = logout);

  // Suppression définitive du compte (exigée par Google Play) : carnet, mesures, proches, alertes
  async function deleteAccount() {
    const owner = st.role === 'owner';
    if (!confirm(owner
      ? 'Supprimer définitivement votre compte ? Votre carnet, toutes vos mesures et injections seront effacés, et vos proches ne pourront plus le suivre. Cette action est irréversible.'
      : 'Supprimer définitivement votre compte ? Vous ne suivrez plus aucun carnet. Cette action est irréversible.')) return;
    if (!confirm('Dernière confirmation : tout effacer maintenant ?')) return;
    await dropPush();
    const { error } = await sb.rpc('delete_my_account');
    if (error) return toast(frError(error));
    await signOutAndClear();
    toast('Compte supprimé');
  }
  const delBtn = document.getElementById('btn-delete-account');
  if (delBtn) delBtn.onclick = deleteAccount;
  document.querySelector('nav [data-view=settings]').addEventListener('click', () => { if (st.pid) renderAccount(); });

  sb.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') setTimeout(() => showAuth('newpass'), 0);
    if (event === 'SIGNED_OUT' && st.user) { st.user = null; showAuth(); }
  });

  /* ---------------- Synchronisation ---------------- */
  const toRow = e => ({
    id: e.id, patient_id: st.pid, type: e.type, ts: new Date(e.ts).toISOString(),
    value: e.type === 'glucose' ? e.value : null,
    ctx: e.type === 'glucose' ? (e.ctx || null) : null,
    dose: e.type === 'insulin' ? e.dose : null,
    insulin_name: e.type === 'insulin' ? (e.name || null) : null,
    site: e.site || null, note: e.note || null, deleted_at: null,
  });
  const fromRow = r => {
    const e = { id: r.id, type: r.type, ts: Date.parse(r.ts), note: r.note || '' };
    if (r.type === 'glucose') { e.value = r.value; e.ctx = r.ctx || ''; }
    else { e.dose = Number(r.dose); e.name = r.insulin_name || ''; e.site = r.site || ''; }
    return e;
  };
  function merge(r) {
    if (!r || r.patient_id !== st.pid) return;
    if (load(K.dels(st.pid), []).includes(r.id)) return;
    const i = entries.findIndex(e => e.id === r.id);
    if (r.deleted_at) { if (i >= 0) entries.splice(i, 1); return; }
    if (i >= 0 && entries[i].pending) return;          // la version locale non envoyée est prioritaire
    if (i >= 0) entries[i] = fromRow(r); else entries.push(fromRow(r));
  }

  async function push() {
    if (Sync.readOnly) return;
    const pend = entries.filter(e => e.pending);
    if (pend.length) {
      const { error } = await sb.from('entries').upsert(pend.map(toRow));
      if (error) throw error;
      const sent = new Set(pend.map(e => e.id));
      entries.forEach(e => { if (sent.has(e.id)) delete e.pending; });
      persist();
    }
    const dels = load(K.dels(st.pid), []);
    if (dels.length) {
      const { error } = await sb.from('entries').update({ deleted_at: new Date().toISOString() }).in('id', dels);
      if (error) throw error;
      save(K.dels(st.pid), load(K.dels(st.pid), []).filter(id => !dels.includes(id)));
    }
    if (load(K.setPending(st.pid), false)) {
      const { name, ...rest } = settings;
      const { error } = await sb.from('patients').update({ name, settings: rest }).eq('id', st.pid);
      if (error) throw error;
      localStorage.removeItem(K.setPending(st.pid));
    }
  }

  async function pull() {
    let since = load(K.since(st.pid), '1970-01-01T00:00:00Z');
    for (;;) {
      const { data, error } = await sb.from('entries').select('*')
        .eq('patient_id', st.pid).gte('updated_at', since).order('updated_at').limit(1000);
      if (error) throw error;
      data.forEach(merge);
      if (data.length) { since = data[data.length - 1].updated_at; save(K.since(st.pid), since); }
      if (data.length < 1000) break;
    }
    persist();
    if (!load(K.setPending(st.pid), false)) {
      const { data, error } = await sb.from('patients').select('name, settings').eq('id', st.pid).single();
      if (!error && data) { applyPatient(data); fillSettings(); }
    }
  }

  async function syncNow() {
    if (!st.pid) return;
    if (st.syncing) { st.again = true; return; }
    st.syncing = true;
    try {
      do {
        st.again = false;
        if (!navigator.onLine) break;
        await push();
        await pull();
        st.lastSync = new Date(); st.error = null;
      } while (st.again);
    } catch (err) {
      st.error = frError(err);
      console.warn('Synchronisation', err);
    } finally {
      st.syncing = false;
      render(); renderBadge();
      if (Sync.readOnly) Sync.viewerAlerts();
    }
  }
  let syncTimer;
  const syncSoon = () => { clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 300); renderBadge(); };

  function subscribe() {
    if (st.channel) sb.removeChannel(st.channel);
    st.channel = sb.channel('entries-' + st.pid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'entries', filter: 'patient_id=eq.' + st.pid }, payload => {
        merge(payload.new); persist(); render();
        if (Sync.readOnly) Sync.viewerAlerts();
      })
      .subscribe();
  }

  window.addEventListener('online', syncNow);
  window.addEventListener('offline', renderBadge);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncNow(); });
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', ev => { if (ev.data && ev.data.type === 'ilot-refresh') syncNow(); });
  setInterval(() => { if (!document.hidden) syncNow(); }, 5 * 60e3);

  function renderBadge() {
    if (!st.pid) { $('#sync-badge').textContent = ''; return; }
    const pend = entries.filter(e => e.pending).length + load(K.dels(st.pid), []).length;
    let t;
    if (!navigator.onLine) t = pend ? `📴 Hors ligne · ${pend} en attente d'envoi` : '📴 Hors ligne';
    else if (st.error) t = '⚠️ Synchronisation impossible : ' + st.error;
    else if (pend || st.syncing) t = '🔄 Synchronisation…';
    else t = st.lastSync ? `☁️ Synchronisé à ${hhmm(st.lastSync)}` : '☁️ En ligne';
    $('#sync-badge').textContent = t;
    $('#sync-info').textContent = t;
  }

  /* ---------------- Points d'accroche appelés par l'application ---------------- */
  Sync.dropPush = dropPush;
  Sync.added = e => { if (!Sync.active || Sync.readOnly) return; e.pending = true; syncSoon(); };
  Sync.deleted = id => {
    if (!Sync.active || Sync.readOnly) return;
    const d = load(K.dels(st.pid), []); if (!d.includes(id)) d.push(id); save(K.dels(st.pid), d);
    syncSoon();
  };
  Sync.settingsChanged = () => { if (!Sync.active || Sync.readOnly) return; save(K.setPending(st.pid), true); syncSoon(); };
  Sync.restore = list => {
    const ids = new Set(entries.map(e => e.id));
    for (const e of list) {
      if (!e || !e.type || !e.ts) continue;
      const id = e.id && e.id.length >= 8 ? e.id : uid();
      if (!ids.has(id)) { entries.push({ ...e, id, pending: true }); ids.add(id); }
    }
    persist(); syncSoon();
    return true;
  };

  /* Alertes pour les proches (lecture seule) */
  Sync.viewerAlerts = () => {
    if (!Sync.readOnly || !st.pid) return;
    const now = new Date(), today = dayKey(now), mins = now.getHours() * 60 + now.getMinutes();
    const sent = load(K.viewerSent, {});
    if (sent.day !== today) { sent.day = today; sent.keys = []; }
    const who = settings.name || 'Votre proche';
    const fire = (key, title, body, action) => {
      if (sent.keys.includes(key)) return;
      sent.keys.push(key); save(K.viewerSent, sent); notify(title, body, action);
    };
    const [h, m] = settings.evening.split(':').map(Number);
    const deadline = h * 60 + m + Math.max(settings.late || 0, 60);
    const insToday = byDay('insulin');
    if (!insToday.length && mins >= deadline)
      fire('ins-missed', `💉 ${who} n'a pas noté son injection`, `L'injection était prévue à ${settings.evening}. Un petit appel pour vérifier ?`, '');
    if (insToday.length >= 2)
      fire('ins-double', `⚠️ ${who} : 2 injections notées aujourd'hui`, 'Vérifiez avec elle qu\'il ne s\'agit pas d\'une double dose.', '');
    for (const g of byDay('glucose')) {
      if (g.value < HYPO && Date.now() - g.ts < 12 * 3600e3)
        fire('hypo-' + g.id, `⚠️ Hypoglycémie de ${who}`, `${fmtG(g.value)} ${U().label} à ${hhmm(new Date(g.ts))}.`, '');
    }
  };

  /* ---------------- Notifications push (téléphone fermé) ---------------- */
  const VAPID = cfg.vapidPublicKey;
  const LS_PUSH = 'sd.pushEndpoint';
  const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
  const sameKey = (buf, b64) => { if (!buf) return false; const a = new Uint8Array(buf), b = b64u(b64); return a.length === b.length && a.every((x, i) => x === b[i]); };
  const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, rej) => setTimeout(() => rej(new Error('service worker indisponible')), 8000))]);
  const pushSupported = () => !!(VAPID && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
  let pushProblem = '';

  async function ensurePush() {
    pushProblem = '';
    if (!pushSupported() || Notification.permission !== 'granted') { Sync.pushActive = false; return renderPush(); }
    try {
      const reg = await swReady();
      let sub = await reg.pushManager.getSubscription();
      const key = sub && sub.options && sub.options.applicationServerKey;
      // Clé illisible (certains navigateurs) : on garde l'abonnement au lieu d'en recréer un à chaque ouverture
      if (key && !sameKey(key, VAPID)) { await sub.unsubscribe(); sub = null; }
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID) });
      const j = sub.toJSON();
      const lang = window.I18N ? I18N.lang : 'fr';
      const mark = st.user.id + ' ' + j.endpoint + ' ' + lang;
      const { error } = await sb.rpc('save_push_subscription', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_user_agent: navigator.userAgent, p_lang: lang });
      if (error) {
        // Hors ligne : si ce téléphone était déjà enregistré pour ce compte, le serveur continue d'envoyer
        if (!String(load(LS_PUSH, '')).startsWith(st.user.id + ' ' + j.endpoint)) throw error;
      } else {
        // Ce téléphone a changé d'adresse d'envoi : on retire l'ancienne pour ne pas recevoir en double
        const [uid0, old] = String(load(LS_PUSH, '')).split(' ');
        save(LS_PUSH, mark);
        if (old && old !== j.endpoint && uid0 === st.user.id) await sb.rpc('delete_push_subscription', { p_endpoint: old });
      }
      Sync.pushActive = true;
    } catch (err) {
      console.warn('Notifications push', err);
      Sync.pushActive = false;
      pushProblem = frError(err);
    }
    renderPush();
  }

  async function dropPush() {
    try {
      if (!pushSupported()) return;
      const reg = await swReady();
      const sub = await reg.pushManager.getSubscription();
      if (sub) { await sb.rpc('delete_push_subscription', { p_endpoint: sub.endpoint }); await sub.unsubscribe(); }
    } catch { /* hors ligne : l'abonnement sera remplacé à la prochaine connexion */ }
    localStorage.removeItem(LS_PUSH);
    Sync.pushActive = false;
  }

  function renderPush() {
    const el = $('#push-state'); if (!el) return;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    let cls = 'warn', t;
    if (!VAPID) t = '';
    else if (!pushSupported()) t = ios && !installed
      ? 'Sur iPhone : installez d\'abord l\'application (bouton Partager → « Sur l\'écran d\'accueil »), puis ouvrez-la depuis l\'icône pour activer les alertes.'
      : 'Ce téléphone ou ce navigateur ne permet pas les alertes application fermée. Utilisez Chrome (Android) ou Safari (iPhone, iOS 16.4 ou plus).';
    else if (Notification.permission === 'denied') { cls = 'bad'; t = 'Notifications bloquées : autorisez-les dans les réglages du téléphone pour ce site.'; }
    else if (Notification.permission !== 'granted') t = 'Touchez « Activer » pour recevoir les alertes même téléphone fermé.';
    else if (Sync.pushActive) { cls = 'ok'; t = '✅ Alertes actives, même téléphone verrouillé et application fermée.'; }
    else { cls = 'bad'; t = 'Les alertes n\'ont pas pu être activées' + (pushProblem ? ' : ' + pushProblem : '.') + ' Réessayez avec une connexion internet.'; }
    el.innerHTML = t ? `<div class="alert ${cls}">${esc(t)}</div>` : '';
  }
  Sync.permissionChanged = () => { if (st.pid) ensurePush(); };
  Sync.langChanged = () => { if (st.pid && Sync.pushActive) ensurePush(); };

  /* ---------------- Carte « Mon compte » ---------------- */
  async function renderAccount() {
    const roleTxt = Sync.readOnly ? `Vous suivez le carnet de <b>${esc(settings.name || 'votre proche')}</b> (lecture seule).` : 'Vous êtes la personne suivie : vous pouvez tout saisir.';
    $('#acc-info').innerHTML = `Connecté(e) : <b>${esc(st.user.email)}</b><br>${roleTxt}`;
    $('#patient-switch').innerHTML = st.memberships.length > 1
      ? `<label for="sel-patient">Carnet affiché</label><select id="sel-patient">${st.memberships.map(m =>
          `<option value="${m.patient_id}" ${m.patient_id === st.pid ? 'selected' : ''}>${esc(m.patients?.name || 'Sans nom')}${m.role === 'owner' ? ' (moi)' : ''}</option>`).join('')}</select>` : '';
    const sel = $('#sel-patient');
    if (sel) sel.onchange = () => { const m = st.memberships.find(x => x.patient_id === sel.value); if (m) activate(m); };
    renderBadge();
    if (Sync.readOnly) return;
    const { data, error } = await sb.from('members').select('user_id, role, display_name, email').eq('patient_id', st.pid).order('created_at');
    if (error) { $('#members').innerHTML = '<li class="muted">Liste indisponible hors ligne.</li>'; return; }
    const viewers = data.filter(x => x.role === 'viewer');
    $('#members').innerHTML = viewers.length ? viewers.map(x =>
      `<li><div class="what">${esc(x.display_name || 'Proche')}<div class="muted">${esc(x.email || '')}</div></div>
       <button class="del" data-remove="${x.user_id}" aria-label="Retirer ${esc(x.display_name || 'ce proche')}">Retirer</button></li>`).join('')
      : '<li class="muted">Personne pour l\'instant.</li>';
  }
  $('#members').onclick = async e => {
    const id = e.target.closest('[data-remove]')?.dataset.remove; if (!id) return;
    if (!confirm('Retirer ce proche ? Il ne verra plus vos mesures.')) return;
    const { error } = await sb.from('members').delete().eq('patient_id', st.pid).eq('user_id', id);
    if (error) return toast(frError(error));
    toast('Proche retiré'); renderAccount();
  };
  $('#btn-invite').onclick = async () => {
    const { data: code, error } = await sb.rpc('create_invite', { p_patient: st.pid });
    if (error) return toast(frError(error));
    const text = `Pour suivre ${settings.name || 'mon'} diabète dans l'application « Îlot » :\n1. Ouvre ${APP_URL}\n2. Crée un compte\n3. Choisis « Je suis un proche » et entre le code : ${code}\n(Code valable 7 jours, une seule fois.)`;
    $('#invite-out').innerHTML = `<div class="code" aria-label="Code d'invitation">${esc(code)}</div>
      <p class="muted">Valable 7 jours, pour une seule personne.</p>
      <button class="big" id="btn-share">📤 Envoyer l'invitation</button>`;
    $('#btn-share').onclick = async () => {
      try {
        if (navigator.share) await navigator.share({ title: 'Invitation — Îlot', text });
        else { await navigator.clipboard.writeText(text); toast('Invitation copiée : collez-la dans un SMS ou WhatsApp'); }
      } catch { /* partage annulé */ }
    };
  };
  $('#btn-leave').onclick = async () => {
    if (!confirm(`Ne plus suivre le carnet de ${settings.name || 'ce proche'} ?`)) return;
    const { error } = await sb.from('members').delete().eq('patient_id', st.pid).eq('user_id', st.user.id);
    if (error) return toast(frError(error));
    ['entries', 'since', 'dels', 'setPending'].forEach(k => localStorage.removeItem(K[k](st.pid)));
    localStorage.removeItem(K.active);
    if (st.channel) { sb.removeChannel(st.channel); st.channel = null; }
    st.pid = null; entries = [];
    await loadMemberships();
  };

  /* ---------------- Démarrage ---------------- */
  (async () => {
    const isRecovery = /type=recovery/.test(location.hash);
    const { data: { session } } = await sb.auth.getSession();
    if (isRecovery && session) { st.user = session.user; return showAuth('newpass'); }
    if (session) await afterLogin(session.user);
    else showAuth();
  })().catch(err => { showAuth(); msg('#auth-msg', frError(err)); });
})();
