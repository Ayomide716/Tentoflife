-- Finances: accounts (cash, bank, POS, online), expenses with approval and
-- receipts, transfers between accounts, other income, a cash & bank book and a
-- cash-basis profit and loss summary. Patient payments flow in automatically.

create table public.finance_accounts (
  id smallint generated always as identity primary key,
  name text not null unique check (length(btrim(name)) > 0),
  kind text not null check (kind in ('cash', 'petty_cash', 'bank', 'pos', 'online')),
  receives_method public.payment_method unique,
  opening_balance numeric(14, 2) not null default 0,
  opened_on date not null default current_date,
  active boolean not null default true,
  sort integer not null default 0
);
insert into public.finance_accounts (name, kind, receives_method, sort) values
  ('Cash at hand', 'cash', 'cash', 1),
  ('Main bank account', 'bank', 'transfer', 2),
  ('POS settlement', 'pos', 'pos', 3),
  ('Paystack', 'online', 'paystack', 4),
  ('Petty cash', 'petty_cash', null, 5);
-- HMO settlements arrive in the bank.
create table public.finance_settings (id boolean primary key default true check (id), hmo_account_id smallint references public.finance_accounts (id));
insert into public.finance_settings (hmo_account_id) select id from public.finance_accounts where name = 'Main bank account';

create table public.expense_categories (
  id smallint generated always as identity primary key,
  name text not null unique check (length(btrim(name)) > 0),
  active boolean not null default true
);
insert into public.expense_categories (name) values
  ('Diesel and fuel'), ('Electricity'), ('Salaries and wages'), ('Rent'), ('Drugs and medical supplies'), ('Lab reagents'),
  ('Repairs and maintenance'), ('Cleaning and sanitation'), ('Food and catering'), ('Transport'),
  ('Phone and internet'), ('Bank charges'), ('Taxes and levies'), ('Professional fees'), ('Other');

create sequence public.expense_no_seq start 1;
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('EXP-' || lpad(nextval('public.expense_no_seq')::text, 6, '0')),
  spent_on date not null default current_date,
  category_id smallint not null references public.expense_categories (id),
  description text not null check (length(btrim(description)) > 0),
  amount numeric(14, 2) not null check (amount > 0),
  account_id smallint not null references public.finance_accounts (id),
  payee text,
  reference text,
  receipt_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text,
  created_by uuid references public.staff (id) default auth.uid(),
  created_at timestamptz not null default now(),
  decided_by uuid references public.staff (id),
  decided_at timestamptz
);
create index expenses_spent_idx on public.expenses (spent_on desc);
create index expenses_status_idx on public.expenses (status, spent_on desc);
create index expenses_category_idx on public.expenses (category_id);
create index expenses_account_idx on public.expenses (account_id);
create index expenses_created_by_idx on public.expenses (created_by);
create index expenses_decided_by_idx on public.expenses (decided_by);

create table public.account_transfers (
  id uuid primary key default gen_random_uuid(),
  from_account smallint not null references public.finance_accounts (id),
  to_account smallint not null references public.finance_accounts (id),
  amount numeric(14, 2) not null check (amount > 0),
  transferred_on date not null default current_date,
  note text,
  created_by uuid references public.staff (id) default auth.uid(),
  created_at timestamptz not null default now(),
  check (from_account <> to_account)
);
create index account_transfers_from_idx on public.account_transfers (from_account);
create index account_transfers_to_idx on public.account_transfers (to_account);
create index account_transfers_created_by_idx on public.account_transfers (created_by);

