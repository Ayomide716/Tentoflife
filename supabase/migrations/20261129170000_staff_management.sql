-- Staff management: email on staff rows, an admin-only directory with last
-- sign-in, and guards so the hospital can never lock itself out.

alter table public.staff add column email text;
update public.staff s set email = lower(u.email) from auth.users u where u.id = s.id;
alter table public.staff alter column email set not null;
alter table public.staff add constraint staff_email_key unique (email);

-- Admin-only directory, including when each person last signed in (from auth.users).
create function public.staff_directory()
returns table (
  id uuid,
  full_name text,
  email text,
  role public.staff_role,
  active boolean,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  must_change_password boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Only administrators can view staff.' using errcode = '42501';
  end if;
  return query
    select s.id, s.full_name, s.email, s.role, s.active, s.created_at, u.last_sign_in_at,
           coalesce((u.raw_user_meta_data ->> 'must_change_password')::boolean, false)
      from public.staff s
      join auth.users u on u.id = s.id
     order by s.active desc, s.full_name;
end;
$$;
revoke execute on function public.staff_directory() from public, anon;
grant execute on function public.staff_directory() to authenticated;

-- Never leave the hospital without an active administrator, and never let an
-- administrator deactivate or demote themselves by accident.
create function private.guard_staff_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  losing_admin boolean;
begin
  if tg_op = 'DELETE' then
    losing_admin := old.role = 'admin' and old.active;
  else
    losing_admin := old.role = 'admin' and old.active and (new.role <> 'admin' or not new.active);
    if old.id = (select auth.uid()) and (not new.active or new.role <> old.role) then
      raise exception 'You can''t change your own role or deactivate your own account. Ask another administrator.'
        using errcode = 'P0001';
    end if;
  end if;
  if losing_admin and not exists (
    select 1 from public.staff where role = 'admin' and active and id <> old.id
  ) then
    raise exception 'Tent of Life needs at least one active administrator.' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger staff_guard before update or delete on public.staff
  for each row execute function private.guard_staff_change();
