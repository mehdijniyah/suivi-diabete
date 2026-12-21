/* Îlot — onglet « Repas » : idées de plats marocains adaptés au diabète (FR / darija).
   Repères généraux d'équilibre alimentaire, pas un régime prescrit : les quantités se voient
   avec le médecin ou un(e) diététicien(ne). Aucun conseil sur l'insuline ici. */
(() => {
  const root = document.getElementById('meals-root');
  if (!root) return;
  const L = () => (window.I18N && I18N.lang === 'ary') ? 'ary' : 'fr';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const UI = {
    fr: {
      title: 'Idées de repas', intro: 'Des plats marocains de tous les jours, adaptés pour garder une glycémie stable.',
      today: 'Idées du jour', lunch: 'Midi', dinner: 'Soir',
      plate: "L'assiette équilibrée",
      plateTxt: ['🥗 La moitié : des légumes (salade, tajine, soupe)', '🍗 Un quart : poulet, poisson, œufs, lentilles ou pois chiches', '🍞 Un quart : pain d\'orge, couscous d\'orge ou semoule complète', '💧 À boire : de l\'eau, du thé sans sucre'],
      why: 'Pourquoi', tip: 'Astuce',
      cats: { matin: '☀️ Matin', midi: '🍲 Midi', soir: '🌙 Soir', snack: '🍎 Petits creux', ramadan: '🌙 Ramadan', limit: '⚠️ À limiter' },
      after: 'Noter ma glycémie après le repas',
      afterHint: 'Mesurer 2 h après un repas montre ce qui vous réussit le mieux.',
      ramadanWarn: "Avec l'insuline, jeûner peut provoquer des hypoglycémies graves. Avant le Ramadan, parlez-en à votre médecin : lui seul peut dire si le jeûne est possible et comment adapter le traitement.",
      ramadanRule: 'Règle générale pendant le jeûne : mesurez votre glycémie dans la journée. En dessous de 0,70 g/L ou au-dessus de 3 g/L, ou en cas de malaise, on rompt le jeûne tout de suite.',
      disclaimer: 'Idées générales, pas un régime médical. Les portions dépendent de chacun : demandez conseil à votre médecin ou à un(e) diététicien(ne).',
    },
    ary: {
      title: 'أفكار ديال الماكلة', intro: 'ماكلة مغربية ديال كل نهار، مناسبة باش يبقى السكر مستقر.',
      today: 'أفكار ديال اليوم', lunch: 'الغدا', dinner: 'العشا',
      plate: 'الطبسيل المتوازن',
      plateTxt: ['🥗 النص: خضرة (شلاضة، طاجين، شوربة)', '🍗 الربع: دجاج، حوت، بيض، عدس ولا حمص', '🍞 الربع: خبز الشعير، كسكس البلبولة ولا السميدة الكاملة', '💧 للشراب: الما، وأتاي بلا سكر'],
      why: 'علاش مزيان', tip: 'نصيحة',
      cats: { matin: '☀️ الفطور', midi: '🍲 الغدا', soir: '🌙 العشا', snack: '🍎 بين الماكلات', ramadan: '🌙 رمضان', limit: '⚠️ نقصو منو' },
      after: 'سجلو السكر من بعد الماكلة',
      afterHint: 'إلا قستو السكر ساعتين من بعد الماكلة، غادي تعرفو شنو اللي كيناسبكم.',
      ramadanWarn: 'مع الأنسولين، الصيام يقدر يهبط السكر بزاف وهادشي خطير. قبل رمضان، شاورو مع الطبيب: هو اللي يقدر يقول واش تقدرو تصومو وكيفاش يتبدل الدوا.',
      ramadanRule: 'القاعدة العامة فالصيام: قيسو السكر فالنهار. إلا كان تحت ⁦0,70 g/L⁩ ولا فوق ⁦3 g/L⁩، ولا حسيتو بالدوخة، كتفطرو دغيا.',
      disclaimer: 'هادي أفكار عامة، ماشي ريجيم طبي. الكمية كتختلف من واحد لواحد: شاورو مع الطبيب ولا أخصائي التغذية.',
    },
  };

  // Plats : n = nom, w = pourquoi, t = astuce (fr / ary)
  const D = [
    // ---- Matin
    { c: 'matin', e: '🫒', n: ['Pain d\'orge, huile d\'olive et œuf', 'خبز الشعير، زيت العود والبيض'],
      w: ['L\'orge fait monter la glycémie moins vite que le pain blanc ; l\'œuf tient au ventre.', 'الشعير كيطلع السكر بشوية على الخبز الأبيض، والبيض كيشبع.'],
      t: ['Un morceau de pain (la taille de la main), pas plus.', 'طرف ديال الخبز قد اليد، ماشي كثر.'] },
    { c: 'matin', e: '🥣', n: ['Bissara', 'بيصارة'],
      w: ['Les fèves sont riches en fibres et en protéines.', 'الفول فيه الألياف والبروتين بزاف.'],
      t: ['Un filet d\'huile d\'olive et du cumin ; un petit morceau de pain d\'orge suffit.', 'شوية زيت العود والكامون، وطرف صغير ديال خبز الشعير كافي.'] },
    { c: 'matin', e: '🧀', n: ['Jben, olives, tomate et pain complet', 'جبن بلدي، زيتون، طماطم وخبز كامل'],
      w: ['Un petit-déjeuner salé fait moins grimper le sucre qu\'un petit-déjeuner sucré.', 'الفطور المالح كيطلع السكر قل من الفطور الحلو.'],
      t: ['Évitez confiture et miel le matin.', 'تجنبو الكونفيتير والعسل فالصباح.'] },
    { c: 'matin', e: '🍵', n: ['Thé à la menthe sans sucre', 'أتاي بالنعناع بلا سكر'],
      w: ['Le sucre du thé fait vite monter la glycémie, verre après verre.', 'السكر ديال أتاي كيطلع السكر دغيا، كاس من بعد كاس.'],
      t: ['Diminuez le sucre petit à petit ; la chiba ou la louiza donnent du goût.', 'نقصو السكر بشوية بشوية؛ الشيبة ولا اللويزة كيعطيو البنة.'] },
    { c: 'matin', e: '🌾', n: ['Tchicha (soupe d\'orge) au lait', 'دشيشة ديال الشعير بالحليب'],
      w: ['Chaude et rassasiante, avec les fibres de l\'orge.', 'سخونة وكتشبع، وفيها الألياف ديال الشعير.'],
      t: ['Sans sucre ajouté, un bol moyen.', 'بلا سكر، زلافة متوسطة.'] },
    // ---- Midi
    { c: 'midi', e: '🥘', n: ['Tajine de poulet aux légumes', 'طاجين الدجاج بالخضرة'],
      w: ['Beaucoup de légumes et des protéines : la glycémie reste stable.', 'خضرة بزاف وبروتين: السكر كيبقى مستقر.'],
      t: ['Courgettes, haricots verts, artichauts, carottes ; poulet sans la peau, un petit morceau de pain.', 'القرعة، اللوبيا الخضرا، القوق، الخيزو؛ الدجاج بلا جلدة، وطرف صغير ديال الخبز.'] },
    { c: 'midi', e: '🐟', n: ['Tajine de poisson à la chermoula', 'طاجين الحوت بالشرمولة'],
      w: ['Le poisson est léger et bon pour le cœur.', 'الحوت خفيف ومزيان للقلب.'],
      t: ['Lit de tomates, poivrons et un peu de pommes de terre seulement.', 'فرشو الطماطم والفلفلة، والبطاطا غير شوية.'] },
    { c: 'midi', e: '🫘', n: ['Loubia (haricots blancs)', 'لوبيا'],
      w: ['Riches en fibres, ils font monter le sucre lentement.', 'فيها الألياف بزاف، كتطلع السكر بشوية.'],
      t: ['Une assiette creuse, avec une salade ; pas besoin de beaucoup de pain.', 'طبسيل عميق مع شلاضة؛ ماشي ضروري الخبز بزاف.'] },
    { c: 'midi', e: '🍲', n: ['Adass (lentilles)', 'عدس'],
      w: ['Fibres et protéines végétales : un plat complet et économique.', 'ألياف وبروتين: ماكلة كاملة ورخيصة.'],
      t: ['Cuisinées avec tomate, ail et cumin ; peu d\'huile.', 'طيبوه بالطماطم، الثوم والكامون؛ زيت قليل.'] },
    { c: 'midi', e: '🥗', n: ['Couscous d\'orge (belboula) aux sept légumes', 'كسكس البلبولة بسبع خضاري'],
      w: ['L\'orge est un meilleur choix que la semoule fine.', 'الشعير حسن من السميدة الرقيقة.'],
      t: ['Une petite portion de grains (la taille du poing), beaucoup de légumes, et sans tfaya sucrée.', 'شوية ديال الكسكس قد القبضة، الخضرة بزاف، وبلا تفاية حلوة.'] },
    { c: 'midi', e: '🍳', n: ['Kefta aux tomates et œufs', 'كفتة بالطماطم والبيض'],
      w: ['Protéines et légumes, sans féculents.', 'بروتين وخضرة، بلا نشويات.'],
      t: ['Avec une salade ; viande hachée maigre.', 'مع شلاضة؛ كفتة قليلة الشحمة.'] },
    { c: 'midi', e: '🍆', n: ['Zaalouk et taktouka', 'زعلوك وتكتوكة'],
      w: ['Des salades cuites de légumes, idéales en entrée.', 'شلاضات مطيبة ديال الخضرة، مزيانين فالبداية ديال الماكلة.'],
      t: ['Commencer le repas par les légumes aide à limiter la montée du sucre.', 'إلا بديتو الماكلة بالخضرة، السكر كيطلع قل.'] },
    // ---- Soir
    { c: 'soir', e: '🥣', n: ['Harira maison', 'حريرة ديال الدار'],
      w: ['Avec pois chiches et lentilles, elle rassasie bien.', 'بالحمص والعدس، كتشبع مزيان.'],
      t: ['Épaissir avec les légumineuses plutôt qu\'avec beaucoup de farine ; pas de chebakia avec.', 'غلظوها بالحمص والعدس ماشي بالدقيق بزاف؛ وبلا شباكية معاها.'] },
    { c: 'soir', e: '🥕', n: ['Chorba de légumes', 'شوربة الخضرة'],
      w: ['Légère le soir, pleine de fibres.', 'خفيفة فالليل، وعامرة بالألياف.'],
      t: ['Peu de vermicelles ; on peut ajouter un œuf ou du poulet.', 'الشعرية غير شوية؛ تقدرو تزيدو بيضة ولا دجاج.'] },
    { c: 'soir', e: '🍳', n: ['Omelette aux légumes', 'ومليط بالخضرة'],
      w: ['Rapide, rassasiante et presque sans sucres.', 'دغيا كتوجد، كتشبع، وتقريبا بلا سكريات.'],
      t: ['Oignon, poivron, tomate, persil ; avec une salade.', 'البصلة، الفلفلة، الطماطم، المعدنوس؛ مع شلاضة.'] },
    { c: 'soir', e: '🐟', n: ['Sardines grillées et salade', 'سردين مشوي مع شلاضة'],
      w: ['Bon pour le cœur et sans féculents.', 'مزيان للقلب وبلا نشويات.'],
      t: ['Salade marocaine tomate-oignon-poivron, un filet de citron.', 'شلاضة مغربية بالطماطم والبصلة والفلفلة، وشوية ديال الحامض.'] },
    // ---- Petits creux
    { c: 'snack', e: '🌰', n: ['Une poignée d\'amandes ou de noix', 'شي لوز ولا كركاع، قد اليد'],
      w: ['Rassasient sans faire monter la glycémie.', 'كيشبعو بلا ما يطلعو السكر.'],
      t: ['Environ 10, non salées et non sucrées.', 'تقريبا 10، بلا ملحة وبلا سكر.'] },
    { c: 'snack', e: '🥛', n: ['Raïb ou yaourt nature', 'رايب ولا يوغورت بلا سكر'],
      w: ['Des protéines et du calcium.', 'فيه البروتين والكالسيوم.'],
      t: ['Choisir sans sucre ajouté ; un peu de cannelle pour le goût.', 'ختارو اللي بلا سكر؛ شوية ديال القرفة للبنة.'] },
    { c: 'snack', e: '🍎', n: ['Un fruit', 'فاكهة وحدة'],
      w: ['Pomme, poire ou orange : des fibres et des vitamines.', 'تفاحة، بوعويد ولا ليمونة: ألياف وفيتامينات.'],
      t: ['Un seul à la fois, plutôt entier qu\'en jus.', 'وحدة فالمرة، وكولوها كاملة ماشي عصير.'] },
    { c: 'snack', e: '🫘', n: ['Pois chiches au cumin', 'حمص بالكامون'],
      w: ['Le petit creux marocain qui rassasie, riche en fibres.', 'الكسكروط المغربي اللي كيشبع، فيه الألياف.'],
      t: ['Un petit bol, pas une assiette.', 'زليفة صغيرة، ماشي طبسيل.'] },
    // ---- Ramadan
    { c: 'ramadan', e: '🌙', n: ['Ftour équilibré', 'فطور رمضان متوازن'],
      w: ['Rompre le jeûne doucement évite les grosses montées de sucre.', 'إلا فطرتو بشوية بشوية، السكر ما كيطلعش بزاف.'],
      t: ['De l\'eau, 1 ou 2 dattes, puis la harira, un œuf et un petit morceau de pain d\'orge. Pas de chebakia ni de jus.', 'الما، تمرة ولا جوج، من بعد الحريرة، بيضة وطرف صغير ديال خبز الشعير. بلا شباكية وبلا عصير.'] },
    { c: 'ramadan', e: '🌅', n: ['Shour qui tient la journée', 'سحور كيصبر النهار'],
      w: ['Des aliments qui se digèrent lentement aident à éviter l\'hypoglycémie.', 'الماكلة اللي كتهضم بشوية كتعاون باش ما يهبطش السكر.'],
      t: ['Pain d\'orge, œufs ou jben, un fruit, beaucoup d\'eau ; le plus tard possible avant l\'aube.', 'خبز الشعير، بيض ولا جبن، فاكهة، والما بزاف؛ وتسحرو معطلين قد ما تقدرو.'] },
    // ---- À limiter
    { c: 'limit', e: '🍬', n: ['Sucre du thé, jus, sodas', 'السكر ديال أتاي، العصير والمونادا'],
      w: ['Le sucre liquide passe très vite dans le sang.', 'السكر اللي كيتشرب كيدوز للدم دغيا بزاف.'],
      t: ['Eau, thé sans sucre, ou un fruit entier à la place du jus.', 'الما، أتاي بلا سكر، ولا فاكهة كاملة فبلاصة العصير.'] },
    { c: 'limit', e: '🥞', n: ['Msemen, baghrir, harcha', 'المسمن، البغرير، الحرشة'],
      w: ['Faits de farine blanche, souvent avec miel et beurre.', 'مصاوبين بالدقيق الأبيض، وغالبا بالعسل والزبدة.'],
      t: ['Les garder pour les occasions, en petite quantité, sans miel.', 'خليوهم للمناسبات، شوية، وبلا عسل.'] },
    { c: 'limit', e: '🍪', n: ['Chebakia, cornes de gazelle, pâtisseries', 'الشباكية، كعب الغزال والحلويات'],
      w: ['Très sucrés et très gras à la fois.', 'فيهم السكر والدهون بزاف.'],
      t: ['Un seul petit morceau lors des fêtes, après un repas plutôt qu\'à jeun.', 'طرف صغير وحيد فالعيد، من بعد الماكلة ماشي على الريق.'] },
    { c: 'limit', e: '🍞', n: ['Pain blanc et grandes portions de couscous fin ou de riz', 'الخبز الأبيض، وبزاف ديال الكسكس الرقيق ولا الروز'],
      w: ['Ils se transforment vite en sucre.', 'كيتحولو لسكر دغيا.'],
      t: ['Préférer orge et complet, et garder la taille du poing pour les féculents.', 'ختارو الشعير والكامل، والنشويات قد القبضة.'] },
    { c: 'limit', e: '🌴', n: ['Dattes, figues sèches, raisins secs', 'التمر، الشريحة والزبيب'],
      w: ['Fruits secs = sucre concentré.', 'الفواكه اليابسة = سكر مركّز.'],
      t: ['1 ou 2 dattes maximum, de préférence avec un repas.', 'تمرة ولا جوج على الكثير، وحسن مع الماكلة.'] },
  ];

  // Choix de l'onglet : selon l'heure la première fois, puis le dernier choisi
  let cat = (() => { const h = new Date().getHours(); return h < 11 ? 'matin' : h < 17 ? 'midi' : 'soir'; })();

  // Idées du jour : un plat du midi et un du soir, qui changent chaque jour
  function daily(){
    const d = new Date(), n = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5);
    const midi = D.filter(x => x.c === 'midi'), soir = D.filter(x => x.c === 'soir');
    return [midi[n % midi.length], soir[(n * 3 + 1) % soir.length]];
  }

  function card(x, l, label){
    const i = l === 'ary' ? 1 : 0, u = UI[l];
    return `<article class="dish${x.c === 'limit' ? ' limit' : ''}">
      <div class="dish-head"><span class="dish-emo" aria-hidden="true">${x.e}</span>
        <div>${label ? `<span class="dish-when">${esc(label)}</span>` : ''}<h3>${esc(x.n[i])}</h3>${l === 'fr' ? `<span class="dish-ar" lang="ar" dir="rtl">${esc(x.n[1])}</span>` : ''}</div></div>
      <p><b>${x.c === 'limit' ? '⚠️' : '✅'} ${esc(x.c === 'limit' ? (l === 'ary' ? 'علاش' : 'Pourquoi') : u.why)} :</b> ${esc(x.w[i])}</p>
      <p><b>💡 ${esc(x.c === 'limit' ? (l === 'ary' ? 'فبلاصتو' : 'À la place') : u.tip)} :</b> ${esc(x.t[i])}</p>
    </article>`;
  }

  function render(){
    const l = L(), u = UI[l], [d1, d2] = daily();
    const list = D.filter(x => x.c === cat);
    const owner = !(window.Sync && Sync.readOnly);
    root.innerHTML = `
      <div class="card">
        <h2><svg class="ic"><use href="#i-meal"/></svg>${esc(u.title)}</h2>
        <p class="muted" style="margin:0">${esc(u.intro)}</p>
        <h3 class="sub">${esc(u.plate)}</h3>
        <ul class="plate">${u.plateTxt.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>
      <div class="card">
        <h2><svg class="ic"><use href="#i-sun"/></svg>${esc(u.today)}</h2>
        ${card(d1, l, u.lunch)}${card(d2, l, u.dinner)}
      </div>
      <div class="chips meal-chips" role="group" aria-label="${esc(u.title)}">
        ${Object.entries(u.cats).map(([k, v]) => `<button type="button" data-cat="${k}" aria-pressed="${k === cat}">${esc(v)}</button>`).join('')}
      </div>
      ${cat === 'ramadan' ? `<div class="alert bad">${esc(u.ramadanWarn)}</div><div class="alert warn">${esc(u.ramadanRule)}</div>` : ''}
      <div class="card dishes">${list.map(x => card(x, l)).join('')}</div>
      ${owner ? `<div class="card"><p class="muted" style="margin:0">${esc(u.afterHint)}</p>
        <button class="secondary big" id="meal-gly"><svg class="ic"><use href="#i-drop"/></svg>${esc(u.after)}</button></div>` : ''}
      <p class="muted meal-note">${esc(u.disclaimer)}</p>`;
  }

  root.addEventListener('click', ev => {
    const b = ev.target.closest('[data-cat]');
    if (b){ cat = b.dataset.cat; render(); const c = root.querySelector('.meal-chips'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (ev.target.closest('#meal-gly') && window.openGly) openGly(null, 'apres');
  });
  document.addEventListener('ilot-lang', render);
  window.Meals = { render };
  render();
})();