create table public.other_income (
  id uuid primary key default gen_random_uuid(),
  received_on date not null default current_date,
  account_id smallint not null references public.finance_accounts (id),
  description text not null check (length(btrim(description)) > 0),
  amount numeric(14, 2) not null check (amount > 0),
  created_by uuid references public.staff (id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index other_income_account_idx on public.other_income (account_id);
create index other_income_created_by_idx on public.other_income (created_by);

-- Every movement of money through an account, oldest first. Lagos dates.
create view public.account_movements with (security_invoker = true) as
select a.id as account_id, (p.received_at at time zone 'Africa/Lagos')::date as on_date, p.received_at as at,
       'payment' as kind, p.amount::numeric as amount,
       'Payment ' || p.receipt_no || coalesce(' · ' || pt.full_name, ' · ' || i.customer_name, '') as description, p.id::text as ref
  from public.payments p
  join public.invoices i on i.id = p.invoice_id
  left join public.patients pt on pt.id = i.patient_id
  join public.finance_accounts a
    on a.receives_method = p.method
    or (p.method = 'hmo' and a.id = (select hmo_account_id from public.finance_settings))
union all
select a.id, (p.refunded_at at time zone 'Africa/Lagos')::date, p.refunded_at, 'refund', -p.amount,
       'Refund ' || p.receipt_no || coalesce(' · ' || p.refund_reason, ''), p.id::text
  from public.payments p
  join public.finance_accounts a
    on a.receives_method = p.method
    or (p.method = 'hmo' and a.id = (select hmo_account_id from public.finance_settings))
 where p.refunded_at is not null
union all
select e.account_id, e.spent_on, e.decided_at, 'expense', -e.amount,
       e.number || ' · ' || c.name || ' · ' || e.description || coalesce(' · ' || e.payee, ''), e.id::text
  from public.expenses e join public.expense_categories c on c.id = e.category_id
 where e.status = 'approved'
union all
select t.from_account, t.transferred_on, t.created_at, 'transfer_out', -t.amount,
       'To ' || a.name || coalesce(' · ' || t.note, ''), t.id::text
  from public.account_transfers t join public.finance_accounts a on a.id = t.to_account
union all
select t.to_account, t.transferred_on, t.created_at, 'transfer_in', t.amount,
       'From ' || a.name || coalesce(' · ' || t.note, ''), t.id::text
  from public.account_transfers t join public.finance_accounts a on a.id = t.from_account
union all
select o.account_id, o.received_on, o.created_at, 'other_income', o.amount, 'Income · ' || o.description, o.id::text
  from public.other_income o;

-- Balances now. Movements before an account's opening date are excluded.
create view public.account_balances with (security_invoker = true) as
select a.id, a.name, a.kind, a.receives_method, a.opening_balance, a.opened_on, a.active, a.sort,
       (a.opening_balance + coalesce((select sum(m.amount) from public.account_movements m
                                       where m.account_id = a.id and m.on_date >= a.opened_on), 0))::numeric(14, 2) as balance
  from public.finance_accounts a;

-- ── RLS: finance data is for administrators, accountants and cashiers ──────
do $$
declare t text;
begin
  foreach t in array array['finance_accounts', 'finance_settings', 'expense_categories', 'expenses', 'account_transfers', 'other_income']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "finance staff read %s" on public.%I for select to authenticated using ((select private.has_role(array[''accountant'', ''cashier'']::public.staff_role[])))', t, t);
  end loop;
end;
$$;
create policy "accounts add accounts" on public.finance_accounts for insert to authenticated
  with check ((select private.has_role(array['accountant']::public.staff_role[])));
create policy "accounts edit accounts" on public.finance_accounts for update to authenticated
  using ((select private.has_role(array['accountant']::public.staff_role[])))
  with check ((select private.has_role(array['accountant']::public.staff_role[])));
create policy "accounts add categories" on public.expense_categories for insert to authenticated
  with check ((select private.has_role(array['accountant']::public.staff_role[])));
create policy "accounts edit categories" on public.expense_categories for update to authenticated
  using ((select private.has_role(array['accountant']::public.staff_role[])))
  with check ((select private.has_role(array['accountant']::public.staff_role[])));

-- ── Functions ──────────────────────────────────────────────────────────────
create function public.record_expense(p_spent_on date, p_category_id smallint, p_description text, p_amount numeric,
  p_account_id smallint, p_payee text default null, p_reference text default null)
returns table (expense_id uuid, number text) language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_no text;
begin
  perform private.require_role(array['accountant', 'cashier']::public.staff_role[], 'record expenses');
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount above zero.' using errcode = 'P0001'; end if;
  if coalesce(btrim(p_description), '') = '' then raise exception 'Describe what the money was spent on.' using errcode = 'P0001'; end if;
  if p_spent_on > current_date + 1 then raise exception 'The date can''t be in the future.' using errcode = 'P0001'; end if;
  insert into public.expenses (spent_on, category_id, description, amount, account_id, payee, reference)
  values (p_spent_on, p_category_id, btrim(p_description), round(p_amount, 2), p_account_id, nullif(btrim(p_payee), ''), nullif(btrim(p_reference), ''))
  returning id, expenses.number into v_id, v_no;
  return query select v_id, v_no;
end;
$$;

create function public.attach_expense_receipt(p_expense_id uuid, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(array['accountant', 'cashier']::public.staff_role[], 'attach receipts');
  if p_path not like p_expense_id::text || '/%' then raise exception 'Invalid receipt file.' using errcode = 'P0001'; end if;
  update public.expenses set receipt_path = p_path where id = p_expense_id and status = 'pending';
  if not found then raise exception 'Receipts can only be added while the expense is waiting for approval.' using errcode = 'P0001'; end if;
end;
$$;

-- Accountants approve; nobody approves their own expense unless they are an administrator.
create function public.decide_expense(p_expense_id uuid, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.expenses;
begin
  perform private.require_role(array['accountant']::public.staff_role[], 'approve expenses');
  select * into e from public.expenses where id = p_expense_id for update;
  if e.id is null or e.status <> 'pending' then raise exception 'That expense has already been decided.' using errcode = 'P0001'; end if;
  if e.created_by = auth.uid() and not private.is_admin() then
    raise exception 'Someone else must approve an expense you recorded.' using errcode = 'P0001';
  end if;
  if not p_approve and coalesce(btrim(p_reason), '') = '' then raise exception 'Give a reason for rejecting.' using errcode = 'P0001'; end if;
  update public.expenses
     set status = case when p_approve then 'approved' else 'rejected' end,
         reject_reason = case when p_approve then null else btrim(p_reason) end,
         decided_by = auth.uid(), decided_at = now()
   where id = e.id;
end;
$$;

create function public.record_transfer(p_from smallint, p_to smallint, p_amount numeric, p_on date, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_role(array['accountant']::public.staff_role[], 'move money between accounts');
  if p_from = p_to then raise exception 'Choose two different accounts.' using errcode = 'P0001'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount above zero.' using errcode = 'P0001'; end if;
  insert into public.account_transfers (from_account, to_account, amount, transferred_on, note)
  values (p_from, p_to, round(p_amount, 2), coalesce(p_on, current_date), nullif(btrim(p_note), '')) returning id into v_id;
  return v_id;
end;
$$;

create function public.record_other_income(p_account_id smallint, p_amount numeric, p_on date, p_description text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_role(array['accountant']::public.staff_role[], 'record income');
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount above zero.' using errcode = 'P0001'; end if;
  if coalesce(btrim(p_description), '') = '' then raise exception 'Describe where the money came from.' using errcode = 'P0001'; end if;
  insert into public.other_income (account_id, amount, received_on, description)
  values (p_account_id, round(p_amount, 2), coalesce(p_on, current_date), btrim(p_description)) returning id into v_id;
  return v_id;
end;
$$;

-- Cash-basis profit and loss for a period.
create function public.finance_summary(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  t0 timestamptz := (p_from::timestamp at time zone 'Africa/Lagos');
  t1 timestamptz := ((p_to + 1)::timestamp at time zone 'Africa/Lagos');
  out jsonb;
begin
  perform private.require_role(array['accountant']::public.staff_role[], 'view finances');
  if p_to < p_from or p_to - p_from > 800 then raise exception 'Choose a period of up to two years.' using errcode = 'P0001'; end if;
  with pay as (
    select (p.received_at at time zone 'Africa/Lagos')::date d, p.amount, i.source
      from public.payments p join public.invoices i on i.id = p.invoice_id
     where p.received_at >= t0 and p.received_at < t1
    union all
    select (p.refunded_at at time zone 'Africa/Lagos')::date, -p.amount, i.source
      from public.payments p join public.invoices i on i.id = p.invoice_id
     where p.refunded_at >= t0 and p.refunded_at < t1
  ), inc as (
    select received_on d, amount, description from public.other_income where received_on between p_from and p_to
  ), exp as (
    select e.spent_on d, e.amount, c.name category from public.expenses e join public.expense_categories c on c.id = e.category_id
     where e.status = 'approved' and e.spent_on between p_from and p_to
  ), months as (
    select to_char(m, 'YYYY-MM') ym from generate_series(date_trunc('month', p_from), date_trunc('month', p_to), interval '1 month') m
  )
  select jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to),
    'patient_income', coalesce((select sum(amount) from pay), 0),
    'other_income', coalesce((select sum(amount) from inc), 0),
    'expenses', coalesce((select sum(amount) from exp), 0),
    'income_by_source', coalesce((select jsonb_object_agg(source, s) from (select source, sum(amount) s from pay group by source) x), '{}'),
    'other_income_items', coalesce((select jsonb_agg(jsonb_build_object('name', description, 'amount', s) order by s desc) from (
        select description, sum(amount) s from inc group by description order by 2 desc limit 10) x), '[]'),
    'expenses_by_category', coalesce((select jsonb_agg(jsonb_build_object('name', category, 'amount', s) order by s desc) from (
        select category, sum(amount) s from exp group by category) x), '[]'),
    'by_month', coalesce((select jsonb_agg(jsonb_build_object(
        'month', ym,
        'income', coalesce((select sum(amount) from pay where to_char(d, 'YYYY-MM') = ym), 0)
                + coalesce((select sum(amount) from inc where to_char(d, 'YYYY-MM') = ym), 0),
        'expenses', coalesce((select sum(amount) from exp where to_char(d, 'YYYY-MM') = ym), 0)) order by ym) from months), '[]'),
    'pending_expenses', jsonb_build_object(
      'count', (select count(*) from public.expenses where status = 'pending'),
      'amount', coalesce((select sum(amount) from public.expenses where status = 'pending'), 0))
  ) into out;
  return out;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.record_expense(date, smallint, text, numeric, smallint, text, text)',
    'public.attach_expense_receipt(uuid, text)',
    'public.decide_expense(uuid, boolean, text)',
    'public.record_transfer(smallint, smallint, numeric, date, text)',
    'public.record_other_income(smallint, numeric, date, text)',
    'public.finance_summary(date, date)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  foreach f in array array['finance_accounts', 'expense_categories', 'expenses', 'account_transfers', 'other_income']
  loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row()', f || '_audit', f);
  end loop;
end;
$$;

-- ── Receipt photos: private storage bucket ─────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('expense-receipts', 'expense-receipts', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do nothing;

create policy "finance staff upload receipts" on storage.objects for insert to authenticated
  with check (bucket_id = 'expense-receipts' and (select private.has_role(array['accountant', 'cashier']::public.staff_role[])));
create policy "finance staff read receipts" on storage.objects for select to authenticated
  using (bucket_id = 'expense-receipts' and (select private.has_role(array['accountant', 'cashier']::public.staff_role[])));

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

create index finance_settings_hmo_account_idx on public.finance_settings (hmo_account_id);
