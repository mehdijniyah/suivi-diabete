/* Îlot — stock de matériel (insuline, bandelettes, aiguilles) et suivi médical (HbA1c, examens annuels).
   Données dans les réglages du carnet (settings.stock, settings.med), donc synchronisées comme le reste.
   Les mêmes calculs sont faits côté serveur pour les notifications (supabase/push.sql, due_alerts). */
(() => {
  const AR = () => !!(window.I18N && I18N.lang === 'ary');
  const t = (fr, ar) => AR() ? ar : fr;
  const LOC = () => (window.I18N && I18N.loc) ? I18N.loc() : 'fr-FR';
  const owner = () => !Sync.readOnly;
  const PURGE = 2;                       // unités de purge (test de sécurité) avant chaque injection
  const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
  const int = v => { const n = num(v); return n == null ? null : Math.max(0, Math.round(n)); };

  /* ================= Stock ================= */
  function stock(){
    const s = settings.stock;
    if (!s || !s.since) return null;
    const after = entries.filter(e => e.ts > s.since);
    const ins = after.filter(e => e.type === 'insulin'), gly = after.filter(e => e.type === 'glucose');
    const since14 = Date.now() - 14 * 864e5;
    const last14 = entries.filter(e => e.ts >= since14);
    const r = {};
    if (s.perPen > 0 && (s.pens != null || s.cur != null)){
      const used = ins.reduce((a, e) => a + (+e.dose || 0) + PURGE, 0);
      const total = (s.pens || 0) * s.perPen + (s.cur || 0) - used;
      const avg = last14.filter(e => e.type === 'insulin').reduce((a, e) => a + (+e.dose || 0) + PURGE, 0) / 14;
      const perDay = settings.dose ? +settings.dose + PURGE : Math.max(avg, 1);
      let cur, pens;
      if (total <= 0){ cur = 0; pens = 0; }
      else if (used <= (s.cur || 0)){ cur = (s.cur || 0) - used; pens = s.pens || 0; }
      else { const over = used - (s.cur || 0), opened = Math.ceil(over / s.perPen); cur = opened * s.perPen - over; pens = (s.pens || 0) - opened; }
      r.ins = { total: Math.max(0, Math.round(total)), cur: Math.round(cur), pens, days: total > 0 ? Math.floor(total / perDay) : 0 };
    }
    if (s.strips != null){
      const left = Math.max(0, s.strips - gly.length);
      const rate = Math.max(1, last14.filter(e => e.type === 'glucose').length / 14);
      r.strips = { left, days: Math.floor(left / rate) };
    }
    if (s.needles != null){
      const left = Math.max(0, s.needles - ins.length);
      const rate = Math.max(1, last14.filter(e => e.type === 'insulin').length / 14);
      r.needles = { left, days: Math.floor(left / rate) };
    }
    return r;
  }
  const lvl = d => d <= 2 ? 'bad' : d <= 7 ? 'warn' : 'ok';
  const daysTxt = d => AR() ? `${d} ${d >= 3 && d <= 10 ? 'أيام' : 'يوم'}` : `${d} jour${d > 1 ? 's' : ''}`;

  function stockLines(st){
    const L = [];
    // [emoji, nom, valeur affichée, détail, jours restants, texte des jours]
    const dt = d => t(`environ ${daysTxt(d)}`, `تقريبا ${daysTxt(d)}`);
    if (st.ins) L.push(['💉', t('Insuline', 'الأنسولين'), st.ins.total > 0 ? dt(st.ins.days) : t('épuisée', 'سالا'),
      t(`stylo en cours : ~${st.ins.cur} U · ${st.ins.pens} stylo${st.ins.pens > 1 ? 's' : ''} neuf${st.ins.pens > 1 ? 's' : ''}`, `الستيلو اللي خدام: ⁦~${st.ins.cur} U⁩ · ${st.ins.pens} ستيلو جديد`), st.ins.days, dt(st.ins.days)]);
    if (st.strips) L.push(['🩸', t('Bandelettes', 'الشرائط'), `${st.strips.left}`, dt(st.strips.days), st.strips.days, `${st.strips.left} (${dt(st.strips.days)})`]);
    if (st.needles) L.push(['🪡', t('Aiguilles', 'الإبر ديال الستيلو'), `${st.needles.left}`, dt(st.needles.days), st.needles.days, `${st.needles.left} (${dt(st.needles.days)})`]);
    return L;
  }

  function renderStock(){
    const el = document.getElementById('stock-card'); if (!el) return;
    const s = settings.stock || {}, st = stock() || {};
    const lines = stockLines(st);
    const v = (x, d = '') => x == null ? d : x;
    const dis = owner() ? '' : ' disabled';
    el.innerHTML = `
      <h2>${ic('box')}${t('Mon matériel', 'الماتيريال ديالي')}</h2>
      <p class="muted" style="margin:0">${t("Indiquez ce que vous avez à la maison. L'application décompte à chaque saisie et prévient avant d'en manquer.", 'كتبو شحال عندكم فالدار. التطبيق كينقص مع كل تسجيل وكينبهكم قبل ما يسالي.')}</p>
      ${lines.length ? `<ul class="stock">${lines.map(([e, n, a, b, d]) => `<li class="${lvl(d)}"><span class="se">${e}</span><span class="sn"><b>${n}</b><span class="muted">${b}</span></span><span class="sv">${a}</span></li>`).join('')}</ul>` : ''}
      <div class="row">
        <div><label for="k-pens">${t('Stylos neufs en réserve', 'ستيلوات جداد فالاحتياط')}</label><input id="k-pens" type="number" inputmode="numeric" min="0" value="${v(st.ins ? st.ins.pens : s.pens)}"${dis}></div>
        <div><label for="k-cur">${t('Unités dans le stylo en cours', 'الوحدات فالستيلو اللي خدام')}</label><input id="k-cur" type="number" inputmode="numeric" min="0" value="${v(st.ins ? st.ins.cur : s.cur)}"${dis}></div>
      </div>
      <label for="k-per">${t('Un stylo neuf contient', 'الستيلو الجديد فيه')}</label>
      <select id="k-per"${dis}>${[300, 450].map(n => `<option value="${n}"${(s.perPen || 300) === n ? ' selected' : ''}>${n} ${t('unités', 'وحدة')}${n === 450 ? ' (Toujeo)' : ''}</option>`).join('')}</select>
      <div class="row">
        <div><label for="k-strips">${t('Bandelettes', 'الشرائط')}</label><input id="k-strips" type="number" inputmode="numeric" min="0" value="${v(st.strips ? st.strips.left : s.strips)}"${dis}></div>
        <div><label for="k-needles">${t('Aiguilles', 'الإبر')}</label><input id="k-needles" type="number" inputmode="numeric" min="0" value="${v(st.needles ? st.needles.left : s.needles)}"${dis}></div>
      </div>
      <p class="muted" style="margin:6px 0 0">${t(`On compte ${PURGE} unités de purge à chaque injection. Laissez vide ce que vous ne voulez pas suivre.`, `كنحسبو ${PURGE} ديال الوحدات ديال التجربة فكل إبرة. خليو خاوي داكشي اللي ما بغيتوش تتبعوه.`)}</p>
      ${owner() ? `<button class="secondary big" id="k-save">${ic('save')}${t('Mettre à jour mon stock', 'حدّث الماتيريال')}</button>` : ''}`;
  }
  document.addEventListener('click', ev => {
    if (!ev.target.closest('#k-save') || !owner()) return;
    const g = id => document.getElementById(id).value;
    const n = { since: Date.now(), perPen: +g('k-per') || 300, pens: int(g('k-pens')), cur: int(g('k-cur')), strips: int(g('k-strips')), needles: int(g('k-needles')) };
    if (n.pens == null && n.cur == null && n.strips == null && n.needles == null) delete settings.stock; else settings.stock = n;
    save(LS_SETTINGS, settings); Sync.settingsChanged(); render(); renderAll(); toast(t('Stock enregistré', 'الماتيريال تسجل'));
  });

  /* ================= Suivi médical ================= */
  const EXAMS = [
    { id: 'a1c',   m: 3,  fr: 'HbA1c (prise de sang)',            ar: 'HbA1c (تحليل الدم)' },
    { id: 'fo',    m: 12, fr: "Fond d'œil (ophtalmologue)",       ar: 'فحص قاع العين (طبيب العينين)' },
    { id: 'pieds', m: 12, fr: 'Examen des pieds',                 ar: 'فحص الرجلين' },
    { id: 'dents', m: 12, fr: 'Dentiste',                         ar: 'طبيب السنان' },
    { id: 'reins', m: 12, fr: 'Bilan des reins (sang et urines)', ar: 'تحاليل الكلاوي (الدم والبول)' },
  ];
  const med = () => settings.med || {};
  const a1cList = () => (med().a1c || []).filter(x => x && x.d && x.v).sort((a, b) => a.d < b.d ? 1 : -1);
  const lastOf = id => id === 'a1c' ? (a1cList()[0] || {}).d : (med().last || {})[id];
  const addMonths = (ymd, m) => { const d = new Date(ymd + 'T12:00'); d.setMonth(d.getMonth() + m); return d; };
  const monthTxt = d => d.toLocaleDateString(LOC(), { month: 'long', year: 'numeric' });
  const a1cTxt = v => String(Number(v).toFixed(1)).replace('.', ',') + ' %';
  function examState(x){
    const last = lastOf(x.id); if (!last) return { last: null, cls: '' };
    const due = addMonths(last, x.m), now = new Date();
    return { last, due, cls: now >= due ? 'bad' : (due - now) < 31 * 864e5 ? 'warn' : 'ok' };
  }

  function renderMed(){
    const el = document.getElementById('med-card'); if (!el) return;
    const list = a1cList(), [l0, l1] = list;
    const delta = l0 && l1 ? Math.round((l0.v - l1.v) * 10) / 10 : null;
    el.innerHTML = `
      <h2>${ic('steth')}${t('Suivi médical', 'المتابعة الطبية')}</h2>
      <h3 class="sub">HbA1c</h3>
      <p class="muted" style="margin:0">${t('Elle reflète la glycémie moyenne des 3 derniers mois. Son objectif est fixé par le médecin.', 'كتبين المعدل ديال السكر فآخر 3 شهور. الهدف ديالها كيحددو الطبيب.')}</p>
      ${l0 ? `<div class="a1c"><span class="a1c-v">${a1cTxt(l0.v)}</span><span class="muted">${new Date(l0.d + 'T12:00').toLocaleDateString(LOC(), { day: 'numeric', month: 'long', year: 'numeric' })}${delta != null ? ` · ${delta < 0 ? '↓' : delta > 0 ? '↑' : '='} ${a1cTxt(Math.abs(delta)).replace(' %', '')} ${t('depuis la précédente', 'على اللي قبل')}` : ''}</span></div>
        ${list.length > 1 ? `<ul class="a1c-list">${list.slice(0, 8).map(x => `<li><span>${new Date(x.d + 'T12:00').toLocaleDateString(LOC(), { month: 'short', year: 'numeric' })}</span><b>${a1cTxt(x.v)}</b>${owner() ? `<button type="button" class="linkbtn" data-a1c-del="${x.d}" aria-label="${t('Supprimer', 'مسح')}">✕</button>` : ''}</li>`).join('')}</ul>` : ''}`
        : `<p class="muted">${t('Aucun résultat noté pour le moment.', 'حتى نتيجة ما تسجلات دابا.')}</p>`}
      ${owner() ? `<div class="row a1c-add">
          <div><label for="a1c-v">${t('Nouveau résultat (%)', 'نتيجة جديدة (%)')}</label><input id="a1c-v" type="text" inputmode="decimal" placeholder="7,2"></div>
          <div><label for="a1c-d">${t('Date', 'التاريخ')}</label><input id="a1c-d" type="date" value="${dayKey(new Date())}"></div>
        </div><button class="secondary big" id="a1c-add">${ic('plus')}${t('Ajouter le résultat', 'زيد النتيجة')}</button>` : ''}
      <h3 class="sub">${t('Examens à ne pas oublier', 'فحوصات ما خاصهاش تتنسى')}</h3>
      <ul class="exams">${EXAMS.map(x => {
        const s = examState(x);
        const status = !s.last ? t('Pas encore noté', 'مازال ما تسجلش')
          : s.cls === 'bad' ? t('À prévoir maintenant', 'خاصو يتدار دابا')
          : t(`Prochain : ${monthTxt(s.due)}`, `الجاي: ${monthTxt(s.due)}`);
        return `<li class="${s.cls}"><div class="ex-h"><b>${t(x.fr, x.ar)}</b><span class="ex-s">${status}</span></div>
          <span class="muted">${t(x.m === 3 ? 'Tous les 3 mois' : 'Une fois par an', x.m === 3 ? 'كل 3 شهور' : 'مرة فالعام')}${s.last ? ' · ' + t('dernier : ', 'آخر مرة: ') + monthTxt(new Date(s.last + 'T12:00')) : ''}</span>
          ${x.id !== 'a1c' && owner() ? `<label class="ex-d">${t('Fait le', 'تدار نهار')} <input type="date" data-exam="${x.id}" value="${s.last || ''}" max="${dayKey(new Date())}"></label>` : ''}</li>`;
      }).join('')}</ul>`;
  }
  function saveMed(m){ settings.med = m; save(LS_SETTINGS, settings); Sync.settingsChanged(); render(); renderAll(); toast(t('Enregistré', 'تسجل')); }
  document.addEventListener('click', ev => {
    if (!owner()) return;
    if (ev.target.closest('#a1c-add')){
      const v = num(document.getElementById('a1c-v').value), d = document.getElementById('a1c-d').value;
      if (v == null || v < 4 || v > 20 || !d) return toast(t('Entrez une valeur entre 4 et 20 %', 'دخلو رقم بين 4 و 20 %'));
      const m = { ...med() }; m.a1c = [...(m.a1c || []).filter(x => x.d !== d), { d, v: Math.round(v * 10) / 10 }];
      return saveMed(m);
    }
    const del = ev.target.closest('[data-a1c-del]');
    if (del && confirm(t('Supprimer ce résultat ?', 'نمسحو هاد النتيجة؟'))){
      const m = { ...med() }; m.a1c = (m.a1c || []).filter(x => x.d !== del.dataset.a1cDel); saveMed(m);
    }
  });
  document.addEventListener('change', ev => {
    const el = ev.target.closest('[data-exam]'); if (!el || !owner()) return;
    const m = { ...med(), last: { ...(med().last || {}) } };
    if (el.value) m.last[el.dataset.exam] = el.value; else delete m.last[el.dataset.exam];
    saveMed(m);
  });

  /* ================= Accueil, rappels locaux, rapport ================= */
  function banners(){
    let h = '';
    const st = stock() || {};
    for (const [e, n, , , d, b] of stockLines(st)) if (d <= 7)
      h += box(d <= 2 ? 'bad' : 'warn', 'alert', `${e} ${t(`${n} : il reste ${b}.`, `${n}: باقي ${b}.`)} ${t('Pensez à la pharmacie.', 'دوزو للفرمسيان.')}`);
    for (const x of EXAMS){ const s = examState(x); if (s.cls === 'bad') h += box('warn', 'calendar', `📅 ${t(`${x.fr} : à prévoir.`, `${x.ar}: خاصو يتدار.`)}`); }
    return h ? `<div data-no-i18n>${h}</div>` : '';
  }
  function localAlerts(fire){
    const st = stock() || {};
    for (const [e, n, , , d, b] of stockLines(st)) if (d <= 7) fire('stock-' + n, `${e} ${t(`Stock bas : ${n.toLowerCase()}`, `الماتيريال قليل: ${n}`)}`, t(`Il reste ${b}. Pensez à la pharmacie.`, `باقي ${b}. دوزو للفرمسيان.`), 'stock');
  }
  function printHTML(){
    const list = a1cList();
    const rows = EXAMS.filter(x => x.id !== 'a1c').map(x => { const l = lastOf(x.id); return `${x.fr} : ${l ? new Date(l + 'T12:00').toLocaleDateString('fr-FR') : 'non renseigné'}`; });
    if (!list.length && !rows.some(r => !r.endsWith('non renseigné'))) return '';
    return `<h3>Suivi médical</h3><p>${list.length ? 'HbA1c : ' + list.slice(0, 6).map(x => `<b>${a1cTxt(x.v)}</b> (${new Date(x.d + 'T12:00').toLocaleDateString('fr-FR')})`).join(' · ') + '<br>' : ''}${rows.join('<br>')}</p>`;
  }

  function renderAll(){ renderStock(); renderMed(); }
  document.addEventListener('ilot-lang', renderAll);
  window.Suivi = { stock, banners, localAlerts, printHTML, render: renderAll };
  renderAll();
})();
