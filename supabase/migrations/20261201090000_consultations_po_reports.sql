-- Consultations and prescriptions, suppliers and purchase orders, and the
-- reports summary. Same rules as before: staff read under RLS, writes go
-- through role-checked functions (or narrow RLS policies), everything audited.

-- ── Consultations ──────────────────────────────────────────────────────────
create sequence public.consultation_no_seq start 1;
create table public.consultations (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('CON-' || lpad(nextval('public.consultation_no_seq')::text, 6, '0')),
  patient_id uuid not null references public.patients (id),
  doctor_id uuid references public.staff (id) default auth.uid(),
  status text not null default 'open' check (status in ('open', 'closed')),
  complaint text not null check (length(btrim(complaint)) > 0),
  history text,
  examination text,
  temperature numeric(4, 1) check (temperature between 25 and 45),
  pulse integer check (pulse between 20 and 250),
  bp_systolic integer check (bp_systolic between 40 and 300),
  bp_diastolic integer check (bp_diastolic between 20 and 200),
  resp_rate integer check (resp_rate between 4 and 80),
  spo2 integer check (spo2 between 40 and 100),
  weight_kg numeric(5, 1) check (weight_kg between 0.3 and 400),
  height_cm numeric(5, 1) check (height_cm between 20 and 260),
  diagnosis text,
  diagnosis_code text,
  plan text,
  follow_up_date date,
  invoice_id uuid references public.invoices (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
create index consultations_patient_idx on public.consultations (patient_id, created_at desc);
create index consultations_doctor_idx on public.consultations (doctor_id, created_at desc);
create index consultations_status_idx on public.consultations (status, created_at desc);
create index consultations_invoice_idx on public.consultations (invoice_id);
create trigger consultations_touch before update on public.consultations for each row execute function public.touch_updated_at();

alter table public.lab_orders add column consultation_id uuid references public.consultations (id);
create index lab_orders_consultation_idx on public.lab_orders (consultation_id);

create table public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  consultation_id uuid references public.consultations (id),
  patient_id uuid not null references public.patients (id),
  prescribed_by uuid references public.staff (id) default auth.uid(),
  status text not null default 'pending' check (status in ('pending', 'dispensed', 'cancelled')),
  notes text,
  dispensation_id uuid references public.dispensations (id),
  cancel_reason text,
  created_at timestamptz not null default now()
);
create index prescriptions_status_idx on public.prescriptions (status, created_at desc);
create index prescriptions_patient_idx on public.prescriptions (patient_id, created_at desc);
create index prescriptions_consultation_idx on public.prescriptions (consultation_id);
create index prescriptions_prescribed_by_idx on public.prescriptions (prescribed_by);
create index prescriptions_dispensation_idx on public.prescriptions (dispensation_id);

create table public.prescription_items (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions (id) on delete cascade,
  drug_id integer not null references public.drugs (id),
  quantity integer not null check (quantity > 0),
  instructions text
);
create index prescription_items_rx_idx on public.prescription_items (prescription_id);
create index prescription_items_drug_idx on public.prescription_items (drug_id);

-- ── Suppliers and purchase orders ──────────────────────────────────────────
create table public.suppliers (
  id smallint generated always as identity primary key,
  name text not null unique check (length(btrim(name)) > 0),
  phone text,
  email text,
  address text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create sequence public.po_no_seq start 1;
create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('PO-' || lpad(nextval('public.po_no_seq')::text, 6, '0')),
  supplier_id smallint not null references public.suppliers (id),
  status text not null default 'draft' check (status in ('draft', 'ordered', 'partial', 'received', 'cancelled')),
  notes text,
  expected_on date,
  created_by uuid references public.staff (id) default auth.uid(),
  created_at timestamptz not null default now(),
  ordered_at timestamptz,
  received_at timestamptz
);
create index purchase_orders_status_idx on public.purchase_orders (status, created_at desc);
create index purchase_orders_supplier_idx on public.purchase_orders (supplier_id);
create index purchase_orders_created_by_idx on public.purchase_orders (created_by);

create table public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  po_id uuid not null references public.purchase_orders (id) on delete cascade,
  drug_id integer not null references public.drugs (id),
  quantity_ordered integer not null check (quantity_ordered > 0),
  unit_cost numeric(12, 2) check (unit_cost >= 0),
  quantity_received integer not null default 0 check (quantity_received >= 0)
);
create index purchase_order_items_po_idx on public.purchase_order_items (po_id);
create index purchase_order_items_drug_idx on public.purchase_order_items (drug_id);

