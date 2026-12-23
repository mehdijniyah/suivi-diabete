/* Rapport PDF pour le médecin (30 derniers jours), en français.
   L'impression du navigateur ne marche pas sur beaucoup de téléphones : on fabrique donc un vrai fichier PDF.
   Chaque page A4 est dessinée sur un canvas (accents, arabe et unités s'affichent toujours), puis mise en JPEG dans le PDF. */
(() => {
  const DAYS = 30, S = 2.8, W = 595, H = 842, M = 36, BOTTOM = H - 44;   // unités : points A4
  const INK = '#1c2a28', MUTED = '#5a6b68', BRAND = '#0b6b68', LINE = '#c9d5d2', BAD = '#b3261e';
  const FONT = 'Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  const frDate = d => d.toLocaleDateString('fr-FR');

  function build() {
    const pages = [];
    let c, y;
    const font = (size, bold) => { c.font = `${bold ? 700 : 400} ${size}px ${FONT}`; };
    const newPage = () => {
      const cv = document.createElement('canvas');
      cv.width = Math.round(W * S); cv.height = Math.round(H * S);
      c = cv.getContext('2d'); c.scale(S, S);
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
      c.textBaseline = 'alphabetic'; c.direction = 'ltr';
      pages.push(cv); y = M;
    };
    const text = (s, x, yy, size = 10, { bold = false, color = INK, align = 'left' } = {}) => {
      font(size, bold); c.fillStyle = color; c.textAlign = align; c.fillText(s, x, yy);
    };
    // Coupe un texte pour qu'il tienne dans la largeur (y compris un mot très long)
    const wrap = (s, width, size, bold) => {
      font(size, bold);
      const out = []; let cur = '';
      for (const word of String(s).split(/\s+/).filter(Boolean)) {
        const next = cur ? cur + ' ' + word : word;
        if (c.measureText(next).width <= width) { cur = next; continue; }
        if (cur) out.push(cur);
        cur = '';
        for (const ch of word) { if (cur && c.measureText(cur + ch).width > width) { out.push(cur); cur = ''; } cur += ch; }
      }
      if (cur) out.push(cur);
      return out;
    };
    const para = (s, size = 10, o = {}) => {
      for (const l of wrap(s, W - 2 * M, size, o.bold)) { if (y + size * 1.5 > BOTTOM) newPage(); y += size * 1.45; text(l, M, y, size, o); }
    };
    const title = s => { if (y + 60 > BOTTOM) newPage(); y += 24; text(s, M, y, 13, { bold: true, color: BRAND }); y += 3; };

    newPage();
    const unit = U().label, fast = fasting(DAYS), s = stats(fast);
    y += 16; text('Suivi glycémie et insuline', M, y, 19, { bold: true, color: BRAND });
    text('Îlot', W - M, y, 13, { bold: true, color: MUTED, align: 'right' });
    if (settings.name) { y += 5; para(settings.name, 13, { bold: true }); }
    y += 3;
    para(`${DAYS} derniers jours, édité le ${frDate(new Date())}. Objectif à jeun : ${fmtG(settings.low)} à ${fmtG(settings.high)} ${unit}.`, 10, { color: MUTED });
    if (settings.dose) para(`Insuline du soir : ${settings.dose} unités${insName(settings.insulin) ? ' de ' + insName(settings.insulin) : ''}.`, 10, { color: MUTED });

    // Chiffres clés
    y += 12;
    const boxes = s.n
      ? [[`${fmtG(s.avg)} ${unit}`, 'Moyenne à jeun'], [`${s.pct} %`, "Dans l'objectif"], [String(s.hypos), 'Hypoglycémies à jeun'], [String(s.n), 'Mesures à jeun']]
      : [['Aucune', 'Mesure à jeun']];
    const bw = (W - 2 * M - 8 * 3) / 4;
    boxes.forEach(([v, k], i) => {
      const x = M + i * (bw + 8);
      c.fillStyle = '#eef5f3'; c.fillRect(x, y, bw, 44);
      text(v, x + 9, y + 20, 14, { bold: true }); text(k, x + 9, y + 35, 9, { color: MUTED });
    });
    y += 44;

    // Courbe à jeun
    title('Glycémie à jeun');
    if (!fast.length) para('Pas de mesure à jeun sur cette période.', 10, { color: MUTED });
    else {
      const top = y + 10, h = 150, L = M + 34, R = W - M;
      const end = new Date(); end.setHours(23, 59, 59, 999);
      const t1 = end.getTime(), t0 = t1 - DAYS * 864e5, vals = fast.map(e => e.value);
      const lo = Math.max(0, Math.min(60, ...vals) - 10), hi = Math.max(200, ...vals) + 10;
      const px = t => L + (t - t0) / (t1 - t0) * (R - L), py = v => top + (1 - (v - lo) / (hi - lo)) * h;
      c.fillStyle = '#e1f1e7'; c.fillRect(L, py(settings.high), R - L, py(settings.low) - py(settings.high));
      c.lineWidth = .6; c.strokeStyle = LINE; c.strokeRect(L, top, R - L, h);
      const drawn = [];
      for (const v of [settings.low, settings.high, HYPO, Math.round(hi - 10)]) {
        if (drawn.some(d => Math.abs(d - py(v)) < 10)) continue;
        drawn.push(py(v)); text(fmtG(v), L - 5, py(v) + 3, 8.5, { color: MUTED, align: 'right' });
      }
      c.setLineDash([3, 3]); c.strokeStyle = BAD; c.beginPath(); c.moveTo(L, py(HYPO)); c.lineTo(R, py(HYPO)); c.stroke(); c.setLineDash([]);
      const pts = [...fast].sort((a, b) => a.ts - b.ts);
      c.strokeStyle = BRAND; c.lineWidth = 1.4; c.beginPath();
      pts.forEach((e, i) => c[i ? 'lineTo' : 'moveTo'](px(e.ts), py(e.value))); c.stroke();
      for (const e of pts) { c.fillStyle = e.value < HYPO ? BAD : BRAND; c.beginPath(); c.arc(px(e.ts), py(e.value), 2.6, 0, 7); c.fill(); }
      for (let i = 0; i <= 3; i++) {
        const t = t0 + (t1 - t0) * i / 3;
        text(new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), px(t), top + h + 12, 8.5, { color: MUTED, align: i === 0 ? 'left' : i === 3 ? 'right' : 'center' });
      }
      y = top + h + 16;
      para('Zone verte : objectif. Pointillés rouges : seuil d\'hypoglycémie.', 8.5, { color: MUTED });
    }

    // HbA1c et examens
    const med = window.Suivi ? Suivi.reportLines() : [];
    if (med.length) { title('Suivi médical'); y += 2; med.forEach(l => para(l)); }

    // Tableau jour par jour
    const days = {};
    for (const e of entries.filter(e => e.ts >= Date.now() - DAYS * 864e5)) (days[dayKey(new Date(e.ts))] ||= []).push(e);
    const keys = Object.keys(days).sort().reverse();
    title('Jour par jour');
    if (!keys.length) para('Aucune saisie sur cette période.', 10, { color: MUTED });
    else {
      const cols = [['Date', 74], [`Glycémies (${unit})`, 165], ['Insuline', 130], ['Notes', W - 2 * M - 369]];
      const LH = 13, SZ = 9.5;
      const head = () => {
        y += 6; c.fillStyle = BRAND; c.fillRect(M, y, W - 2 * M, 18);
        let x = M; for (const [t, w] of cols) { text(t, x + 5, y + 12.5, 9.5, { bold: true, color: '#fff' }); x += w; }
        y += 18;
      };
      if (y + 60 > BOTTOM) newPage();
      head();
      for (const k of keys) {
        const l = days[k].sort((a, b) => a.ts - b.ts), at = e => hhmm(new Date(e.ts));
        const lines = (items, i) => items.flatMap(({ t, bad }) => wrap(t, cols[i][1] - 10, SZ, true).map(t => ({ t, bad })));
        const cells = [
          lines([{ t: new Date(k + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) }], 0),
          lines(l.filter(e => e.type === 'glucose').map(e => ({ t: `${at(e)} : ${fmtG(e.value)}${e.ctx !== 'jeun' ? ` (${(CTX[e.ctx] || e.ctx || '').toLowerCase()})` : ''}`, bad: e.value < HYPO })), 1),
          lines(l.filter(e => e.type !== 'glucose').map(e => ({ t: `${at(e)} : ${e.dose} U ${insName(e.name)}` })), 2),
          lines(l.filter(e => e.note).map(e => ({ t: e.note })), 3),
        ];
        // Une journée très longue peut continuer sur la page suivante
        const total = Math.max(1, ...cells.map(x => x.length));
        for (let from = 0; from < total;) {
          let room = Math.floor((BOTTOM - y - 8) / LH);
          if (room < Math.min(total - from, 8)) { newPage(); head(); room = Math.floor((BOTTOM - y - 8) / LH); }
          const n = Math.min(room, total - from);
          let x = M;
          cells.forEach((cell, i) => {
            cell.slice(from, from + n).forEach((q, j) => text(q.t, x + 5, y + 13 + j * LH, SZ, { bold: q.bad, color: q.bad ? BAD : INK }));
            x += cols[i][1];
          });
          y += n * LH + 8; from += n;
          c.strokeStyle = LINE; c.lineWidth = .6; c.beginPath(); c.moveTo(M, y); c.lineTo(W - M, y); c.stroke();
        }
      }
    }
    pages.forEach((cv, i) => {
      c = cv.getContext('2d');
      text('Valeurs saisies par la personne suivie. Ce document ne remplace pas un avis médical.', M, H - 22, 8, { color: MUTED });
      text(`${i + 1} / ${pages.length}`, W - M, H - 22, 8, { color: MUTED, align: 'right' });
    });
    return toPDF(pages);
  }

  // Fichier PDF minimal : une image JPEG par page
  function toPDF(pages) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { offs[n] = len; put(`${n} 0 obj\n`); body(); put('\nendobj\n'); };
    put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
    obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>'));
    obj(2, () => put(`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`));
    pages.forEach((cv, i) => {
      const n = 3 + i * 3, draw = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
      const url = cv.toDataURL('image/jpeg', .88);
      if (!url.startsWith('data:image/jpeg')) throw new Error('image du rapport indisponible');
      const img = Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0));
      obj(n, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`));
      obj(n + 1, () => put(`<</Length ${draw.length}>>\nstream\n${draw}\nendstream`));
      obj(n + 2, () => { put(`<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${img.length}>>\nstream\n`); put(img); put('\nendstream'); });
      cv.width = cv.height = 0;   // libère la mémoire (iPhone)
    });
    const xref = len, n = offs.length;
    put(`xref\n0 ${n}\n0000000000 65535 f \n` + offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
    put(`trailer\n<</Size ${n}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const isPhone = () => isIOS() || /Android/.test(navigator.userAgent);
  const canShare = f => { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [f] })); } catch { return false; } };
  const saveFile = f => { download(f.name, f, f.type); toast('Rapport PDF enregistré'); };
  async function share(f) {
    try { await navigator.share({ files: [f] }); }
    catch (err) { if (err && err.name !== 'AbortError') saveFile(f); }   // annulé par la personne : rien à faire
  }

  let file = null;
  const dlg = document.querySelector('#pdf-dlg');
  document.querySelector('#pdf-share').onclick = () => { dlg.close(); share(file); };
  document.querySelector('#pdf-save').onclick = () => { dlg.close(); saveFile(file); };
  document.querySelector('#pdf-close').onclick = () => dlg.close();
  document.querySelector('#btn-print').onclick = () => {
    try { file = new File([build()], `ilot-rapport-${dayKey(new Date())}.pdf`, { type: 'application/pdf' }); }
    catch (err) { console.error('Rapport PDF', err); return toast('Le rapport n\'a pas pu être créé'); }
    if (!isPhone() || !canShare(file)) return saveFile(file);
    if (isIOS()) return share(file);   // la feuille de partage de l'iPhone propose aussi « Enregistrer dans Fichiers »
    dlg.showModal();
  };
})();
