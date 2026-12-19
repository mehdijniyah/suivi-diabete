-- =====================================================================
--  Mon Suivi Diabète — schéma Supabase
--  À coller une seule fois dans : Supabase > SQL Editor > New query > Run
--
--  Modèle :
--   - patients : le carnet de suivi d'une personne (réglages inclus)
--   - members  : qui a accès à quel carnet (owner = la personne suivie,
--                viewer = un proche invité, en lecture seule)
--   - entries  : glycémies et injections
--   - invites  : codes d'invitation à usage unique (valables 7 jours)
--
--  La sécurité repose sur le Row Level Security : chaque requête est
--  filtrée selon l'utilisateur connecté (auth.uid()).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table if not exists public.patients (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default '',
  settings    jsonb not null default '{}'::jsonb,
  created_by  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.members (
  patient_id    uuid not null references public.patients(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  role          text not null check (role in ('owner', 'viewer')),
  display_name  text not null default '',
  email         text,
  created_at    timestamptz not null default now(),
  primary key (patient_id, user_id)
);
create index if not exists members_user_idx on public.members(user_id);

create table if not exists public.entries (
  id            text primary key check (length(id) between 8 and 64),
  patient_id    uuid not null references public.patients(id) on delete cascade,
  type          text not null check (type in ('glucose', 'insulin')),
  ts            timestamptz not null,
  value         integer check (value between 20 and 600),           -- glycémie en mg/dL
  ctx           text check (ctx in ('jeun', 'avant', 'apres', 'coucher', 'malaise')),
  dose          numeric(5,1) check (dose > 0 and dose <= 200),      -- unités d'insuline
  insulin_name  text check (length(insulin_name) <= 80),
  site          text check (length(site) <= 40),
  note          text check (length(note) <= 500),
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  constraint entry_shape check (
    (type = 'glucose' and value is not null) or
    (type = 'insulin' and dose is not null)
  )
);
create index if not exists entries_patient_updated_idx on public.entries(patient_id, updated_at);

create table if not exists public.invites (
  code        text primary key,
  patient_id  uuid not null references public.patients(id) on delete cascade,
  created_by  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  expires_at  timestamptz not null default now() + interval '7 days',
  used_by     uuid references auth.users(id) on delete set null,
  used_at     timestamptz
);

-- ---------- updated_at automatique (sert à la synchronisation) ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists entries_touch on public.entries;
create trigger entries_touch before insert or update on public.entries
  for each row execute function public.touch_updated_at();

-- Une entrée ne peut pas changer de carnet ni d'auteur après création
create or replace function public.entries_guard() returns trigger
language plpgsql as $$
begin
  if new.patient_id <> old.patient_id then
    raise exception 'patient_id ne peut pas être modifié';
  end if;
  new.created_by := old.created_by;
  return new;
end $$;

drop trigger if exists entries_guard on public.entries;
create trigger entries_guard before update on public.entries
  for each row execute function public.entries_guard();

-- ---------- Fonctions d'aide (security definer : évite la récursion RLS) ----------
create or replace function public.is_member(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where patient_id = p and user_id = auth.uid());
$$;

create or replace function public.is_owner(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where patient_id = p and user_id = auth.uid() and role = 'owner');
$$;

-- ---------- Row Level Security ----------
alter table public.patients enable row level security;
alter table public.members  enable row level security;
alter table public.entries  enable row level security;
alter table public.invites  enable row level security;

drop policy if exists patients_select on public.patients;
create policy patients_select on public.patients for select to authenticated
  using (public.is_member(id));
drop policy if exists patients_update on public.patients;
create policy patients_update on public.patients for update to authenticated
  using (public.is_owner(id)) with check (public.is_owner(id));

drop policy if exists members_select on public.members;
create policy members_select on public.members for select to authenticated
  using (public.is_member(patient_id));
-- Le propriétaire peut retirer un proche ; un proche peut se retirer lui-même
drop policy if exists members_delete on public.members;
create policy members_delete on public.members for delete to authenticated
  using (role = 'viewer' and (public.is_owner(patient_id) or user_id = auth.uid()));

drop policy if exists entries_select on public.entries;
create policy entries_select on public.entries for select to authenticated
  using (public.is_member(patient_id));
drop policy if exists entries_insert on public.entries;
create policy entries_insert on public.entries for insert to authenticated
  with check (public.is_owner(patient_id));
drop policy if exists entries_update on public.entries;
create policy entries_update on public.entries for update to authenticated
  using (public.is_owner(patient_id)) with check (public.is_owner(patient_id));
-- Pas de suppression physique : on renseigne deleted_at (nécessaire à la synchro)

drop policy if exists invites_select on public.invites;
create policy invites_select on public.invites for select to authenticated
  using (public.is_owner(patient_id));
drop policy if exists invites_delete on public.invites;
create policy invites_delete on public.invites for delete to authenticated
  using (public.is_owner(patient_id));

-- Aucun accès pour les visiteurs non connectés
revoke all on public.patients, public.members, public.entries, public.invites from anon;

-- ---------- Actions (RPC) ----------

-- Crée le carnet de la personne connectée (ou renvoie celui qui existe déjà)
create or replace function public.create_patient(p_name text, p_settings jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  pid uuid;
begin
  if uid is null then raise exception 'Non connecté'; end if;
  select patient_id into pid from members where user_id = uid and role = 'owner' limit 1;
  if pid is not null then return pid; end if;
  insert into patients (name, settings, created_by)
    values (left(coalesce(p_name, ''), 80), coalesce(p_settings, '{}'::jsonb), uid)
    returning id into pid;
  insert into members (patient_id, user_id, role, display_name, email)
    values (pid, uid, 'owner', left(coalesce(p_name, ''), 80), (select email from auth.users where id = uid));
  return pid;
end $$;

-- Génère un code d'invitation (6 caractères, sans 0/O/1/I pour éviter les confusions)
create or replace function public.create_invite(p_patient uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
  i int;
  b bytea;
begin
  if not public.is_owner(p_patient) then raise exception 'Accès refusé'; end if;
  delete from invites where patient_id = p_patient and (used_at is not null or expires_at < now());
  if (select count(*) from invites where patient_id = p_patient) >= 10 then
    raise exception 'Trop de codes en attente';
  end if;
  loop
    -- gen_random_uuid() est intégré à Postgres (aléatoire cryptographique) :
    -- pas besoin de l'extension pgcrypto, rangée dans un autre schéma sur Supabase.
    -- 32 symboles : chaque octet % 32 donne une répartition uniforme.
    c := '';
    b := uuid_send(gen_random_uuid());
    for i in 0..5 loop
      c := c || substr(alphabet, 1 + (get_byte(b, i) % length(alphabet)), 1);
    end loop;
    begin
      insert into invites (code, patient_id, created_by) values (c, p_patient, auth.uid());
      return c;
    exception when unique_violation then
      -- très rare : on réessaie avec un autre code
    end;
  end loop;
end $$;

-- Un proche rejoint un carnet avec un code
create or replace function public.accept_invite(p_code text, p_display_name text default '')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  inv invites%rowtype;
begin
  if uid is null then raise exception 'Non connecté'; end if;
  select * into inv from invites
    where code = upper(replace(trim(p_code), ' ', ''))
      and used_at is null and expires_at > now()
    for update;
  if not found then raise exception 'Code invalide ou expiré'; end if;
  insert into members (patient_id, user_id, role, display_name, email)
    values (inv.patient_id, uid, 'viewer', left(coalesce(p_display_name, ''), 80),
            (select email from auth.users where id = uid))
    on conflict (patient_id, user_id) do nothing;
  update invites set used_by = uid, used_at = now() where code = inv.code;
  return inv.patient_id;
end $$;

revoke execute on function public.create_patient(text, jsonb), public.create_invite(uuid),
  public.accept_invite(text, text), public.is_member(uuid), public.is_owner(uuid) from public, anon;
grant execute on function public.create_patient(text, jsonb), public.create_invite(uuid),
  public.accept_invite(text, text), public.is_member(uuid), public.is_owner(uuid) to authenticated;

-- ---------- Temps réel : les proches voient les nouvelles mesures en direct ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'entries') then
    alter publication supabase_realtime add table public.entries;
  end if;
end $$;
