/* Connexion au projet Supabase.
   Valeurs à copier depuis Supabase > Project Settings > API (ou « Connect ») :
     - url     : Project URL         (ex. https://abcdefgh.supabase.co)
     - anonKey : clé « anon » / « publishable »
   Cette clé est faite pour être publique : la protection des données est assurée
   par les règles de sécurité (RLS) définies dans supabase/schema.sql.
   Laisser vide = application sans compte, données uniquement sur le téléphone. */
window.SUPABASE_CONFIG = {
  url: '',
  anonKey: '',
};
