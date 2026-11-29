-- Hardening after the Supabase advisors ran:
-- 1. Move the role-check helpers into a private schema the API does not expose.
-- 2. Split admin "for all" policies so each action has a single permissive policy.
-- 3. Index the foreign keys on patients.
-- log_patient_view() stays callable by signed-in users on purpose; it checks for active staff itself.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.is_active_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where id = (select auth.uid()) and active);
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff where id = (select auth.uid()) and active and role = 'admin');
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- staff
drop policy "staff read self or admin" on public.staff;
drop policy "admin manages staff" on public.staff;
create policy "staff read self or admin" on public.staff
  for select to authenticated using (id = (select auth.uid()) or (select private.is_admin()));
create policy "admin adds staff" on public.staff
  for insert to authenticated with check ((select private.is_admin()));
create policy "admin updates staff" on public.staff
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin removes staff" on public.staff
  for delete to authenticated using ((select private.is_admin()));

-- hmos
drop policy "staff read hmos" on public.hmos;
drop policy "admin manages hmos" on public.hmos;
create policy "staff read hmos" on public.hmos
  for select to authenticated using ((select private.is_active_staff()));
create policy "admin adds hmos" on public.hmos
  for insert to authenticated with check ((select private.is_admin()));
create policy "admin updates hmos" on public.hmos
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- patients
drop policy "staff read patients" on public.patients;
drop policy "staff register patients" on public.patients;
drop policy "staff update patients" on public.patients;
create policy "staff read patients" on public.patients
  for select to authenticated using ((select private.is_active_staff()));
create policy "staff register patients" on public.patients
  for insert to authenticated with check ((select private.is_active_staff()));
create policy "staff update patients" on public.patients
  for update to authenticated using ((select private.is_active_staff())) with check ((select private.is_active_staff()));

-- audit log
drop policy "admin reads audit log" on public.audit_log;
create policy "admin reads audit log" on public.audit_log
  for select to authenticated using ((select private.is_admin()));

create or replace function public.log_patient_view(patient_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into public.audit_log (actor, action, table_name, record_id)
  values (auth.uid(), 'VIEW', 'patients', patient_id::text);
end;
$$;

drop function public.is_active_staff();
drop function public.is_admin();

create index patients_created_by_idx on public.patients (created_by);
create index patients_hmo_id_idx on public.patients (hmo_id);