-- ── RLS ────────────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['consultations', 'prescriptions', 'prescription_items', 'suppliers', 'purchase_orders', 'purchase_order_items']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "staff read %s" on public.%I for select to authenticated using ((select private.is_active_staff()))', t, t);
  end loop;
end;
$$;

-- Doctors and nurses write the note while it is open.
create policy "clinicians edit open consultations" on public.consultations for update to authenticated
  using (status = 'open' and (select private.has_role(array['doctor', 'nurse']::public.staff_role[])))
  with check (status = 'open' and (select private.has_role(array['doctor', 'nurse']::public.staff_role[])));

create policy "stores add suppliers" on public.suppliers for insert to authenticated
  with check ((select private.has_role(array['pharmacist', 'accountant']::public.staff_role[])));
create policy "stores edit suppliers" on public.suppliers for update to authenticated
  using ((select private.has_role(array['pharmacist', 'accountant']::public.staff_role[])))
  with check ((select private.has_role(array['pharmacist', 'accountant']::public.staff_role[])));

-- ── Consultation functions ─────────────────────────────────────────────────
create function public.start_consultation(p_patient_id uuid, p_complaint text, p_service_id integer default null,
  p_payer public.payer_kind default 'patient', p_hmo_auth_code text default null)
returns table (consultation_id uuid, number text) language plpgsql security definer set search_path = '' as $$
declare v_inv uuid; v_id uuid; v_no text;
begin
  perform private.require_role(array['doctor', 'nurse']::public.staff_role[], 'start consultations');
  if coalesce(btrim(p_complaint), '') = '' then raise exception 'Enter the presenting complaint.' using errcode = 'P0001'; end if;
  if p_service_id is not null then
    v_inv := private.new_invoice(p_patient_id, null, p_payer, p_hmo_auth_code, 'billing');
    perform private.add_items(v_inv, jsonb_build_array(jsonb_build_object('service_id', p_service_id, 'quantity', 1)));
  end if;
  insert into public.consultations (patient_id, complaint, invoice_id)
  values (p_patient_id, btrim(p_complaint), v_inv)
  returning id, consultations.number into v_id, v_no;
  return query select v_id, v_no;
end;
$$;

