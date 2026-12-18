-- Tâche planifiée : appelle la fonction « alertes » chaque minute.
-- Remplacer METTRE_LE_SECRET par la valeur du secret CRON_SECRET de la fonction.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('METTRE_LE_SECRET', 'alertes_cron_secret', 'Secret partagé avec la fonction alertes')
where not exists (select 1 from vault.secrets where name = 'alertes_cron_secret');

select cron.unschedule('alertes-diabete') where exists (select 1 from cron.job where jobname = 'alertes-diabete');
select cron.schedule('alertes-diabete', '* * * * *', $$
  select net.http_post(
    url := 'https://mcyibqwufihygaknwunx.supabase.co/functions/v1/alertes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'alertes_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000);
$$);
