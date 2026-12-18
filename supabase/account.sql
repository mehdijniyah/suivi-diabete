-- =====================================================================
--  Îlot — suppression du compte par l'utilisateur (exigence Google Play)
--  Efface le compte ; par cascade : ses carnets (mesures, injections,
--  invitations, alertes), ses accès de proche et ses téléphones abonnés.
--  Peut être relancé sans risque.
-- =====================================================================
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Non connecté'; end if;
  delete from public.push_subscriptions where user_id = uid;
  delete from public.patients where created_by = uid;      -- carnets dont il est propriétaire
  delete from public.members where user_id = uid;
  delete from auth.users where id = uid;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