create function public.close_consultation(p_consultation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.consultations;
begin
  perform private.require_role(array['doctor']::public.staff_role[], 'close consultations');
  select * into c from public.consultations where id = p_consultation_id for update;
  if c.id is null or c.status <> 'open' then raise exception 'This consultation is already closed.' using errcode = 'P0001'; end if;
  if coalesce(btrim(c.diagnosis), '') = '' then raise exception 'Enter a diagnosis before closing.' using errcode = 'P0001'; end if;
  update public.consultations set status = 'closed', closed_at = now() where id = c.id;
end;
$$;

create function public.reopen_consultation(p_consultation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(array['doctor']::public.staff_role[], 'reopen consultations');
  update public.consultations set status = 'open', closed_at = null
   where id = p_consultation_id and status = 'closed' and closed_at > now() - interval '24 hours';
  if not found then raise exception 'Only consultations closed in the last 24 hours can be reopened.' using errcode = 'P0001'; end if;
end;
$$;

-- items: [{ "drug_id": 2, "quantity": 21, "instructions": "1 capsule 3 times daily for 7 days" }]
create function public.create_prescription(p_consultation_id uuid, p_items jsonb, p_notes text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare c public.consultations; v_id uuid; it jsonb; d public.drugs;
begin
  perform private.require_role(array['doctor']::public.staff_role[], 'prescribe');
  select * into c from public.consultations where id = p_consultation_id;
  if c.id is null then raise exception 'Consultation not found.' using errcode = 'P0002'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one drug.' using errcode = 'P0001';
  end if;
  insert into public.prescriptions (consultation_id, patient_id, notes)
  values (c.id, c.patient_id, nullif(btrim(p_notes), '')) returning id into v_id;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into d from public.drugs where id = (it ->> 'drug_id')::integer and active;
    if d.id is null then raise exception 'One of the drugs is not in the catalogue.' using errcode = 'P0001'; end if;
    if (it ->> 'quantity')::integer is null or (it ->> 'quantity')::integer <= 0 then
      raise exception 'Enter a quantity for %.', d.name using errcode = 'P0001';
    end if;
    insert into public.prescription_items (prescription_id, drug_id, quantity, instructions)
    values (v_id, d.id, (it ->> 'quantity')::integer, nullif(btrim(it ->> 'instructions'), ''));
  end loop;
  return v_id;
end;
$$;

create function public.cancel_prescription(p_prescription_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(array['doctor', 'pharmacist']::public.staff_role[], 'cancel prescriptions');
  if coalesce(btrim(p_reason), '') = '' then raise exception 'Give a reason.' using errcode = 'P0001'; end if;
  update public.prescriptions set status = 'cancelled', cancel_reason = btrim(p_reason)
   where id = p_prescription_id and status = 'pending';
  if not found then raise exception 'Only pending prescriptions can be cancelled.' using errcode = 'P0001'; end if;
end;
$$;

-- The pharmacist may change quantities (e.g. stock short) before dispensing.
create function public.dispense_prescription(p_prescription_id uuid, p_items jsonb,
  p_payer public.payer_kind default 'patient', p_hmo_auth_code text default null)
returns table (dispensation_id uuid, invoice_id uuid, number text) language plpgsql security definer set search_path = '' as $$
declare rx public.prescriptions; doctor text; r record;
begin
  select * into rx from public.prescriptions where id = p_prescription_id for update;
  if rx.id is null or rx.status <> 'pending' then
    raise exception 'This prescription has already been dispensed or cancelled.' using errcode = 'P0001';
  end if;
  select s.full_name into doctor from public.staff s where s.id = rx.prescribed_by;
  select * into r from public.dispense(rx.patient_id, null, doctor, p_items, p_payer, p_hmo_auth_code);
  update public.prescriptions set status = 'dispensed', dispensation_id = r.dispensation_id where id = rx.id;
  return query select r.dispensation_id, r.invoice_id, r.number;
end;
$$;

create function public.order_labs_for_consultation(p_consultation_id uuid, p_test_ids integer[], p_notes text default null,
  p_payer public.payer_kind default 'patient', p_hmo_auth_code text default null)
returns table (order_id uuid, number text) language plpgsql security definer set search_path = '' as $$
declare c public.consultations; doctor text; r record;
begin
  select * into c from public.consultations where id = p_consultation_id;
  if c.id is null then raise exception 'Consultation not found.' using errcode = 'P0002'; end if;
  select full_name into doctor from public.staff where id = auth.uid();
  select * into r from public.create_lab_order(c.patient_id, p_test_ids, doctor,
    coalesce(nullif(btrim(p_notes), ''), c.complaint), p_payer, p_hmo_auth_code);
  update public.lab_orders set consultation_id = c.id where id = r.order_id;
  return query select r.order_id, r.number;
end;
$$;

-- ── Purchase order functions ───────────────────────────────────────────────
-- items: [{ "drug_id": 3, "quantity": 100, "unit_cost": 1800 }]
create function public.create_purchase_order(p_supplier_id smallint, p_items jsonb, p_notes text default null,
  p_expected_on date default null)
returns table (po_id uuid, number text) language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_no text; it jsonb;
begin
  perform private.require_role(array['pharmacist', 'accountant']::public.staff_role[], 'raise purchase orders');
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one drug.' using errcode = 'P0001';
  end if;
  insert into public.purchase_orders (supplier_id, notes, expected_on)
  values (p_supplier_id, nullif(btrim(p_notes), ''), p_expected_on)
  returning id, purchase_orders.number into v_id, v_no;
  for it in select * from jsonb_array_elements(p_items) loop
    if (it ->> 'quantity')::integer is null or (it ->> 'quantity')::integer <= 0 then
      raise exception 'Every line needs a quantity above zero.' using errcode = 'P0001';
    end if;
    insert into public.purchase_order_items (po_id, drug_id, quantity_ordered, unit_cost)
    values (v_id, (it ->> 'drug_id')::integer, (it ->> 'quantity')::integer, nullif(it ->> 'unit_cost', '')::numeric);
  end loop;
  return query select v_id, v_no;
end;
$$;

create function public.set_purchase_order_status(p_po_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare po public.purchase_orders;
begin
  perform private.require_role(array['pharmacist', 'accountant']::public.staff_role[], 'manage purchase orders');
  select * into po from public.purchase_orders where id = p_po_id for update;
  if po.id is null then raise exception 'Order not found.' using errcode = 'P0002'; end if;
  if p_status = 'ordered' and po.status = 'draft' then
    update public.purchase_orders set status = 'ordered', ordered_at = now() where id = po.id;
  elsif p_status = 'cancelled' and po.status in ('draft', 'ordered') then
    update public.purchase_orders set status = 'cancelled' where id = po.id;
  elsif p_status = 'received' and po.status = 'partial' then
    -- Close an order the supplier will never complete.
    update public.purchase_orders set status = 'received', received_at = now() where id = po.id;
  else
    raise exception 'That change isn''t possible for a % order.', po.status using errcode = 'P0001';
  end if;
end;
$$;

-- Receives one line into stock as a batch, through the same rules as receive_stock().
create function public.receive_purchase_order_line(p_item_id uuid, p_batch_no text, p_expiry date, p_quantity integer,
  p_unit_cost numeric default null)
returns void language plpgsql security definer set search_path = '' as $$
declare li public.purchase_order_items; po public.purchase_orders; sup text; outstanding integer;
begin
  select * into li from public.purchase_order_items where id = p_item_id for update;
  if li.id is null then raise exception 'Order line not found.' using errcode = 'P0002'; end if;
  select * into po from public.purchase_orders where id = li.po_id for update;
  if po.status not in ('ordered', 'partial') then
    raise exception 'Mark the order as sent to the supplier before receiving it.' using errcode = 'P0001';
  end if;
  if p_quantity > li.quantity_ordered - li.quantity_received then
    raise exception 'Only % more were ordered on this line.', li.quantity_ordered - li.quantity_received using errcode = 'P0001';
  end if;
  select name into sup from public.suppliers where id = po.supplier_id;
  perform public.receive_stock(li.drug_id, p_batch_no, p_expiry, p_quantity, coalesce(p_unit_cost, li.unit_cost), sup || ' · ' || po.number);
  update public.purchase_order_items set quantity_received = quantity_received + p_quantity where id = li.id;
  select coalesce(sum(quantity_ordered - quantity_received), 0) into outstanding from public.purchase_order_items where po_id = po.id;
  update public.purchase_orders
     set status = case when outstanding = 0 then 'received' else 'partial' end,
         received_at = case when outstanding = 0 then now() else received_at end
   where id = po.id;
end;
$$;

-- ── Reports ────────────────────────────────────────────────────────────────
create function public.report_summary(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  t0 timestamptz := (p_from::timestamp at time zone 'Africa/Lagos');
  t1 timestamptz := ((p_to + 1)::timestamp at time zone 'Africa/Lagos');
  days integer := (p_to - p_from) + 1;
  beds integer;
  out jsonb;
begin
  perform private.require_role(array['accountant']::public.staff_role[], 'view reports');
  if p_to < p_from or days > 400 then raise exception 'Choose a period of up to 400 days.' using errcode = 'P0001'; end if;
  select count(*) into beds from public.beds b join public.wards w on w.id = b.ward_id where b.active and w.active;

  with pay as (
    select p.*, i.source, i.payer from public.payments p join public.invoices i on i.id = p.invoice_id
     where p.received_at >= t0 and p.received_at < t1 and p.refunded_at is null
  ), inv as (
    select * from public.invoice_overview where created_at >= t0 and created_at < t1 and status <> 'void'
  ), items as (
    select ii.* from public.invoice_items ii join public.invoices i on i.id = ii.invoice_id
     where i.created_at >= t0 and i.created_at < t1 and i.voided_at is null
  ), stays as (
    select bs.*, extract(epoch from (least(coalesce(bs.ended_at, now()), t1) - greatest(bs.started_at, t0))) / 86400.0 as d
      from public.bed_stays bs where bs.started_at < t1 and coalesce(bs.ended_at, now()) > t0
  )
  select jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to, 'days', days),
    'revenue', jsonb_build_object(
      'total', coalesce((select sum(amount) from pay), 0),
      'count', (select count(*) from pay),
      'by_method', coalesce((select jsonb_object_agg(method, s) from (select method, sum(amount) s from pay group by method) x), '{}'),
      'by_source', coalesce((select jsonb_object_agg(source, s) from (select source, sum(amount) s from pay group by source) x), '{}'),
      'by_day', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'amount', s) order by d) from (
          select (received_at at time zone 'Africa/Lagos')::date d, sum(amount) s from pay group by 1) x), '[]')
    ),
    'billed', jsonb_build_object(
      'total', coalesce((select sum(total) from inv), 0),
      'patient', coalesce((select sum(total) from inv where payer = 'patient'), 0),
      'by_hmo', coalesce((select jsonb_agg(jsonb_build_object('hmo', hmo_name, 'amount', s, 'bills', n) order by s desc) from (
          select hmo_name, sum(total) s, count(*) n from inv where payer = 'hmo' group by hmo_name) x), '[]'),
      'outstanding_now', coalesce((select sum(balance) from public.invoice_overview where status in ('unpaid', 'part_paid') and payer = 'patient'), 0)
    ),
    'top_items', coalesce((select jsonb_agg(jsonb_build_object('name', description, 'quantity', q, 'amount', s) order by s desc) from (
        select description, sum(quantity) q, sum(amount) s from items group by description order by sum(amount) desc limit 15) x), '[]'),
    'patients', jsonb_build_object(
      'registered', (select count(*) from public.patients where created_at >= t0 and created_at < t1),
      'seen', (select count(distinct patient_id) from inv where patient_id is not null),
      'total', (select count(*) from public.patients)
    ),
    'consultations', jsonb_build_object(
      'count', (select count(*) from public.consultations where created_at >= t0 and created_at < t1),
      'top_diagnoses', coalesce((select jsonb_agg(jsonb_build_object('diagnosis', dx, 'count', n) order by n desc) from (
          select initcap(lower(btrim(diagnosis))) dx, count(*) n from public.consultations
           where created_at >= t0 and created_at < t1 and coalesce(btrim(diagnosis), '') <> ''
           group by 1 order by 2 desc limit 10) x), '[]')
    ),
    'lab', jsonb_build_object(
      'orders', (select count(*) from public.lab_orders where created_at >= t0 and created_at < t1 and status <> 'cancelled'),
      'tests', (select count(*) from public.lab_results r join public.lab_orders o on o.id = r.order_id
                 where o.created_at >= t0 and o.created_at < t1 and o.status <> 'cancelled'),
      'critical', (select count(*) from public.lab_results r join public.lab_orders o on o.id = r.order_id
                    where o.created_at >= t0 and o.created_at < t1 and r.flag = 'critical'),
      'top_tests', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'count', n) order by n desc) from (
          select t.name, count(*) n from public.lab_results r join public.lab_orders o on o.id = r.order_id
            join public.lab_tests t on t.id = r.test_id
           where o.created_at >= t0 and o.created_at < t1 and o.status <> 'cancelled'
           group by t.name order by 2 desc limit 10) x), '[]')
    ),
    'pharmacy', jsonb_build_object(
      'dispensings', (select count(*) from public.dispensations where dispensed_at >= t0 and dispensed_at < t1),
      'top_drugs', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'quantity', q, 'unit', unit, 'amount', s) order by q desc) from (
          select concat_ws(' ', d.name, d.strength) name, d.unit, sum(di.quantity) q, sum(di.quantity * di.unit_price) s
            from public.dispensation_items di join public.dispensations ds on ds.id = di.dispensation_id
            join public.drugs d on d.id = di.drug_id
           where ds.dispensed_at >= t0 and ds.dispensed_at < t1
           group by 1, 2 order by 3 desc limit 10) x), '[]'),
      'stock_value_cost', coalesce((select sum(quantity_on_hand * coalesce(cost_price, 0)) from public.drug_batches where expiry_date > current_date), 0),
      'stock_value_selling', coalesce((select sum(b.quantity_on_hand * d.selling_price) from public.drug_batches b join public.drugs d on d.id = b.drug_id where b.expiry_date > current_date), 0),
      'expired_value', coalesce((select sum(b.quantity_on_hand * coalesce(b.cost_price, d.selling_price)) from public.drug_batches b join public.drugs d on d.id = b.drug_id where b.expiry_date <= current_date and b.quantity_on_hand > 0), 0)
    ),
    'wards', jsonb_build_object(
      'admissions', (select count(*) from public.admissions where admitted_at >= t0 and admitted_at < t1),
      'discharges', (select count(*) from public.admissions where discharged_at >= t0 and discharged_at < t1),
      'average_stay_days', (select round(avg(extract(epoch from (discharged_at - admitted_at)) / 86400.0)::numeric, 1)
                             from public.admissions where discharged_at >= t0 and discharged_at < t1),
      'bed_days_used', round(coalesce((select sum(d) from stays), 0)::numeric, 1),
      'bed_days_available', beds * days,
      'outcomes', coalesce((select jsonb_object_agg(discharge_outcome, n) from (
          select discharge_outcome, count(*) n from public.admissions
           where discharged_at >= t0 and discharged_at < t1 group by 1) x), '{}')
    )
  ) into out;
  return out;
end;
$$;

-- ── Grants and audit ───────────────────────────────────────────────────────
do $$
declare f text;
begin
  foreach f in array array[
    'public.start_consultation(uuid, text, integer, public.payer_kind, text)',
    'public.close_consultation(uuid)',
    'public.reopen_consultation(uuid)',
    'public.create_prescription(uuid, jsonb, text)',
    'public.cancel_prescription(uuid, text)',
    'public.dispense_prescription(uuid, jsonb, public.payer_kind, text)',
    'public.order_labs_for_consultation(uuid, integer[], text, public.payer_kind, text)',
    'public.create_purchase_order(smallint, jsonb, text, date)',
    'public.set_purchase_order_status(uuid, text)',
    'public.receive_purchase_order_line(uuid, text, date, integer, numeric)',
    'public.report_summary(date, date)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  foreach f in array array['consultations', 'prescriptions', 'prescription_items', 'suppliers', 'purchase_orders', 'purchase_order_items']
  loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row()', f || '_audit', f);
  end loop;
end;
$$;

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
