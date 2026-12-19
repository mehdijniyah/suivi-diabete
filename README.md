# Îlot

<img src="icon.svg" width="72" alt="Logo Îlot" align="right">

*Prendre soin, ensemble.* Le nom vient des îlots de Langerhans, les cellules du pancréas qui fabriquent l'insuline. Le logo montre une goutte qui sort de l'eau, comme un petit îlot.


Application web (PWA) de suivi : glycémie du matin, injection d'insuline du soir, rappels,
historique, export pour le médecin — avec comptes et partage en famille (Supabase).

- **La personne suivie** saisit ses mesures et ses injections.
- **Les proches invités** voient tout en lecture seule et reçoivent une alerte (oubli d'injection,
  hypoglycémie, double injection), même téléphone verrouillé.
- Fonctionne hors ligne : les saisies sont envoyées dès que le réseau revient.
- Sans configuration Supabase, l'application reste 100 % locale (données sur le téléphone).

## Démo

- **Démo interactive** (données fictives, sans compte) : https://ilot-sante.pages.dev/?demo
- **Vidéo** (1 min 22, avec voix off) : https://ilot-sante.pages.dev/demo/demo.mp4

## Mise en route de Supabase (une seule fois, ~10 min)

1. Créer un compte gratuit sur https://supabase.com puis **New project**
   (région conseillée : *Europe (Frankfurt / Paris)*, noter le mot de passe de la base).
2. **SQL Editor → New query** : coller tout le contenu de `supabase/schema.sql`, puis **Run**.
3. **Authentication → URL Configuration** :
   - *Site URL* : `https://ilot-sante.pages.dev/` (et `https://ilot-sante.pages.dev/**` dans les Redirect URLs)
   - *Redirect URLs* : ajouter la même adresse.

Le site est hébergé sur Cloudflare Pages (gratuit) : chaque envoi sur la branche `main` le met à jour. L'ancienne adresse Netlify affiche un bandeau qui renvoie vers la nouvelle.
4. **Project Settings → API** (ou bouton **Connect**) : copier *Project URL* et la clé
   *anon / publishable* dans `config.js`.
   Cette clé est prévue pour être publique ; les données sont protégées par les règles RLS du schéma.
5. Publier (`git push`). Ouvrir le site, créer le compte de la personne suivie
   (« Je fais mon propre suivi »), puis *Réglages → Inviter un proche*.

Astuce : les emails de confirmation de Supabase sont en anglais par défaut ; on peut les traduire dans
*Authentication → Email Templates*.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | L'application (écrans, saisies, graphiques, rappels) |
| `demo.js` | Mode démo (`?demo`) : données fictives isolées des vraies données |
| `cloud.js` | Connexion, carnet partagé, synchronisation hors ligne, alertes des proches |
| `config.js` | Adresse et clé publique du projet Supabase |
| `supabase/schema.sql` | Tables, règles de sécurité (RLS) et fonctions d'invitation |
| `sw.js` | Fonctionnement hors ligne et notifications |
| `supabase/push.sql`, `supabase/cron.sql`, `supabase/functions/alertes/` | Alertes envoyées par le serveur, même application fermée |
| `supabase/account.sql` | Suppression du compte depuis l'application (Réglages → Supprimer mon compte) |
| `icon.svg`, `icon-*.png`, `badge-96.png` | Logo et icônes de l'application |
| `vendor/supabase.js` | Bibliothèque Supabase JS (v2.120.1) |

Îlot aide au suivi et ne remplace pas l'avis médical.
