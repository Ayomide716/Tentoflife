-- Self-service sign-up with administrator approval. Anyone can create a login,
-- but it has no access until an administrator approves it and chooses the role.

create table public.access_requests (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null,
  requested_role public.staff_role,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.staff (id)
);
create index access_requests_status_idx on public.access_requests (status, created_at);
create index access_requests_decided_by_idx on public.access_requests (decided_by);

alter table public.access_requests enable row level security;
create policy "admins and the requester read access requests" on public.access_requests
  for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));

-- Logins created from the sign-up screen (marked self_signup) become access requests.
create function private.on_auth_user_created() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  role_text text := meta ->> 'requested_role';
begin
  if meta ->> 'self_signup' = 'true' then
    insert into public.access_requests (user_id, full_name, email, requested_role)
    values (
      new.id,
      left(coalesce(nullif(btrim(meta ->> 'full_name'), ''), split_part(new.email, '@', 1)), 120),
      lower(new.email),
      case when role_text in (select unnest(enum_range(null::public.staff_role))::text)
           and role_text <> 'admin' then role_text::public.staff_role end
    )
    on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.on_auth_user_created();

create function public.approve_access_request(p_user_id uuid, p_role public.staff_role) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.access_requests;
begin
  if not private.is_admin() then raise exception 'Only administrators can approve accounts.' using errcode = '42501'; end if;
  select * into r from public.access_requests where user_id = p_user_id for update;
  if r.user_id is null or r.status <> 'pending' then
    raise exception 'That request has already been handled.' using errcode = 'P0001';
  end if;
  insert into public.staff (id, full_name, role, email)
  values (r.user_id, r.full_name, p_role, r.email)
  on conflict (id) do update set role = excluded.role, active = true;
  update public.access_requests set status = 'approved', decided_at = now(), decided_by = auth.uid() where user_id = r.user_id;
end;
$$;

create function public.decline_access_request(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only administrators can decline accounts.' using errcode = '42501'; end if;
  update public.access_requests set status = 'declined', decided_at = now(), decided_by = auth.uid()
   where user_id = p_user_id and status = 'pending';
  if not found then raise exception 'That request has already been handled.' using errcode = 'P0001'; end if;
end;
$$;

revoke execute on function public.approve_access_request(uuid, public.staff_role), public.decline_access_request(uuid) from public, anon;
grant execute on function public.approve_access_request(uuid, public.staff_role), public.decline_access_request(uuid) to authenticated;
revoke execute on function private.on_auth_user_created() from public, anon, authenticated;

create trigger access_requests_audit after insert or update or delete on public.access_requests
  for each row execute function public.audit_row();

revoke all on public.access_requests from anon;

-- audit_row(): find the record id whether the table's key is "id" or "user_id".
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  diff jsonb;
  rec jsonb := to_jsonb(coalesce(new, old));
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
  values (auth.uid(), tg_op, tg_table_name, coalesce(rec ->> 'id', rec ->> 'user_id'), diff);
  return coalesce(new, old);
end;
$$;
revoke execute on function public.audit_row() from public, anon, authenticated;
