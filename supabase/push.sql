-- =====================================================================
--  Mon Suivi Diabète — notifications push (téléphone fermé)
--  À exécuter APRÈS schema.sql. Peut être relancé sans risque.
--
--  - push_subscriptions : les téléphones qui acceptent les notifications
--  - alerts_sent        : historique, pour n'envoyer chaque alerte qu'une fois
--  - due_alerts()       : calcule les alertes à envoyer maintenant
--                         (appelée chaque minute par la fonction « alertes »)
-- =====================================================================

create table if not exists public.push_subscriptions (
  endpoint    text primary key check (endpoint like 'https://%' and length(endpoint) < 1000),
  user_id     uuid not null references auth.users(id) on delete cascade,
  p256dh      text not null check (length(p256dh) < 200),
  auth        text not null check (length(auth) < 100),
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists push_select_own on public.push_subscriptions;
create policy push_select_own on public.push_subscriptions for select to authenticated
  using (user_id = auth.uid());
revoke all on public.push_subscriptions from anon;
revoke insert, update, delete on public.push_subscriptions from authenticated;

create table if not exists public.alerts_sent (
  patient_id  uuid not null references public.patients(id) on delete cascade,
  kind        text not null,
  ref         text not null,
  sent_at     timestamptz not null default now(),
  primary key (patient_id, kind, ref)
);
alter table public.alerts_sent enable row level security;   -- aucune règle : invisible pour les utilisateurs
revoke all on public.alerts_sent from anon, authenticated;

-- Enregistre le téléphone de l'utilisateur connecté (un téléphone = un compte à la fois)
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into push_subscriptions (endpoint, user_id, p256dh, auth, user_agent)
    values (p_endpoint, auth.uid(), p_p256dh, p_auth, left(p_user_agent, 200))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, created_at = now();
end $$;

create or replace function public.delete_push_subscription(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

revoke execute on function public.save_push_subscription(text, text, text, text),
  public.delete_push_subscription(text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text),
  public.delete_push_subscription(text) to authenticated;

-- ---------------------------------------------------------------------
--  Calcul des alertes. p_now permet de tester à une heure donnée.
--  Pour chaque carnet, à l'heure locale de la personne (réglage « tz ») :
--   pour elle :  rappel glycémie, relance, rappel injection, relance,
--                recontrôle 15 min après une hypoglycémie
--   pour ses proches : injection oubliée, hypoglycémie, double injection
--  Chaque alerte n'est envoyée qu'une fois (alerts_sent), et seulement
--  dans les 3 h qui suivent l'heure prévue.
-- ---------------------------------------------------------------------
create or replace function public.due_alerts(p_now timestamptz default now())
returns table (endpoint text, p256dh text, auth text, title text, body text, tag text, action text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  p        record;
  h        record;
  s        jsonb;
  tz       text;
  lnow     timestamp;
  lday     date;
  mins     int;
  morning  int;
  evening  int;
  late     int;
  who      text;
  dose_txt text;
  has_jeun boolean;
  n_ins    int;
  val_txt  text;
begin
  create temp table if not exists _due (
    patient_id uuid, audience text, kind text, ref text, title text, body text, action text
  ) on commit drop;
  truncate _due;

  for p in select id, name, settings from patients loop
    s := coalesce(p.settings, '{}'::jsonb);
    tz := coalesce(nullif(s->>'tz', ''), 'Europe/Paris');
    begin
      lnow := p_now at time zone tz;
    exception when others then
      tz := 'Europe/Paris'; lnow := p_now at time zone tz;
    end;
    lday := lnow::date;
    mins := extract(hour from lnow)::int * 60 + extract(minute from lnow)::int;
    begin
      morning := split_part(coalesce(nullif(s->>'morning', ''), '08:00'), ':', 1)::int * 60
               + split_part(coalesce(nullif(s->>'morning', ''), '08:00'), ':', 2)::int;
      evening := split_part(coalesce(nullif(s->>'evening', ''), '21:00'), ':', 1)::int * 60
               + split_part(coalesce(nullif(s->>'evening', ''), '21:00'), ':', 2)::int;
      late := coalesce(nullif(s->>'late', '')::int, 60);
    exception when others then
      morning := 480; evening := 1260; late := 60;
    end;
    who := coalesce(nullif(p.name, ''), 'Votre proche');
    dose_txt := case when coalesce(s->>'dose', '') <> '' then ' (' || replace(s->>'dose', '.', ',') || ' unités)' else '' end;

    select exists (select 1 from entries e where e.patient_id = p.id and e.deleted_at is null
                     and e.type = 'glucose' and e.ctx = 'jeun' and (e.ts at time zone tz)::date = lday)
      into has_jeun;
    select count(*) from entries e where e.patient_id = p.id and e.deleted_at is null
       and e.type = 'insulin' and (e.ts at time zone tz)::date = lday
      into n_ins;

    -- Rappels pour la personne suivie
    if not has_jeun and mins >= morning and mins < least(morning + 180, 14 * 60) then
      insert into _due values (p.id, 'owner', 'rappel-gly', lday::text, '🩸 Glycémie du matin',
        'C''est l''heure de mesurer votre glycémie à jeun.', 'gly');
    end if;
    if late > 0 and not has_jeun and mins >= morning + late and mins < least(morning + late + 180, 14 * 60) then
      insert into _due values (p.id, 'owner', 'rappel-gly-late', lday::text, '🩸 Glycémie pas encore notée',
        'Avez-vous mesuré votre glycémie ce matin ?', 'gly');
    end if;
    if n_ins = 0 and mins >= evening and mins < evening + 180 then
      insert into _due values (p.id, 'owner', 'rappel-ins', lday::text, '💉 Injection d''insuline',
        'C''est l''heure de votre injection' || dose_txt || '.', 'ins');
    end if;
    if late > 0 and n_ins = 0 and mins >= evening + late and mins < evening + late + 180 then
      insert into _due values (p.id, 'owner', 'rappel-ins-late', lday::text, '💉 Injection pas encore notée',
        'Avez-vous fait votre injection ? Si oui, notez-la dans l''application.', 'ins');
    end if;

    -- Alertes pour les proches
    if n_ins = 0 and mins >= evening + greatest(late, 60) and mins < evening + greatest(late, 60) + 180 then
      insert into _due values (p.id, 'viewer', 'oubli-ins', lday::text,
        '💉 ' || who || ' n''a pas noté son injection',
        'L''injection était prévue à ' || to_char(make_time(evening / 60, evening % 60, 0), 'HH24:MI') || '. Un petit appel pour vérifier ?', '');
    end if;
    if n_ins >= 2 then
      insert into _due values (p.id, 'viewer', 'double-ins', lday::text,
        '⚠️ ' || who || ' : 2 injections notées aujourd''hui',
        'Vérifiez avec elle qu''il ne s''agit pas d''une double dose.', '');
    end if;

    for h in select e.id, e.value, e.ts from entries e
             where e.patient_id = p.id and e.deleted_at is null and e.type = 'glucose' and e.value < 70
               and e.ts > p_now - interval '6 hours' and e.ts <= p_now + interval '10 minutes' loop
      val_txt := case s->>'unit'
        when 'mgdL' then h.value::text || ' mg/dL'
        when 'mmol' then replace(round(h.value / 18.016, 1)::text, '.', ',') || ' mmol/L'
        else replace(to_char(h.value / 100.0, 'FM0.00'), '.', ',') || ' g/L' end;
      insert into _due values (p.id, 'viewer', 'hypo', h.id, '⚠️ Hypoglycémie de ' || who,
        val_txt || ' à ' || to_char(h.ts at time zone tz, 'HH24:MI') || '.', '');
      if p_now >= h.ts + interval '15 minutes' and p_now < h.ts + interval '2 hours'
         and not exists (select 1 from entries e2 where e2.patient_id = p.id and e2.deleted_at is null
                           and e2.type = 'glucose' and e2.ts > h.ts) then
        insert into _due values (p.id, 'owner', 'recontrole', h.id, '🩸 Recontrôle de la glycémie',
          'Cela fait 15 minutes : recontrôlez votre glycémie.', 'gly');
      end if;
    end loop;
  end loop;

  delete from alerts_sent where sent_at < p_now - interval '30 days';

  return query
    with ins as (
      insert into alerts_sent (patient_id, kind, ref, sent_at)
        select distinct d.patient_id, d.kind, d.ref, p_now from _due d
      on conflict do nothing
      returning alerts_sent.patient_id, alerts_sent.kind, alerts_sent.ref
    )
    select ps.endpoint, ps.p256dh, ps.auth, d.title, d.body, d.kind || '-' || d.ref, d.action
    from ins
    join _due d on d.patient_id = ins.patient_id and d.kind = ins.kind and d.ref = ins.ref
    join members m on m.patient_id = d.patient_id
                  and m.role = case d.audience when 'owner' then 'owner' else 'viewer' end
    join push_subscriptions ps on ps.user_id = m.user_id;
end $$;

revoke execute on function public.due_alerts(timestamptz) from public, anon, authenticated;
