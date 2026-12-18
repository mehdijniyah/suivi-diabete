/* =====================================================================
   Îlot — mode démo (?demo dans l'adresse)
   Données fictives, aucun compte, rien n'est envoyé en ligne.
   Les données de la démo sont rangées à part (clés « sd.demo.* ») :
   elles ne touchent jamais aux vraies données.
   ===================================================================== */
(function () {
  const btn = document.getElementById('a-demo');
  if (btn) btn.onclick = () => { location.href = location.pathname + '?demo'; };
  if (!new URLSearchParams(location.search).has('demo')) return;

  window.DEMO_MODE = true;   // cloud.js ne démarre pas

  // 1. Isolation : toutes les clés « sd.xxx » deviennent « sd.demo.xxx »
  const P = Storage.prototype, real = { get: P.getItem, set: P.setItem, rm: P.removeItem };
  const map = k => (typeof k === 'string' && k.startsWith('sd.') && !k.startsWith('sd.demo.')) ? 'sd.demo.' + k.slice(3) : k;
  P.getItem = function (k) { return real.get.call(this, map(k)); };
  P.setItem = function (k, v) { return real.set.call(this, map(k), v); };
  P.removeItem = function (k) { return real.rm.call(this, map(k)); };
  Object.keys(localStorage).filter(k => k.startsWith('sd.demo.')).forEach(k => real.rm.call(localStorage, k));

  // 2. Données fictives réalistes (toujours les mêmes, pour une démo reproductible)
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const at = (daysAgo, h, m) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, m, 0, 0); return d.getTime(); };
  const sites = ['Ventre', 'Cuisse G', 'Cuisse D', 'Bras G', 'Bras D'];
  const special = { 5: 64, 9: 152, 8: 147, 7: 158, 15: 92, 21: 171, 22: 98 };
  const data = [];
  for (let d = 30; d >= 1; d--) {
    const v = special[d] || Math.round(100 + rnd() * 32);
    data.push({ id: 'demo-g' + d, type: 'glucose', ts: at(d, 7, 30 + Math.floor(rnd() * 40)), value: v, ctx: 'jeun',
      note: d === 21 ? 'Repas de fête hier soir' : d === 5 ? 'Sueurs au réveil' : '' });
    if (d === 5) data.push({ id: 'demo-g5b', type: 'glucose', ts: at(5, 8, 0), value: 104, ctx: 'malaise', note: 'Après 3 morceaux de sucre' });
    if (d % 6 === 0) data.push({ id: 'demo-a' + d, type: 'glucose', ts: at(d, 14, 5), value: Math.round(140 + rnd() * 30), ctx: 'apres', note: '' });
    data.push({ id: 'demo-i' + d, type: 'insulin', ts: at(d, 21, Math.floor(rnd() * 20)), dose: 18, name: 'Lantus', site: sites[d % 5], note: '' });
  }
  if (new Date().getHours() >= 8) data.push({ id: 'demo-g0', type: 'glucose', ts: at(0, 7, 45), value: 108, ctx: 'jeun', note: '' });

  entries = data;
  settings = { ...DEFAULTS, name: 'Fatima', insulin: 'Lantus', dose: 18, unit: 'gL' };
  persist(); save(LS_SETTINGS, settings);
  document.body.classList.remove('cloud', 'booting', 'auth-mode');
  document.body.classList.add('demo');

  // 3. Bandeau de démo
  const css = document.createElement('style');
  css.textContent = `
    #demo-bar{position:sticky;top:0;z-index:40;background:#123b3b;color:#fff;padding:8px 10px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
    #demo-bar b{flex:1 1 100%;font-size:.78rem;font-weight:500;opacity:.85}
    #demo-bar button{min-height:40px;padding:4px 10px;font-size:.88rem;border-radius:10px;border-width:1px}
    #demo-bar .seg{flex:1;flex-wrap:nowrap;gap:6px;background:transparent;border:0;padding:0}
    #demo-bar .seg button{white-space:nowrap;color:#fff}
    #demo-bar .seg button{min-width:0;flex:1;background:#1d5454;color:#fff;border-color:#1d5454}
    #demo-bar .seg button[aria-pressed="true"]{background:#fff;color:#0b6b6b;border-color:#fff}
    #demo-bar .act{background:#f0b429;color:#1d2421}
    #demo-bar .quit{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.5)}
    #fake-notif{position:fixed;left:10px;right:10px;top:10px;z-index:60;background:rgba(250,250,250,.97);color:#1d2421;border-radius:18px;
      box-shadow:0 10px 30px rgba(0,0,0,.25);padding:12px 14px;display:flex;gap:12px;align-items:flex-start;transform:translateY(-140%);
      transition:transform .45s cubic-bezier(.2,.9,.3,1.2);cursor:pointer;max-width:520px;margin:0 auto}
    #fake-notif.show{transform:translateY(0)}
    #fake-notif img{width:38px;height:38px;border-radius:9px;flex:none}
    #fake-notif .t{font-weight:700;font-size:.95rem}
    #fake-notif .b{font-size:.92rem;color:#3a4440}
    #fake-notif .w{font-size:.75rem;color:#6b7470;margin-bottom:2px;display:flex;justify-content:space-between;gap:8px}
  `;
  document.head.appendChild(css);
  const bar = document.createElement('div');
  bar.id = 'demo-bar';
  bar.innerHTML = `<b>🎬 Démo · données fictives, rien n'est enregistré</b>
    <div class="seg" role="group" aria-label="Voir l'application comme">
      <button type="button" data-as="owner" aria-pressed="true">👩 Fatima</button>
      <button type="button" data-as="viewer" aria-pressed="false">👨‍👩‍👧 Un proche</button>
    </div>
    <button type="button" class="act" id="demo-alert" aria-label="Simuler une alerte">🔔 Alerte</button>
    <button type="button" class="quit" id="demo-quit" aria-label="Quitter la démo">✕</button>`;
  document.body.prepend(bar);
  const notif = document.createElement('div');
  notif.id = 'fake-notif'; notif.setAttribute('role', 'alert');
  document.body.appendChild(notif);

  // 4. Fausse notification (comme sur un téléphone)
  let hideT;
  function fakeNotif(title, body, where, action) {
    notif.innerHTML = `<img src="icon-192.png" alt=""><div style="flex:1"><div class="w"><span>ÎLOT${where ? ' · ' + esc(where) : ''}</span><span>maintenant</span></div>
      <div class="t">${esc(title)}</div><div class="b">${esc(body)}</div></div>`;
    notif.onclick = () => { notif.classList.remove('show'); if (action === 'gly') openGly(); if (action === 'ins') openIns(); };
    notif.classList.remove('show'); void notif.offsetWidth; notif.classList.add('show');
    clearTimeout(hideT); hideT = setTimeout(() => notif.classList.remove('show'), 6000);
  }
  window.demoNotif = fakeNotif;

  const alerts = {
    owner: [
      ['💉 Injection d\'insuline', 'C\'est l\'heure de votre injection (18 unités).', 'ins'],
      ['🩸 Glycémie du matin', 'C\'est l\'heure de mesurer votre glycémie à jeun.', 'gly'],
      ['💉 Injection pas encore notée', 'Avez-vous fait votre injection ? Si oui, notez-la dans l\'application.', 'ins'],
      ['🩸 Recontrôle de la glycémie', 'Cela fait 15 minutes : recontrôlez votre glycémie.', 'gly'],
    ],
    viewer: [
      ['⚠️ Hypoglycémie de Fatima', '0,62 g/L à 08:10.', ''],
      ['💉 Fatima n\'a pas noté son injection', 'L\'injection était prévue à 21:00. Un petit appel pour vérifier ?', ''],
      ['⚠️ Fatima : 2 injections notées aujourd\'hui', 'Vérifiez avec elle qu\'il ne s\'agit pas d\'une double dose.', ''],
    ],
  };
  const idx = { owner: 0, viewer: 0 };
  document.getElementById('demo-alert').onclick = () => {
    const who = Sync.readOnly ? 'viewer' : 'owner';
    const a = alerts[who][idx[who]++ % alerts[who].length];
    fakeNotif(a[0], a[1], '', a[2]);
  };
  document.getElementById('demo-quit').onclick = () => {
    Object.keys(localStorage).filter(k => k.startsWith('sd.demo.')).forEach(k => real.rm.call(localStorage, k));
    location.href = location.pathname;
  };

  // 5. Bascule « Fatima » / « Un proche »
  bar.querySelector('.seg').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    bar.querySelectorAll('.seg button').forEach(x => x.setAttribute('aria-pressed', x === b));
    Sync.readOnly = b.dataset.as === 'viewer';
    document.body.classList.toggle('viewer', Sync.readOnly);
    fillSettings(); show('today');
    toast(Sync.readOnly ? 'Vue du proche : il voit tout, en lecture seule' : 'Vue de Fatima : elle saisit ses mesures');
  };

  // 6. Une hypoglycémie saisie déclenche l'alerte « chez le proche »
  Sync.added = e => {
    if (e.type === 'glucose' && e.value < 70)
      setTimeout(() => fakeNotif('⚠️ Hypoglycémie de Fatima', `${fmtG(e.value)} ${U().label} à ${hhmm(new Date(e.ts))}.`, 'chez son proche', ''), 2200);
  };

  fillSettings(); show('today');
})();
