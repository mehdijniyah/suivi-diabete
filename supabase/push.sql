-- =====================================================================
--  Îlot — notifications push (téléphone fermé)
--  À exécuter APRÈS schema.sql. Peut être relancé sans risque.
--
--  - push_subscriptions : les téléphones qui acceptent les notifications
--  - alerts_sent        : historique, pour n'envoyer chaque alerte qu'une fois
--  - due_alerts()       : calcule les alertes à envoyer maintenant
--                         (appelée chaque minute par la fonction « alertes »)
--  - push_snoozes, confirm_injection(), snooze_alert() : boutons
--    « C'est fait » et « Dans 15 min » des notifications (montre, écran verrouillé)
-- =====================================================================

create table if not exists public.push_subscriptions (
  endpoint    text primary key check (endpoint like 'https://%' and length(endpoint) < 1000),
  user_id     uuid not null references auth.users(id) on delete cascade,
  p256dh      text not null check (length(p256dh) < 200),
  auth        text not null check (length(auth) < 100),
  user_agent  text,
  created_at  timestamptz not null default now()
);
alter table public.push_subscriptions add column if not exists lang text not null default 'fr';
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
-- p_lang : langue des notifications de ce téléphone ('fr' ou 'ary' = darija)
drop function if exists public.save_push_subscription(text, text, text, text);
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text,
                                                         p_user_agent text default null, p_lang text default 'fr')
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into push_subscriptions (endpoint, user_id, p256dh, auth, user_agent, lang)
    values (p_endpoint, auth.uid(), p_p256dh, p_auth, left(p_user_agent, 200),
            case when p_lang = 'ary' then 'ary' else 'fr' end)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, lang = excluded.lang, created_at = now();
end $$;

