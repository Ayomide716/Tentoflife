-- Tent of Life foundation: staff and roles, HMOs, patients, and an audit trail.
-- Every table has row-level security. Only active staff can read or write
-- clinical data; nothing is visible to anonymous visitors.

create extension if not exists pg_trgm with schema extensions;

-- ── Staff & roles ──────────────────────────────────────────────────────────
create type public.staff_role as enum (
  'admin', 'doctor', 'nurse', 'front_desk', 'cashier', 'pharmacist', 'lab_scientist', 'accountant'
);

create table public.staff (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 2 and 120),
  role public.staff_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.staff is 'Hospital staff with a login. One row per auth user who may use the system.';

create function public.is_active_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where id = (select auth.uid()) and active);
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where id = (select auth.uid()) and active and role = 'admin');
$$;

revoke execute on function public.is_active_staff(), public.is_admin() from public, anon;
grant execute on function public.is_active_staff(), public.is_admin() to authenticated;

alter table public.staff enable row level security;
create policy "staff read self or admin" on public.staff
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "admin manages staff" on public.staff
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ── HMOs ───────────────────────────────────────────────────────────────────
create table public.hmos (
  id smallint generated always as identity primary key,
  name text not null unique check (length(btrim(name)) > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
comment on table public.hmos is 'Health maintenance organisations and schemes (including NHIA) that cover patients.';

insert into public.hmos (name) values
  ('NHIA'), ('Hygeia HMO'), ('AXA Mansard'), ('Reliance HMO'), ('Leadway Health');

alter table public.hmos enable row level security;
create policy "staff read hmos" on public.hmos
  for select to authenticated using ((select public.is_active_staff()));
create policy "admin manages hmos" on public.hmos
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ── Patients ───────────────────────────────────────────────────────────────
create sequence public.patient_mrn_seq start 1;

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  mrn text not null unique default ('TOL-' || lpad(nextval('public.patient_mrn_seq')::text, 6, '0')),
  first_name text not null check (length(btrim(first_name)) between 1 and 80),
  last_name text not null check (length(btrim(last_name)) between 1 and 80),
  full_name text generated always as (first_name || ' ' || last_name) stored,
  sex text not null check (sex in ('F', 'M')),
  date_of_birth date check (date_of_birth between date '1900-01-01' and current_date),
  phone text check (phone ~ '^0[789][01][0-9]{8}$'),
  email text check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  address text,
  hmo_id smallint references public.hmos (id),
  hmo_enrollee_id text,
  blood_group text check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  genotype text check (genotype in ('AA', 'AS', 'AC', 'SS', 'SC')),
  allergies text[] not null default '{}',
  next_of_kin_name text,
  next_of_kin_phone text check (next_of_kin_phone ~ '^0[789][01][0-9]{8}$'),
  consent_given_at timestamptz,
  created_by uuid references public.staff (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint enrollee_needs_hmo check (hmo_enrollee_id is null or hmo_id is not null)
);
comment on table public.patients is 'Registered patients. MRN is assigned automatically as TOL-000001, TOL-000002, …';
comment on column public.patients.phone is 'Nigerian mobile number, 11 digits with no spaces, e.g. 08031234567.';

create index patients_full_name_trgm on public.patients using gin (lower(full_name) extensions.gin_trgm_ops);
create index patients_phone_idx on public.patients (phone);
create index patients_created_at_idx on public.patients (created_at desc);

alter table public.patients enable row level security;
create policy "staff read patients" on public.patients
  for select to authenticated using ((select public.is_active_staff()));
create policy "staff register patients" on public.patients
  for insert to authenticated with check ((select public.is_active_staff()));
create policy "staff update patients" on public.patients
  for update to authenticated using ((select public.is_active_staff())) with check ((select public.is_active_staff()));
-- No delete policy: patient records are never deleted from the app.

-- ── updated_at ─────────────────────────────────────────────────────────────
create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger staff_touch before update on public.staff for each row execute function public.touch_updated_at();
create trigger patients_touch before update on public.patients for each row execute function public.touch_updated_at();

-- ── Audit trail (NDPA) ─────────────────────────────────────────────────────
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid default auth.uid(),
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE', 'VIEW')),
  table_name text not null,
  record_id text not null,
  changes jsonb
);
comment on table public.audit_log is 'Who created, changed or viewed which record, and when. Written only by triggers and log_patient_view().';
create index audit_log_record_idx on public.audit_log (table_name, record_id, at desc);
create index audit_log_actor_idx on public.audit_log (actor, at desc);

alter table public.audit_log enable row level security;
create policy "admin reads audit log" on public.audit_log
  for select to authenticated using ((select public.is_admin()));
-- No insert/update/delete policies: rows arrive only through the security-definer functions below.

create function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  diff jsonb;
begin
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('from', o.value, 'to', n.value))
      into diff
      from jsonb_each(to_jsonb(new)) n
      join jsonb_each(to_jsonb(old)) o using (key)
     where n.value is distinct from o.value and n.key not in ('updated_at', 'full_name');
    if diff is null then
      return new;
    end if;
  elsif tg_op = 'INSERT' then
    diff := to_jsonb(new);
  else
    diff := to_jsonb(old);
  end if;
  insert into public.audit_log (actor, action, table_name, record_id, changes)
  values (auth.uid(), tg_op, tg_table_name, coalesce(new.id, old.id)::text, diff);
  return coalesce(new, old);
end;
$$;

create trigger patients_audit after insert or update or delete on public.patients
  for each row execute function public.audit_row();
create trigger staff_audit after insert or update or delete on public.staff
  for each row execute function public.audit_row();

create function public.log_patient_view(patient_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_active_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into public.audit_log (actor, action, table_name, record_id)
  values (auth.uid(), 'VIEW', 'patients', patient_id::text);
end;
$$;
revoke execute on function public.log_patient_view(uuid) from public, anon;
grant execute on function public.log_patient_view(uuid) to authenticated;
revoke execute on function public.audit_row(), public.touch_updated_at() from public, anon, authenticated;

-- ── Lock out anonymous access entirely ─────────────────────────────────────
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;
