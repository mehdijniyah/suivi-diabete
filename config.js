/* Connexion au projet Supabase.
   Valeurs à copier depuis Supabase > Project Settings > API (ou « Connect ») :
     - url     : Project URL         (ex. https://abcdefgh.supabase.co)
     - anonKey : clé « anon » / « publishable »
   Cette clé est faite pour être publique : la protection des données est assurée
   par les règles de sécurité (RLS) définies dans supabase/schema.sql.
   Laisser vide = application sans compte, données uniquement sur le téléphone. */
window.SUPABASE_CONFIG = {
  url: 'https://mcyibqwufihygaknwunx.supabase.co',
  anonKey: 'sb_publishable_Qs3SRwBuQV4fh93IKipqEA_pn7eNKPl',
  // Clé publique des notifications push (la clé privée est uniquement dans les secrets Supabase)
  // Déménagement de l'hébergement : sur l'ancienne adresse, un bandeau invite à ouvrir la nouvelle.
  newOrigin: 'https://ilot-sante.pages.dev',
  oldHosts: ['ilot-sante.netlify.app'],
  vapidPublicKey: 'BLYnqD2U1ZYbEfoZBPKJAVnCn_GNlhKnX75uy5O57u46Tu6yB_39fbaovrHikQpKBEkB9TIX1T3sc-87HVmCrDE',
};
