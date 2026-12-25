/* =========================================================
   Îlot — langues : français (fr) et darija marocaine (ary)
   Traduit l'interface à l'affichage : chaque texte français est
   remplacé par sa version darija (sens d'écriture de droite à gauche).
   Le rapport pour le médecin (PDF) reste en français.
   ========================================================= */
(function () {
  const KEY = 'ilot.lang';
  const LANGS = { fr: { dir: 'ltr', loc: 'fr-FR' }, ary: { dir: 'rtl', loc: 'ar-MA-u-nu-latn' } };
  let lang = localStorage.getItem(KEY);
  if (!LANGS[lang]) lang = /^ar/i.test(navigator.language || '') ? 'ary' : 'fr';

  // ---------- Textes exacts ----------
  const EX = {
    // Autres moments de mesure
    "Autres mesures du jour": "قياسات أخرى ديال اليوم", "Autres mesures de glycémie": "قياسات أخرى ديال السكر",
    "Cochez seulement les moments demandés par votre médecin. Un rappel arrive à l'heure choisie, puis une relance si la mesure n'est pas notée.": "ختارو غير الأوقات اللي طلب منكم الطبيب. غادي يجيكم تذكير فالوقت اللي ختاريتو، ومن بعد تذكير آخر إلا ما تسجلاتش القيسة.",
    "Avant le déjeuner": "قبل الغدا", "2 h après le déjeuner": "ساعتين من بعد الغدا",
    "Avant le dîner": "قبل العشا", "2 h après le dîner": "ساعتين من بعد العشا", "Au coucher": "قبل النعاس",
    "C'est l'heure de mesurer votre glycémie.": "وقت تقيسو السكر.",
    // Déménagement
    "Îlot change d'adresse": "Îlot بدّل العنوان",
    "Touchez le bouton : la nouvelle adresse s'ouvre. Ajoutez-la sur l'écran d'accueil, connectez-vous et réactivez les notifications. Vos mesures sont conservées.": "ورّكو على البوطونة: غادي يتحلّ العنوان الجديد. زيدوه فالشاشة الرئيسية، دخلو للحساب ورجعو شعلو الإشعارات. القياسات ديالكم محفوظة.",
    "Ouvrir la nouvelle adresse": "حلّ العنوان الجديد",
    // Marque, connexion
    "Prendre soin, ensemble": "نتهلاو فبعضياتنا",
    "Chargement…": "كيتحمّل…", "Chargement": "كيتحمّل",
    "Connexion": "الدخول", "Se connecter": "دخول", "Créer un compte": "حساب جديد", "Créer mon compte": "صاوب الحساب ديالي",
    "Connexion ou inscription": "الدخول ولا التسجيل",
    "Prénom": "السمية", "Email": "الإيميل", "Mot de passe": "كلمة السر", "8 caractères minimum.": "على الأقل 8 حروف.",
    "Mot de passe oublié ?": "نسيتو كلمة السر؟", "Mot de passe oublié": "نسيت كلمة السر",
    "Recevoir un lien par email": "توصلو برابط فالإيميل", "Nouveau mot de passe": "كلمة سر جديدة",
    "← Retour à la connexion": "← رجوع للدخول",
    "Découvrir Îlot": "تعرّفو على Îlot",
    "Regardez la vidéo, ou essayez l'application avec des données fictives, sans créer de compte.": "شوفو الفيديو، ولا جرّبو التطبيق بمعلومات ماشي حقيقية، بلا ما تصاوبو حساب.",
    "Voir la vidéo": "شوفو الفيديو", "· 1 min": "· دقيقة", "Essayer la démo": "جرّبو الديمو",
    "Bienvenue !": "مرحبا بيكم!", "Pour commencer, dites-nous qui vous êtes :": "باش نبداو، قولو لينا شكون نتوما:",
    "Je fais mon propre suivi": "أنا لي كنتبع السكر ديالي", "Je mesure ma glycémie et je fais mes injections.": "كنقيس السكر وكندير الإبرة ديالي.",
    "Je suis un proche": "أنا من العائلة", "J'ai reçu un code pour suivre quelqu'un.": "توصلت بكود باش نتبع شي حد.",
    "Code d'invitation": "كود الدعوة", "Rejoindre": "دخول", "Se déconnecter": "خروج", "Première configuration": "أول مرة",
    "ex. Fatima": "مثلاً: فاطمة",
    // Accueil
    "Bonjour": "السلام", "Glycémie du matin": "السكر ديال الصباح", "Insuline du soir": "الأنسولين ديال الليل",
    "À faire": "خاصها تدار", "À faire le matin": "خاصها تدار فالصباح", "Pas notée ce matin": "ما تسجلاتش هاد الصباح", "Une injection déjà faite n'a pas été notée ? Vous pouvez encore l'ajouter.": "درتو شي إبرة وما سجلتوهاش؟ مازال تقدرو تزيدوها.", "Notez seulement une injection déjà faite, avec la vraie heure. Ne faites pas l'injection maintenant pour rattraper.": "سجلو غير الإبرة اللي ديجا درتوها، بالوقت الصحيح. ما ديروش الإبرة دابا باش تعوضو.", "À faire ce soir": "خاصها تدار هاد الليلة",
    "C'est le moment": "دابا الوقت", "À jeun, avant le petit-déjeuner": "على الريق، قبل الفطور",
    "Noter ma glycémie": "سجّل السكر ديالي", "Noter une autre mesure": "سجّل قياس آخر",
    "J'ai fait mon injection": "درت الإبرة ديالي", "Ajouter une autre injection": "زيد إبرة أخرى",
    "7 derniers jours": "آخر 7 أيام", "· à jeun": "· على الريق",
    "Les statistiques apparaîtront après les premières mesures à jeun.": "الأرقام غادي يبانو من بعد أول القياسات على الريق.",
    "Moyenne": "المعدل", "Objectif": "فالهدف", "Hypos": "هبوط السكر",
    "Aucune injection notée hier soir. Si elle a été oubliée, ne doublez pas la dose : demandez conseil à votre médecin ou pharmacien.": "ما تسجلات حتى إبرة البارح فالليل. إلا تنساتش، ما تزيدوش فالدوز: سولو الطبيب ولا الصيدلي.",
    "Glycémie à jeun au-dessus de l'objectif 3 matins de suite. Pensez à en parler à votre médecin.": "السكر على الريق فوق الهدف 3 صباحات متتابعين. هضرو مع الطبيب.",
    "Une hypoglycémie a été notée ces derniers jours. Signalez-la à votre médecin.": "تسجل هبوط ديال السكر هاد الأيام. قولوها للطبيب.",
    // Niveaux et conseils
    "Hypoglycémie sévère": "هبوط قوي فالسكر", "Hypoglycémie": "هبوط السكر", "Très élevée": "طالع بزاف",
    "Un peu basse": "نازل شوية", "Au-dessus de l'objectif": "فوق الهدف", "Dans l'objectif": "فالهدف",
    "Hypoglycémie.": "هبوط السكر.",
    "Prenez tout de suite 15 g de sucre rapide (3 morceaux de sucre ou 1 petit verre de jus de fruit), puis recontrôlez dans 15 minutes. Si vous ne vous sentez pas bien ou si cela ne remonte pas, appelez le 15 (ou le 112).": "كولو دابا 15 غرام ديال السكر السريع (3 ديال القوالب ديال السكر ولا كاس صغير ديال العصير)، وعاودو قيسو من بعد 15 دقيقة. إلا ما حسيتوش براسكم مزيان ولا السكر ما طلعش، عيطو على 15 (ولا 112).",
    "Prenez tout de suite 15 g de sucre rapide (3 morceaux de sucre ou 1 petit verre de jus de fruit), puis recontrôlez dans 15 minutes. Si vous ne vous sentez pas bien ou si cela ne remonte pas, appelez le 141 (SAMU) ou le 15 (protection civile).": "كولو دابا 15 غرام ديال السكر السريع (3 ديال القوالب ديال السكر ولا كاس صغير ديال العصير)، وعاودو قيسو من بعد 15 دقيقة. إلا ما حسيتوش براسكم مزيان ولا السكر ما طلعش، عيطو على 141 (SAMU) ولا 15 (الوقاية المدنية).",
    "Pays de la personne suivie": "البلاد ديال المريض", "Les rappels arrivent à l'heure de ce pays.": "التذكيرات كيجيو بالوقت ديال هاد البلاد.", "Maroc": "المغرب", "France": "فرنسا",
    "Glycémie très élevée.": "السكر طالع بزاف.",
    "Buvez de l'eau et recontrôlez plus tard. Si cela se répète ou si vous vous sentez mal (soif intense, vomissements, fatigue), contactez votre médecin.": "شربو الما وعاودو قيسو من بعد. إلا تعاودات ولا حسيتو براسكم عيانين (عطش بزاف، الترجيع، العيا)، اتصلو بالطبيب.",
    "Au-dessus de l'objectif. Si cela se répète plusieurs jours de suite, parlez-en à votre médecin.": "فوق الهدف. إلا تعاودات بزاف ديال الأيام متتابعين، هضرو مع الطبيب.",
    "Un peu basse. Restez attentive aux signes de malaise (sueurs, tremblements).": "نازل شوية. ردّو البال لعلامات الدوخة (العرق، الرعشة).",
    "Très bien, dans l'objectif !": "مزيان بزاف، فالهدف!",
    "Attention :": "رد البال:",
    // Historique
    "Glycémie à jeun": "السكر على الريق", "Courbe de glycémie à jeun": "منحنى السكر على الريق", "Touchez un point pour voir le chiffre.": "بركو على شي نقطة باش تشوفو الرقم.", "Logo Îlot": "شعار Îlot", "14 jours": "14 يوم", "30 jours": "30 يوم", "3 mois": "3 شهور", "Période": "المدة",
    "Journal": "اليوميات", "Touchez une ligne pour la corriger ou la supprimer.": "ضغطو على شي سطر باش تصححوه ولا تمسحوه.",
    "Voir plus": "شوف كثر", "Rien pour l'instant.": "والو حتى لدابا.",
    "Pas encore de mesures à jeun sur cette période.": "ما كاين حتى قياس على الريق فهاد المدة.",
    "Bande verte = objectif · pointillés rouges = seuil d'hypoglycémie": "الخط الخضر = الهدف · النقط الحمرين = حد هبوط السكر",
    "Aujourd'hui": "اليوم", "Hier": "البارح",
    "À jeun": "على الريق", "Avant repas": "قبل الماكلة", "Après repas": "من بعد الماكلة", "2 h après repas": "ساعتين من بعد الماكلة",
    "Coucher": "قبل النعاس", "Contrôle": "مراقبة", "Malaise / contrôle": "دوخة / مراقبة", "Glycémie": "السكر", "Insuline": "الأنسولين",
    "Modifier": "بدّل",
    // Rappels
    "Notifications": "الإشعارات",
    "Rappels et relances quand l'application est ouverte ou en arrière-plan. Pour une alarme garantie, ajoutez aussi les rappels à l'agenda (plus bas).": "التذكير كيوصل ملي التطبيق محلول. باش تكونو متأكدين، زيدو حتى المنبهات فالأجندة (لتحت).",
    "Rappels, relances et recontrôle après une hypoglycémie arrivent même téléphone verrouillé et application fermée.": "التذكير والتنبيهات كيوصلو حتى إلا التيليفون مسدود والتطبيق مسدود.",
    "Recevez une alerte si votre proche oublie son injection, fait une hypoglycémie ou note deux injections le même jour — même téléphone verrouillé.": "توصلو بتنبيه إلا نسا القريب ديالكم الإبرة، ولا هبط ليه السكر، ولا سجل جوج إبرات فنفس النهار — حتى إلا التيليفون مسدود.",
    "Notifications bloquées : autorisez-les dans les réglages du navigateur.": "الإشعارات ممنوعة: سمحو بيها فإعدادات المتصفح.",
    "Notifications activées sur ce téléphone": "الإشعارات خدامة فهاد التيليفون", "Notifications pas encore activées.": "الإشعارات مازال ما تشعلاتش.",
    "Ce navigateur ne gère pas les notifications. Sur iPhone : ajoutez d'abord l'application à l'écran d'accueil (Partager → Sur l'écran d'accueil).": "هاد المتصفح ما كيقبلش الإشعارات. فالآيفون: زيدو التطبيق للشاشة الرئيسية (Partager → Sur l'écran d'accueil).",
    "Activer": "شعل", "Tester": "جرّب",
    "Heures des rappels": "أوقات التذكير", "Glycémie (matin)": "السكر (الصباح)", "Insuline (soir)": "الأنسولين (الليل)",
    "Relancer si oublié après": "عاود فكّر إلا تنسا من بعد", "30 minutes": "30 دقيقة", "1 heure": "ساعة", "2 heures": "ساعتين", "Ne pas relancer": "ما تعاودش",
    "Alarmes de secours": "منبهات الاحتياط",
    "Ajoute les rappels dans l'agenda du téléphone, une alarme par jour pour chacun. Elles sonnent même sans internet, application fermée.": "كيزيد التذكيرات فالأجندة ديال التيليفون، منبه واحد كل نهار لكل واحد. كيصونيو حتى بلا أنترنيت والتطبيق مسدود.",
    "Ajouter à l'agenda": "زيد للأجندة", "Ouvrez le fichier pour l'ajouter à l'agenda": "حلّو الملف باش يتزاد للأجندة",
    "Les rappels fonctionnent !": "التذكير خدام!", "Test": "تجربة", "Activez d'abord les notifications": "شعلو الإشعارات أولاً",
    "Sur iPhone : installez d'abord l'application (bouton Partager → « Sur l'écran d'accueil »), puis ouvrez-la depuis l'icône pour activer les alertes.": "فالآيفون: ثبتو التطبيق أولاً (Partager → « Sur l'écran d'accueil »)، ومن بعد حلّوه من الأيقونة باش تشعلو التنبيهات.",
    "Ce téléphone ou ce navigateur ne permet pas les alertes application fermée. Utilisez Chrome (Android) ou Safari (iPhone, iOS 16.4 ou plus).": "هاد التيليفون ولا المتصفح ما كيسمحش بالتنبيهات ملي التطبيق مسدود. خدمو بـ Chrome (أندرويد) ولا Safari (آيفون، iOS 16.4 ولا كثر).",
    "Notifications bloquées : autorisez-les dans les réglages du téléphone pour ce site.": "الإشعارات ممنوعة: سمحو بيها فإعدادات التيليفون لهاد الموقع.",
    "Touchez « Activer » pour recevoir les alertes même téléphone fermé.": "ضغطو على « شعل » باش توصلو بالتنبيهات حتى والتيليفون مسدود.",
    "Alertes actives, même téléphone verrouillé et application fermée.": "التنبيهات خدامة، حتى والتيليفون مسدود والتطبيق مسدود.",
    "Les alertes n'ont pas pu être activées": "التنبيهات ما قدرّاتش تشعل", "Réessayez avec une connexion internet.": "عاودو جربو مع الأنترنيت.",
    // Réglages
    "Mon compte": "الحساب ديالي", "Proches qui suivent": "العائلة لي كتتبع",
    "Ils voient les mesures et les injections sans pouvoir les modifier, et reçoivent une alerte en cas d'oubli ou d'hypoglycémie.": "كيشوفو القياسات والإبرات بلا ما يقدرو يبدلوهم، وكيوصلو بتنبيه إلا كان نسيان ولا هبوط فالسكر.",
    "Inviter un proche": "عرض على واحد من العائلة", "Ne plus suivre ce carnet": "ما بقيتش نتبع هاد الدفتر",
    "Profil": "المعلومات", "Langue": "اللغة", "Unité de glycémie": "وحدة السكر", "Nom de l'insuline": "سمية الأنسولين",
    "Dose habituelle (unités)": "الدوز العادي (وحدات)", "Objectifs à jeun": "الهدف على الريق",
    "À définir avec le médecin. Par défaut : 0,80 – 1,30 g/L.": "كيتحدد مع الطبيب. عادةً: 0,80 – 1,30 g/L.",
    "Minimum": "الأدنى", "Maximum": "الأقصى", "Pour le médecin": "للطبيب", "Sauvegarde": "نسخة احتياطية",
    "Les données restent uniquement sur ce téléphone. Faites une sauvegarde de temps en temps.": "المعلومات كتبقى غير فهاد التيليفون. ديرو نسخة احتياطية من وقت لآخر.",
    "Vos données sont enregistrées en ligne sur votre compte. Vous pouvez aussi garder une copie dans un fichier.": "المعلومات ديالكم محفوظة أونلاين فالحساب ديالكم. تقدرو تخليو حتى نسخة فملف.",
    "Sauvegarder": "حفظ نسخة", "Restaurer": "رجّع نسخة",
    "Une minute pour voir tout ce que fait l'application, à montrer aussi à vos proches.": "دقيقة وحدة باش تشوفو كلشي لي كيدير التطبيق، وتوريوه حتى للعائلة.",
    "Vidéo": "فيديو", "Démo": "ديمو",
    "Îlot aide au suivi et ne remplace pas l'avis médical. Ne modifiez jamais votre dose d'insuline sans l'accord de votre médecin.": "Îlot كيعاون فالتتبع وما كيعوضش الطبيب. عمركم ما تبدلو الدوز ديال الأنسولين بلا موافقة الطبيب.",
    "Vous êtes la personne suivie : vous pouvez tout saisir.": "نتوما الشخص لي كيتتبع: تقدرو تسجلو كلشي.",
    "Vous suivez le carnet de": "كتتبعو الدفتر ديال", "(lecture seule).": "(غير القراية).", "Connecté(e) :": "داخل(ة):",
    "Retirer ce proche ? Il ne verra plus vos mesures.": "نحيدو هاد القريب؟ ما بقاش غادي يشوف القياسات ديالكم.",
    "Proche retiré": "تحيد القريب", "Invitation copiée : collez-la dans un SMS ou WhatsApp": "الدعوة تنسخات: لصقوها فـ SMS ولا واتساب",
    "Liste indisponible hors ligne.": "اللائحة ما كايناش بلا أنترنيت.", "Aucun proche pour l'instant.": "حتى قريب حتى لدابا.",
    // Navigation
    "Historique": "السجل", "Afficher le mot de passe": "بيّن كلمة السر", "Masquer le mot de passe": "خبّي كلمة السر", "Repas": "الماكلة", "Rappels": "التذكير", "Réglages": "الإعدادات", "Navigation principale": "القائمة الرئيسية",
    // Saisies
    "Ma glycémie": "السكر ديالي", "Corriger la glycémie": "صحّح السكر", "Résultat (": "النتيجة (", "Moment": "الوقت",
    "Date": "التاريخ", "Heure": "الساعة", "Note": "ملاحظة", "(facultatif)": "(اختياري)", "Annuler": "إلغاء", "Enregistrer": "حفظ",
    "Mon injection": "الإبرة ديالي", "Corriger l'injection": "صحّح الإبرة", "Dose (unités)": "الدوز (وحدات)",
    "Zone d'injection": "بلاصة الإبرة", "Ventre": "الكرش", "Cuisse G": "الفخد اليسرى", "Cuisse D": "الفخد اليمنى", "Bras G": "الدراع اليسرى", "Bras D": "الدراع اليمنى",
    "Une unité de moins": "وحدة ناقصة", "Une unité de plus": "وحدة زايدة",
    "Supprimer cette mesure": "مسح هاد القياس", "Supprimer cette injection": "مسح هاد الإبرة", "Supprimer définitivement cette ligne ?": "نمسحو هاد السطر نهائياً؟",
    "ex. repas de fête hier soir": "مثلاً: عرس البارح فالليل", "ex. Lantus, Toujeo, Levemir…": "مثلاً: Lantus, Toujeo, Levemir…", "ex. 18": "مثلاً: 18",
    "Hypoglycémie : resucrez-vous maintenant": "هبوط السكر: كولو السكر دابا", "Mesure corrigée": "القياس تصحح",
    "Glycémie enregistrée": "السكر تسجل", "Dose invalide": "الدوز ماشي صحيح", "Injection corrigée": "الإبرة تصححات",
    "Injection enregistrée": "الإبرة تسجلات", "Supprimé": "تمسح", "Le rapport PDF est prêt": "التقرير PDF واجد", "Envoyer ou partager": "صيفطوه ولا بارطاجيوه", "Enregistrer sur le téléphone": "سجلوه فالتيليفون", "Rapport PDF enregistré": "التقرير PDF تسجل", "Le rapport n'a pas pu être créé": "ما قدرناش نصاوبو التقرير", "Enregistré": "تسجل", "Fichier invalide": "الملف ماشي صحيح",
    "Mesures ajoutées": "القياسات تزادو", "Sauvegarde restaurée": "النسخة رجعات",
    "Vidéo de présentation d'Îlot": "فيديو التعريف بـ Îlot", "Fermer la vidéo": "سد الفيديو",
    // Compte en ligne (cloud.js)
    "Email ou mot de passe incorrect.": "الإيميل ولا كلمة السر غالطين.",
    "Email pas encore confirmé : cliquez sur le lien reçu par email, puis reconnectez-vous.": "الإيميل مازال ما تأكدش: ضغطو على الرابط لي وصلكم فالإيميل، ومن بعد دخلو من جديد.",
    "Un compte existe déjà avec cet email. Connectez-vous.": "كاين حساب بهاد الإيميل. دخلو.",
    "Mot de passe trop faible : 8 caractères minimum.": "كلمة السر ضعيفة: على الأقل 8 حروف.",
    "Adresse email invalide.": "الإيميل ماشي صحيح.", "Trop de tentatives. Patientez une minute puis réessayez.": "بزاف ديال المحاولات. تسناو دقيقة وعاودو.",
    "Pas de connexion internet.": "ما كاينش الأنترنيت.", "Code invalide ou expiré. Demandez un nouveau code.": "الكود غالط ولا سالا. طلبو كود جديد.",
    "Trop de codes en attente : patientez qu'ils soient utilisés.": "بزاف ديال الكودات كيتسناو: تسناو حتى يتخدمو.",
    "Une erreur est survenue.": "وقع مشكل.", "Entrez une adresse email valide.": "دخلو إيميل صحيح.",
    "Le mot de passe doit faire au moins 8 caractères.": "كلمة السر خاصها تكون على الأقل 8 حروف.", "Entrez votre prénom.": "دخلو السمية ديالكم.",
    "Si un compte existe avec cet email, un lien pour choisir un nouveau mot de passe vient d'être envoyé.": "إلا كان حساب بهاد الإيميل، تصيفط ليكم رابط باش تختارو كلمة سر جديدة.",
    "Mot de passe modifié": "كلمة السر تبدلات", "Le code contient 6 caractères.": "الكود فيه 6 حروف.",
    "Vous suivez maintenant ce carnet": "ولّيتو كتتبعو هاد الدفتر",
    "Se déconnecter ? Les données restent enregistrées dans votre compte en ligne.": "تخرجو؟ المعلومات كتبقى محفوظة فالحساب ديالكم.",
    "Certaines mesures ne sont pas encore envoyées (pas de connexion). Si vous vous déconnectez maintenant, elles seront perdues. Continuer ?": "شي قياسات مازال ما تصيفطوش (ما كاينش الأنترنيت). إلا خرجتو دابا غادي يضيعو. نكملو؟",
    "Hors ligne": "بلا أنترنيت", "Synchronisation…": "كيتزامن…", "En ligne": "أونلاين", "Synchronisation impossible :": "التزامن ما مشاش:",
    "Votre proche": "القريب ديالكم", "Invitation — Îlot": "دعوة — Îlot", "Sans nom": "بلا سمية", "(moi)": "(أنا)",
    "Supprimer mon compte": "مسح الحساب ديالي", "Compte supprimé": "الحساب تمسح",
    "Supprimer définitivement votre compte ? Votre carnet, toutes vos mesures et injections seront effacés, et vos proches ne pourront plus le suivre. Cette action est irréversible.": "تمسحو الحساب ديالكم نهائياً؟ الدفتر وكاع القياسات والإبرات غادي يتمسحو، والعائلة ما بقاتش غادي تقدر تتبعو. ما كاينش الرجوع.",
    "Supprimer définitivement votre compte ? Vous ne suivrez plus aucun carnet. Cette action est irréversible.": "تمسحو الحساب ديالكم نهائياً؟ ما بقيتوش غادي تتبعو حتى دفتر. ما كاينش الرجوع.",
    "Dernière confirmation : tout effacer maintenant ?": "آخر تأكيد: نمسحو كلشي دابا؟",
    "Politique de confidentialité": "سياسة الخصوصية",
    "Carnet": "الدفتر", "Carnet suivi": "الدفتر لي كتتبعو",
    // Démo (demo.js)
    "Démo · données fictives, rien n'est enregistré": "ديمو · معلومات ماشي حقيقية، والو ما كيتسجل",
    "Fatima": "فاطمة", "Un proche": "واحد من العائلة", "Alerte": "تنبيه", "Voir l'application comme": "شوف التطبيق بحال",
    "Simuler une alerte": "جرّب تنبيه", "Quitter la démo": "خرج من الديمو", "Montre connectée": "المكانة الذكية", "Montre": "المكانة",
    "C'est fait": "تدارت", "Dans 15 min": "من بعد 15 دقيقة", "maintenant": "دابا", "chez son proche": "عند القريب ديالها",
    "D'accord, rappel dans 15 minutes": "واخا، غادي نفكركم من بعد 15 دقيقة", "Je vous le redemande tout à l'heure.": "غادي نعاود نسولكم من بعد شوية.",
    "Injection déjà notée": "الإبرة مسجلة من قبل", "Une injection est déjà enregistrée aujourd'hui. Rien n'a été ajouté.": "كاينة إبرة مسجلة اليوم. ما تزاد والو.",
    "Injection enregistrée ✓": "الإبرة تسجلات ✓", "Noté depuis la notification": "تسجلات من الإشعار",
    "Repas de fête hier soir": "عرس البارح فالليل", "Sueurs au réveil": "العرق ملي فاقت", "Après 3 morceaux de sucre": "من بعد 3 قوالب ديال السكر",
    "Vue du proche : il voit tout, en lecture seule": "شاشة القريب: كيشوف كلشي، غير القراية",
    "Vue de Fatima : elle saisit ses mesures": "شاشة فاطمة: هي لي كتسجل القياسات ديالها",
    // Notifications (titres sans emoji)
    "Glycémie pas encore notée": "السكر مازال ما تسجلش", "Avez-vous mesuré votre glycémie ce matin ?": "واش قستو السكر هاد الصباح؟",
    "C'est l'heure de mesurer votre glycémie à jeun.": "وقت تقيسو السكر على الريق.",
    "Injection d'insuline": "الإبرة ديال الأنسولين", "Injection pas encore notée": "الإبرة مازال ما تسجلاتش",
    "Avez-vous fait votre injection ? Si oui, notez-la.": "واش درتو الإبرة؟ إلا درتوها، سجلوها.",
    "Avez-vous fait votre injection ? Si oui, notez-la dans l'application.": "واش درتو الإبرة؟ إلا درتوها، سجلوها فالتطبيق.",
    "Recontrôle": "عاودو قيسو", "Recontrôle de la glycémie": "عاودو قيسو السكر", "Cela fait 15 minutes : recontrôlez votre glycémie.": "دازت 15 دقيقة: عاودو قيسو السكر.",
    "Vérifiez avec elle qu'il ne s'agit pas d'une double dose.": "تأكدو معاها بلي ماشي دوز مضاعف.",
    "L'injection était prévue à 21:00. Un petit appel pour vérifier ?": "الإبرة كانت مع 21:00. شي تيليفون صغير باش تتأكدو؟",
    "C'est l'heure de votre injection (18 unités).": "وقت الإبرة ديالكم (18 وحدة).",
  };

  // ---------- Textes avec une partie variable ----------
  const units = n => { const v = parseFloat(String(n).replace(',', '.')); return v >= 3 && v <= 10 ? 'وحدات' : 'وحدة'; };
  const SLOT_AR = { 'avant le déjeuner': 'قبل الغدا', '2 h après le déjeuner': 'ساعتين من بعد الغدا', 'avant le dîner': 'قبل العشا', '2 h après le dîner': 'ساعتين من بعد العشا', 'au coucher': 'قبل النعاس' };
  const PAT = [
    [/^Glycémie : (avant le déjeuner|2 h après le déjeuner|avant le dîner|2 h après le dîner|au coucher)$/, (m, w) => `السكر: ${SLOT_AR[w]}`],
    [/^Avez-vous mesuré votre glycémie \((avant le déjeuner|2 h après le déjeuner|avant le dîner|2 h après le dîner|au coucher)\) \?$/, (m, w) => `واش قستو السكر (${SLOT_AR[w]})؟`],
    [/^Faite (.+) soir \? La noter$/, (m, d) => `تدارت ${d === 'hier' ? 'البارح' : d} فالليل؟ سجلوها`],
    [/^Bonjour (.+)$/, (m, n) => `السلام ${n}`],
    [/^Suivi de (.+)$/, (m, n) => `التتبع ديال ${n === 'mon proche' ? 'القريب ديالي' : n}`],
    [/^(Mesurée|Faite|Prévue|Rappel|rappel) à (\d{1,2}:\d\d)$/, (m, w, h) => `${{ Mesurée: 'تقاس', Faite: 'تدارت', Prévue: 'مبرمجة', Rappel: 'التذكير', rappel: 'التذكير' }[w]} مع ${h}`],
    [/^([\d,.]+) unités de (.+)$/, (m, n, x) => `${n} ${units(n)} ديال ${x}`],
    [/^([\d,.]+) unités$/, (m, n) => `${n} ${units(n)}`],
    [/^([\d,.]+) U$/, (m, n) => `${n} ${units(n)}`],
    [/^(.+) \(ex\. (.+)\)$/, (m, u, x) => `${u} (مثلاً ${x})`],
    [/^En (.+)\.$/, (m, u) => `بـ ${u}.`],
    [/^(.+) à (\d{1,2}:\d\d)$/, (m, d, h) => `${tr(d)} مع ${h}`],
    [/^(.+) à (\d{1,2}:\d\d)\.$/, (m, d, h) => `${tr(d)} مع ${h}.`],
    [/^Dernière zone : (.+)\. Pensez à changer d'endroit\.$/, (m, z) => `آخر بلاصة: ${tr(z)}. بدلو البلاصة.`],
    [/^une injection de ([\d,.]+) unités a déjà été notée (aujourd'hui|hier) à (\d\d:\d\d)\. Ne refaites pas l'injection si elle a déjà été faite\.$/,
      (m, n, j, h) => `تسجلات إبرة ديال ${n} ${units(n)} ${j === 'hier' ? 'البارح' : 'اليوم'} مع ${h}. ما تعاودوش الإبرة إلا كانت ديجا تدارت.`],
    [/^([\d,.]+) unités, c'est différent de votre dose habituelle \(([\d,.]+)\)\. Confirmer \?$/, (m, a, b) => `${a} ${units(a)}، هادا ماشي الدوز العادي ديالكم (${b}). متأكدين؟`],
    [/^Valeur inhabituelle : vérifiez l'unité \((.+)\)\.$/, (m, u) => `رقم غريب: تأكدو من الوحدة (${u}).`],
    [/^Ajouter les (\d+) mesures de ce fichier à votre carnet en ligne \?$/, (m, n) => `نزيدو ${n} قياس من هاد الملف للدفتر ديالكم؟`],
    [/^Restaurer (\d+) mesures \? Les données actuelles seront remplacées\.$/, (m, n) => `نرجعو ${n} قياس؟ المعلومات لي كاينة دابا غادي تتبدل.`],
    [/^Hors ligne · (\d+) en attente d'envoi$/, (m, n) => `بلا أنترنيت · ${n} كيتسناو يتصيفطو`],
    [/^Synchronisé à (\d\d:\d\d)$/, (m, h) => `متزامن مع ${h}`],
    [/^Synchronisation impossible : (.+)$/, (m, e) => `التزامن ما مشاش: ${tr(e)}`],
    [/^Compte créé ! Un email de confirmation a été envoyé à (.+)\. Cliquez sur le lien qu'il contient, puis connectez-vous\.$/, (m, e) => `الحساب تصاوب! تصيفط إيميل التأكيد لـ ${e}. ضغطو على الرابط لي فيه، ومن بعد دخلو.`],
    [/^(\d+) mesure\(s\) déjà saisie\(s\) importée\(s\)$/, (m, n) => `${n} قياس تزادو للحساب`],
    [/^Retirer (.+)$/, (m, n) => `نحيد ${n === 'ce proche' ? 'هاد القريب' : n}`],
    [/^Ne plus suivre le carnet de (.+) \?$/, (m, n) => `ما بقيتوش غادي تتبعو الدفتر ديال ${n === 'ce proche' ? 'هاد القريب' : n}؟`],
    [/^Hypoglycémie de (.+)$/, (m, n) => `هبوط السكر عند ${tr(n)}`],
    [/^(.+) n'a pas noté son injection$/, (m, n) => `الإبرة ديال ${tr(n)} ما تسجلاتش`],
    [/^(.+) : 2 injections notées à moins de 24 h$/, (m, n) => `${tr(n)}: جوج إبرات تسجلو فأقل من 24 ساعة`],
    [/^L'injection était prévue à (\d\d:\d\d)\. Un petit appel pour vérifier \?$/, (m, h) => `الإبرة كانت مع ${h}. شي تيليفون صغير باش تتأكدو؟`],
    [/^C'est l'heure de votre injection(?: \(([\d,.]+) unités\))?\.$/, (m, n) => n ? `وقت الإبرة ديالكم (${n} ${units(n)}).` : 'وقت الإبرة ديالكم.'],
    [/^([\d,.]+) unités de (.+) à (\d\d:\d\d)\. C'est noté, merci !$/, (m, n, x, h) => `${n} ${units(n)} ديال ${x} مع ${h}. تسجلات، شكراً!`],
    [/^Pour suivre (.+) diabète dans l'application « Îlot » :\n1\. Ouvre (\S+)\n2\. Crée un compte\n3\. Choisis « Je suis un proche » et entre le code : (\w+)\n\(Code valable 7 jours, une seule fois\.\)$/,
      (m, n, u, c) => `باش تتبع السكر ديال ${n === 'mon' ? 'ديالي' : n.replace(/^(.*)$/, '$1')} فالتطبيق « Îlot »:\n1. حل ${u}\n2. صاوب حساب\n3. ختار « أنا من العائلة » ودخل الكود: ${c}\n(الكود صالح 7 أيام، مرة وحدة.)`],
  ];

  function tr(s) {
    if (lang === 'fr' || s == null) return s;
    const str = String(s), k = str.trim();
    if (!k || !/[A-Za-zÀ-ÿ]/.test(k)) return s;
    // Emoji ou symboles au début / à la fin (🩸 …, … ✅) : on traduit le texte entre les deux
    const m = k.match(/^([\p{Extended_Pictographic}\uFE0F\u200d\s]*)([\s\S]*?)([\s\p{Extended_Pictographic}\uFE0F✓]*)$/u);
    const pre = m[1], core = m[2], post = m[3];
    let r = EX[core];
    if (r === undefined) for (const [re, f] of PAT) { if (re.test(core)) { r = core.replace(re, f); break; } }
    if (r === undefined && core.includes(' · ')) {
      const parts = core.split(' · '); const t = parts.map(p => tr(p));
      if (t.some((x, i) => x !== parts[i])) r = t.join(' · ');
    }
    if (r === undefined) return s;
    return str.replace(k, pre + r + post);
  }

  // ---------- Application à la page ----------
  const ATTRS = ['placeholder', 'aria-label', 'title'];
  const skip = el => !el || el.closest('script,style,[data-no-i18n],input,textarea');
  function doText(n) {
    if (skip(n.parentElement)) return;
    if (n.__tr === undefined || n.nodeValue !== n.__tr) n.__fr = n.nodeValue;     // nouveau texte écrit par l'appli
    const v = tr(n.__fr);
    n.__tr = v;
    if (n.nodeValue !== v) n.nodeValue = v;
  }
  function doAttrs(el) {
    if (el.closest('script,style,[data-no-i18n]')) return;
    el.__a = el.__a || {};
    for (const a of ATTRS) {
      if (!el.hasAttribute(a)) continue;
      const cur = el.getAttribute(a), st = el.__a[a];
      const fr = st && cur === st.tr ? st.fr : cur;
      const v = tr(fr);
      el.__a[a] = { fr, tr: v };
      if (cur !== v) el.setAttribute(a, v);
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = w.nextNode())) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }
  let busy = false;
  const obs = new MutationObserver(list => {
    if (busy) return; busy = true;
    try {
      for (const r of list) {
        if (r.type === 'characterData') doText(r.target);
        else if (r.type === 'attributes') doAttrs(r.target);
        else r.addedNodes.forEach(walk);
      }
    } finally { obs.takeRecords(); busy = false; }
  });
  function applyDir() {
    document.documentElement.lang = lang === 'ary' ? 'ar-MA' : 'fr';
    document.documentElement.dir = LANGS[lang].dir;
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
    const sel = document.getElementById('s-lang'); if (sel) sel.value = lang;
  }
  function start() {
    applyDir(); walk(document.body);
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // Boîtes de confirmation du navigateur
  const nativeConfirm = window.confirm.bind(window);
  window.confirm = msg => nativeConfirm(tr(msg));

  window.I18N = {
    get lang() { return lang; },
    loc: () => LANGS[lang].loc,
    t: tr,
    set(l) {
      if (!LANGS[l] || l === lang) return;
      lang = l; localStorage.setItem(KEY, l);
      busy = true; applyDir(); walk(document.body); obs.takeRecords(); busy = false;
      document.dispatchEvent(new CustomEvent('ilot-lang', { detail: l }));
    },
  };
})();