create or replace function public.delete_push_subscription(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

revoke execute on function public.save_push_subscription(text, text, text, text, text),
  public.delete_push_subscription(text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text, text),
  public.delete_push_subscription(text) to authenticated;

-- ---------------------------------------------------------------------
--  Boutons des notifications. Appelés uniquement par la fonction « alertes »
--  après vérification d'un jeton signé propre à la personne et au jour.
-- ---------------------------------------------------------------------
create table if not exists public.push_snoozes (
  id          bigint generated always as identity primary key,
  patient_id  uuid not null references public.patients(id) on delete cascade,
  kind        text not null check (kind in ('ins', 'gly')),
  day         date not null,
  due_at      timestamptz not null,
  sent        boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists push_snoozes_due_idx on public.push_snoozes(patient_id) where not sent;
alter table public.push_snoozes enable row level security;   -- aucune règle : invisible pour les utilisateurs
revoke all on public.push_snoozes from anon, authenticated;

-- Jour local de la personne suivie (réglage « tz »)
create or replace function public.patient_today(s jsonb, out tz text, out lday date)
language plpgsql stable as $$
begin
  tz := coalesce(nullif(s->>'tz', ''), 'Europe/Paris');
  begin
    lday := (now() at time zone tz)::date;
  exception when others then
    tz := 'Europe/Paris'; lday := (now() at time zone tz)::date;
  end;
end $$;

-- « C'est fait » : note l'injection du jour avec la dose habituelle.
-- N'ajoute jamais une deuxième injection le même jour.
create or replace function public.confirm_injection(p_patient uuid, p_day date)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s     jsonb;
  t     record;
  d     numeric;
  owner uuid;
begin
  perform pg_advisory_xact_lock(hashtext('ilot-ins-' || p_patient::text));
  select settings into s from patients where id = p_patient;
  if not found then return jsonb_build_object('status', 'inconnu'); end if;
  s := coalesce(s, '{}'::jsonb);
  select * into t from patient_today(s);
  if p_day is distinct from t.lday then return jsonb_build_object('status', 'expire'); end if;
  if exists (select 1 from entries e where e.patient_id = p_patient and e.deleted_at is null
               and e.type = 'insulin' and (e.ts at time zone t.tz)::date = t.lday) then
    return jsonb_build_object('status', 'deja');
  end if;
  begin
    d := nullif(replace(coalesce(s->>'dose', ''), ',', '.'), '')::numeric;
  exception when others then d := null;
  end;
  if d is null or d <= 0 or d > 200 then return jsonb_build_object('status', 'sans-dose'); end if;
  select user_id into owner from members where patient_id = p_patient and role = 'owner' limit 1;
  insert into entries (id, patient_id, type, ts, dose, insulin_name, note, created_by)
    values ('n' || replace(gen_random_uuid()::text, '-', ''), p_patient, 'insulin', now(), round(d, 1),
            nullif(left(coalesce(s->>'insulin', ''), 80), ''), 'Noté depuis la notification', owner);
  return jsonb_build_object('status', 'ok', 'dose', round(d, 1), 'insulin', coalesce(s->>'insulin', ''),
                            'time', to_char(now() at time zone t.tz, 'HH24:MI'));
end $$;

-- « Dans 15 min » : le rappel revient un quart d'heure plus tard (6 fois par jour au plus)
create or replace function public.snooze_alert(p_patient uuid, p_kind text, p_day date)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s jsonb;
  t record;
begin
  if p_kind not in ('ins', 'gly') then return jsonb_build_object('status', 'inconnu'); end if;
  select settings into s from patients where id = p_patient;
  if not found then return jsonb_build_object('status', 'inconnu'); end if;
  select * into t from patient_today(coalesce(s, '{}'::jsonb));
  if p_day is distinct from t.lday then return jsonb_build_object('status', 'expire'); end if;
  if (select count(*) from push_snoozes where patient_id = p_patient and kind = p_kind and day = t.lday) >= 6 then
    return jsonb_build_object('status', 'trop');
  end if;
  update push_snoozes set sent = true where patient_id = p_patient and kind = p_kind and not sent;
  insert into push_snoozes (patient_id, kind, day, due_at) values (p_patient, p_kind, t.lday, now() + interval '15 minutes');
  return jsonb_build_object('status', 'ok');
end $$;

revoke execute on function public.confirm_injection(uuid, date), public.snooze_alert(uuid, text, date),
  public.patient_today(jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
--  Calcul des alertes. p_now permet de tester à une heure donnée.
--  Pour chaque carnet, à l'heure locale de la personne (réglage « tz ») :
--   pour elle :  rappel glycémie, relance, rappel injection, relance,
--                recontrôle 15 min après une hypoglycémie
--   pour ses proches : injection oubliée, hypoglycémie, double injection
--  Chaque alerte n'est envoyée qu'une fois (alerts_sent), et seulement
--  dans les 3 h qui suivent l'heure prévue.
-- ---------------------------------------------------------------------
drop function if exists public.due_alerts(timestamptz);
create or replace function public.due_alerts(p_now timestamptz default now())
returns table (endpoint text, p256dh text, auth text, title text, body text, tag text, action text,
               pid uuid, lday_out date, aud text, lang text)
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
  dose_ar  text;
  who_ar   text;
  has_jeun boolean;
  n_ins    int;
  val_txt  text;
  sn       record;
  sl       record;
  st       int;
  sctx     text;
  lab      text;
  lab_ar   text;
begin
  create temp table if not exists _due (
    patient_id uuid, audience text, kind text, ref text, title text, body text, action text, day date,
    title_ar text, body_ar text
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
    who_ar := coalesce(nullif(p.name, ''), 'القريب ديالكم');
    dose_ar := case when coalesce(s->>'dose', '') = '' then ''
                    when replace(s->>'dose', ',', '.') ~ '^([3-9]|10)(\.0+)?$' then ' (' || replace(s->>'dose', '.', ',') || ' وحدات)'
                    else ' (' || replace(s->>'dose', '.', ',') || ' وحدة)' end;
    dose_txt := case when coalesce(s->>'dose', '') <> '' then ' (' || replace(s->>'dose', '.', ',') || ' unités)' else '' end;

    select exists (select 1 from entries e where e.patient_id = p.id and e.deleted_at is null
                     and e.type = 'glucose' and e.ctx = 'jeun' and (e.ts at time zone tz)::date = lday)
      into has_jeun;
    select count(*) from entries e where e.patient_id = p.id and e.deleted_at is null
       and e.type = 'insulin' and (e.ts at time zone tz)::date = lday
      into n_ins;

    -- Rappels pour la personne suivie
    if not has_jeun and mins >= morning and mins < least(morning + 180, 14 * 60) then
      insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'owner', 'rappel-gly', lday::text, '🩸 Glycémie du matin',
        'C''est l''heure de mesurer votre glycémie à jeun.', 'gly',
        '🩸 السكر ديال الصباح', 'وقت تقيسو السكر على الريق.');
    end if;
    if late > 0 and not has_jeun and mins >= morning + late and mins < least(morning + late + 180, 14 * 60) then
      insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'owner', 'rappel-gly-late', lday::text, '🩸 Glycémie pas encore notée',
        'Avez-vous mesuré votre glycémie ce matin ?', 'gly',
        '🩸 السكر مازال ما تسجلش', 'واش قستو السكر هاد الصباح؟');
    end if;
    if n_ins = 0 and mins >= evening and mins < evening + 180 then
      insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'owner', 'rappel-ins', lday::text, '💉 Injection d''insuline',
        'C''est l''heure de votre injection' || dose_txt || '.', 'ins',
        '💉 الإبرة ديال الأنسولين', 'وقت الإبرة ديالكم' || dose_ar || '.');
    end if;
    if late > 0 and n_ins = 0 and mins >= evening + late and mins < evening + late + 180 then
      insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'owner', 'rappel-ins-late', lday::text, '💉 Injection pas encore notée',
        'Avez-vous fait votre injection ? Si oui, notez-la dans l''application.', 'ins',
        '💉 الإبرة مازال ما تسجلاتش', 'واش درتو الإبرة؟ إلا درتوها، سجلوها فالتطبيق.');
    end if;

    -- Autres mesures de glycémie choisies dans Rappels (settings.slots = {id: {on, t}}).
    -- Une mesure du même contexte entre 2 h 30 avant et 2 h après l'heure prévue compte comme faite
    -- (même règle que slotEntry() dans index.html).
    if jsonb_typeof(s->'slots') = 'object' then
      for sl in select key, value from jsonb_each(s->'slots') loop
        continue when jsonb_typeof(sl.value) <> 'object' or coalesce(sl.value->>'on', '') <> 'true';
        select x.c, x.fr, x.ar into sctx, lab, lab_ar from (values
          ('avdej', 'avant',   'avant le déjeuner',     'قبل الغدا'),
          ('apdej', 'apres',   '2 h après le déjeuner', 'ساعتين من بعد الغدا'),
          ('avdin', 'avant',   'avant le dîner',        'قبل العشا'),
          ('apdin', 'apres',   '2 h après le dîner',    'ساعتين من بعد العشا'),
          ('couch', 'coucher', 'au coucher',            'قبل النعاس')) as x(id, c, fr, ar)
          where x.id = sl.key;
        continue when sctx is null;
        begin
          st := split_part(sl.value->>'t', ':', 1)::int * 60 + split_part(sl.value->>'t', ':', 2)::int;
        exception when others then
          continue;
        end;
        continue when st is null or st < 0 or st >= 1440 or mins < st or mins >= st + 180;
        continue when exists (select 1 from entries e where e.patient_id = p.id and e.deleted_at is null
            and e.type = 'glucose' and e.ctx = sctx and (e.ts at time zone tz)::date = lday
            and extract(hour from e.ts at time zone tz)::int * 60 + extract(minute from e.ts at time zone tz)::int
                between st - 150 and st + 120);
        if mins < st + 120 then
          insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'owner', 'rappel-gly-' || sl.key, lday::text,
            '🩸 Glycémie : ' || lab, 'C''est l''heure de mesurer votre glycémie.', 'gly-' || sl.key,
            '🩸 السكر: ' || lab_ar, 'وقت تقيسو السكر.');
        end if;
        if late > 0 and mins >= st + late then
          insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'owner', 'relance-gly-' || sl.key, lday::text,
            '🩸 Glycémie pas encore notée', 'Avez-vous mesuré votre glycémie (' || lab || ') ?', 'gly-' || sl.key,
            '🩸 السكر مازال ما تسجلش', 'واش قستو السكر (' || lab_ar || ')؟');
        end if;
      end loop;
    end if;

    -- Rappels repoussés avec « Dans 15 min » (seulement si ce n'est toujours pas fait)
    for sn in select x.id, x.kind from push_snoozes x
              where x.patient_id = p.id and not x.sent and x.due_at <= p_now and x.day = lday loop
      update push_snoozes set sent = true where id = sn.id;
      if sn.kind = 'ins' and n_ins = 0 then
        insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'owner', 'snooze-ins', sn.id::text, '💉 Petit rappel : injection',
          'Avez-vous fait votre injection' || dose_txt || ' ?', 'ins',
        '💉 تذكير صغير: الإبرة', 'واش درتو الإبرة' || dose_ar || '؟');
      elsif sn.kind = 'gly' and not has_jeun then
        insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'owner', 'snooze-gly', sn.id::text, '🩸 Petit rappel : glycémie',
          'Pensez à mesurer votre glycémie à jeun.', 'gly',
        '🩸 تذكير صغير: السكر', 'ما تنساوش تقيسو السكر على الريق.');
      end if;
    end loop;

    -- Alertes pour les proches
    if n_ins = 0 and mins >= evening + greatest(late, 60) and mins < evening + greatest(late, 60) + 180 then
      insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'viewer', 'oubli-ins', lday::text,
        '💉 ' || who || ' n''a pas noté son injection',
        'L''injection était prévue à ' || to_char(make_time(evening / 60, evening % 60, 0), 'HH24:MI') || '. Un petit appel pour vérifier ?', '',
        '💉 الإبرة ديال ' || who_ar || ' ما تسجلاتش', 'الإبرة كانت مع ' || to_char(make_time(evening / 60, evening % 60, 0), 'HH24:MI') || '. شي تيليفون صغير باش تتأكدو؟');
    end if;
    if n_ins >= 2 then
      insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'viewer', 'double-ins', lday::text,
        '⚠️ ' || who || ' : 2 injections notées aujourd''hui',
        'Vérifiez avec elle qu''il ne s''agit pas d''une double dose.', '',
        '⚠️ ' || who_ar || ': جوج إبرات تسجلو اليوم', 'تأكدو معاها بلي ماشي دوز مضاعف.');
    end if;

    for h in select e.id, e.value, e.ts from entries e
             where e.patient_id = p.id and e.deleted_at is null and e.type = 'glucose' and e.value < 70
               and e.ts > p_now - interval '6 hours' and e.ts <= p_now + interval '10 minutes' loop
      val_txt := case s->>'unit'
        when 'mgdL' then h.value::text || ' mg/dL'
        when 'mmol' then replace(round(h.value / 18.016, 1)::text, '.', ',') || ' mmol/L'
        else replace(to_char(h.value / 100.0, 'FM0.00'), '.', ',') || ' g/L' end;
      insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'viewer', 'hypo', h.id, '⚠️ Hypoglycémie de ' || who,
        val_txt || ' à ' || to_char(h.ts at time zone tz, 'HH24:MI') || '.', '',
        '⚠️ هبوط السكر عند ' || who_ar, val_txt || ' مع ' || to_char(h.ts at time zone tz, 'HH24:MI') || '.');
      if p_now >= h.ts + interval '15 minutes' and p_now < h.ts + interval '2 hours'
         and not exists (select 1 from entries e2 where e2.patient_id = p.id and e2.deleted_at is null
                           and e2.type = 'glucose' and e2.ts > h.ts) then
        insert into _due (patient_id, audience, kind, ref, title, body, action, title_ar, body_ar) values (p.id, 'owner', 'recontrole', h.id, '🩸 Recontrôle de la glycémie',
          'Cela fait 15 minutes : recontrôlez votre glycémie.', 'gly',
        '🩸 عاودو قيسو السكر', 'دازت 15 دقيقة: عاودو قيسو السكر.');
      end if;
    end loop;
    update _due set day = lday where _due.patient_id = p.id;
  end loop;

  delete from push_snoozes where created_at < p_now - interval '3 days';
  delete from alerts_sent where sent_at < p_now - interval '30 days';

  return query
    with ins as (
      insert into alerts_sent (patient_id, kind, ref, sent_at)
        select distinct d.patient_id, d.kind, d.ref, p_now from _due d
      on conflict do nothing
      returning alerts_sent.patient_id, alerts_sent.kind, alerts_sent.ref
    )
    select ps.endpoint, ps.p256dh, ps.auth,
           case when ps.lang = 'ary' then coalesce(d.title_ar, d.title) else d.title end,
           case when ps.lang = 'ary' then coalesce(d.body_ar, d.body) else d.body end,
           d.kind || '-' || d.ref, d.action, d.patient_id, d.day, d.audience, ps.lang
    from ins
    join _due d on d.patient_id = ins.patient_id and d.kind = ins.kind and d.ref = ins.ref
    join members m on m.patient_id = d.patient_id
                  and m.role = case d.audience when 'owner' then 'owner' else 'viewer' end
    join push_subscriptions ps on ps.user_id = m.user_id;
end $$;

revoke execute on function public.due_alerts(timestamptz) from public, anon, authenticated;
