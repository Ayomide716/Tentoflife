-- Billing, Pharmacy, Laboratory, Wards and hospital details.
-- Reads: any active staff (row-level security). Writes: only through the
-- security-definer functions below, each of which checks the caller's role,
-- so money and stock can only move in ways the hospital's rules allow.

create function private.has_role(roles public.staff_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff
     where id = (select auth.uid()) and active and (role = any (roles) or role = 'admin')
  );
$$;
revoke execute on function private.has_role(public.staff_role[]) from public, anon;
grant execute on function private.has_role(public.staff_role[]) to authenticated;

create function private.require_role(roles public.staff_role[], what text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role(roles) then
    raise exception 'Your role can''t %.', what using errcode = '42501';
  end if;
end;
$$;
revoke execute on function private.require_role(public.staff_role[], text) from public, anon;
grant execute on function private.require_role(public.staff_role[], text) to authenticated;

-- ── Hospital details (receipts, reports) ───────────────────────────────────
create table public.hospital_settings (
  id boolean primary key default true check (id),
  name text not null default 'Tent of Life',
  address text,
  phone text,
  email text,
  receipt_footer text default 'Thank you. Please keep this receipt.',
  updated_at timestamptz not null default now()
);
insert into public.hospital_settings default values;
alter table public.hospital_settings enable row level security;
create policy "staff read hospital settings" on public.hospital_settings
  for select to authenticated using ((select private.is_active_staff()));
create policy "admin updates hospital settings" on public.hospital_settings
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- ── Billing ────────────────────────────────────────────────────────────────
create type public.service_category as enum
  ('registration', 'consultation', 'procedure', 'imaging', 'nursing', 'laboratory', 'pharmacy', 'ward', 'other');

create table public.services (
  id integer generated always as identity primary key,
  name text not null unique check (length(btrim(name)) > 0),
  category public.service_category not null,
  price numeric(12, 2) not null check (price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
insert into public.services (name, category, price) values
  ('Registration and hospital card', 'registration', 2000),
  ('Consultation: general', 'consultation', 5000),
  ('Consultation: specialist', 'consultation', 10000),
  ('Consultation: follow-up', 'consultation', 3000),
  ('Antenatal booking', 'consultation', 15000),
  ('Injection administration', 'nursing', 1000),
  ('Wound dressing', 'nursing', 2500),
  ('IV line insertion', 'nursing', 3000),
  ('Nursing care (per day)', 'nursing', 3000),
  ('ECG', 'imaging', 8000),
  ('Ultrasound: abdominal', 'imaging', 12000),
  ('Ultrasound: obstetric', 'imaging', 10000),
  ('Minor procedure', 'procedure', 20000),
  ('Normal delivery', 'procedure', 80000),
  ('Medical report', 'other', 5000);

create table public.hmo_tariffs (
  hmo_id smallint not null references public.hmos (id),
  service_id integer not null references public.services (id),
  price numeric(12, 2) not null check (price >= 0),
  primary key (hmo_id, service_id)
);
create index hmo_tariffs_service_idx on public.hmo_tariffs (service_id);

create type public.payer_kind as enum ('patient', 'hmo');
create type public.claim_status as enum ('unclaimed', 'claimed', 'paid');
create sequence public.invoice_no_seq start 1;

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('INV-' || lpad(nextval('public.invoice_no_seq')::text, 6, '0')),
  patient_id uuid references public.patients (id),
  customer_name text,
  payer public.payer_kind not null default 'patient',
  hmo_id smallint references public.hmos (id),
  hmo_auth_code text,
  claim_status public.claim_status,
  source text not null default 'billing' check (source in ('billing', 'pharmacy', 'laboratory', 'ward')),
  voided_at timestamptz,
  void_reason text,
  created_by uuid references public.staff (id) default auth.uid(),
  created_at timestamptz not null default now(),
  constraint invoice_has_customer check (patient_id is not null or length(btrim(customer_name)) > 0),
  constraint hmo_invoice_has_hmo check (payer = 'patient' or hmo_id is not null)
);
create index invoices_patient_idx on public.invoices (patient_id, created_at desc);
create index invoices_created_idx on public.invoices (created_at desc);
create index invoices_hmo_idx on public.invoices (hmo_id, created_at desc);
create index invoices_created_by_idx on public.invoices (created_by);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  service_id integer references public.services (id),
  description text not null check (length(btrim(description)) > 0),
  quantity numeric(10, 2) not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  amount numeric(12, 2) generated always as (round(quantity * unit_price, 2)) stored,
  created_by uuid references public.staff (id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index invoice_items_invoice_idx on public.invoice_items (invoice_id);
create index invoice_items_service_idx on public.invoice_items (service_id);
create index invoice_items_created_by_idx on public.invoice_items (created_by);

create type public.payment_method as enum ('cash', 'transfer', 'pos', 'paystack', 'hmo');
create sequence public.receipt_no_seq start 1;

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  receipt_no text not null unique default ('RCT-' || lpad(nextval('public.receipt_no_seq')::text, 6, '0')),
  invoice_id uuid not null references public.invoices (id),
  amount numeric(12, 2) not null check (amount > 0),
  method public.payment_method not null,
  reference text,
  received_by uuid references public.staff (id) default auth.uid(),
  received_at timestamptz not null default now(),
  refunded_at timestamptz,
  refunded_by uuid references public.staff (id),
  refund_reason text
);
create index payments_invoice_idx on public.payments (invoice_id);
create index payments_received_idx on public.payments (received_at desc);
create index payments_received_by_idx on public.payments (received_by);
create index payments_refunded_by_idx on public.payments (refunded_by);

-- One row per invoice with its totals and status. security_invoker keeps RLS in force.
create view public.invoice_overview with (security_invoker = true) as
select
  i.id, i.number, i.patient_id, i.customer_name, i.payer, i.hmo_id, i.hmo_auth_code, i.claim_status,
  i.source, i.voided_at, i.void_reason, i.created_by, i.created_at,
  p.mrn as patient_mrn,
  coalesce(p.full_name, i.customer_name) as customer,
  h.name as hmo_name,
  coalesce(t.total, 0)::numeric(12, 2) as total,
  coalesce(pd.paid, 0)::numeric(12, 2) as paid,
  (coalesce(t.total, 0) - coalesce(pd.paid, 0))::numeric(12, 2) as balance,
  case
    when i.voided_at is not null then 'void'
    when coalesce(t.total, 0) = 0 then 'empty'
    when coalesce(pd.paid, 0) >= coalesce(t.total, 0) then 'paid'
    when coalesce(pd.paid, 0) > 0 then 'part_paid'
    else 'unpaid'
  end as status
from public.invoices i
left join public.patients p on p.id = i.patient_id
left join public.hmos h on h.id = i.hmo_id
left join lateral (select sum(amount) as total from public.invoice_items where invoice_id = i.id) t on true
left join lateral (
  select sum(amount) as paid from public.payments where invoice_id = i.id and refunded_at is null
) pd on true;

-- ── Pharmacy ───────────────────────────────────────────────────────────────
create table public.drugs (
  id integer generated always as identity primary key,
  name text not null check (length(btrim(name)) > 0),
  strength text,
  form text not null default 'tablet'
    check (form in ('tablet', 'capsule', 'syrup', 'suspension', 'injection', 'infusion', 'cream', 'drops', 'inhaler', 'suppository', 'other')),
  unit text not null default 'tab',
  selling_price numeric(12, 2) not null check (selling_price >= 0),
  reorder_level integer not null default 0 check (reorder_level >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (name, strength, form)
);
insert into public.drugs (name, strength, form, unit, selling_price, reorder_level) values
  ('Paracetamol', '500 mg', 'tablet', 'tab', 20, 500),
  ('Amoxicillin', '500 mg', 'capsule', 'cap', 60, 300),
  ('Artemether/Lumefantrine', '80/480 mg', 'tablet', 'pack', 2500, 30),
  ('Ciprofloxacin', '500 mg', 'tablet', 'tab', 80, 200),
  ('Metronidazole', '400 mg', 'tablet', 'tab', 30, 300),
  ('Ibuprofen', '400 mg', 'tablet', 'tab', 30, 300),
  ('Amlodipine', '10 mg', 'tablet', 'tab', 50, 200),
  ('Metformin', '500 mg', 'tablet', 'tab', 40, 300),
  ('Ferrous sulphate', '200 mg', 'tablet', 'tab', 15, 300),
  ('Folic acid', '5 mg', 'tablet', 'tab', 10, 300),
  ('Oral rehydration salts', '20.5 g', 'other', 'sachet', 200, 100),
  ('Ceftriaxone', '1 g', 'injection', 'vial', 1500, 40),
  ('Normal saline', '0.9% 500 ml', 'infusion', 'bag', 1200, 40),
  ('Dextrose', '5% 500 ml', 'infusion', 'bag', 1200, 40),
  ('Artesunate', '60 mg', 'injection', 'vial', 2500, 30),
  ('Oxytocin', '10 IU', 'injection', 'amp', 800, 30),
  ('Cough syrup (adult)', '100 ml', 'syrup', 'bottle', 1500, 30),
  ('Paracetamol suspension', '120 mg/5 ml', 'suspension', 'bottle', 800, 40);

create table public.drug_batches (
  id uuid primary key default gen_random_uuid(),
  drug_id integer not null references public.drugs (id),
  batch_no text not null,
  expiry_date date not null,
  quantity_received integer not null check (quantity_received > 0),
  quantity_on_hand integer not null check (quantity_on_hand >= 0),
  cost_price numeric(12, 2) check (cost_price >= 0),
  supplier text,
  received_by uuid references public.staff (id) default auth.uid(),
  received_at timestamptz not null default now(),
  unique (drug_id, batch_no)
);
create index drug_batches_drug_idx on public.drug_batches (drug_id, expiry_date);
create index drug_batches_received_by_idx on public.drug_batches (received_by);

create table public.stock_movements (
  id bigint generated always as identity primary key,
  drug_id integer not null references public.drugs (id),
  batch_id uuid references public.drug_batches (id),
  change integer not null check (change <> 0),
  reason text not null check (reason in ('receive', 'dispense', 'adjust', 'expire', 'return')),
  note text,
  ref_id uuid,
  moved_by uuid references public.staff (id) default auth.uid(),
  moved_at timestamptz not null default now()
);
create index stock_movements_drug_idx on public.stock_movements (drug_id, moved_at desc);
create index stock_movements_batch_idx on public.stock_movements (batch_id);
create index stock_movements_moved_by_idx on public.stock_movements (moved_by);

create sequence public.dispense_no_seq start 1;
create table public.dispensations (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('DSP-' || lpad(nextval('public.dispense_no_seq')::text, 6, '0')),
  patient_id uuid references public.patients (id),
  customer_name text,
  prescriber text,
  invoice_id uuid not null references public.invoices (id),
  dispensed_by uuid references public.staff (id) default auth.uid(),
  dispensed_at timestamptz not null default now(),
  constraint dispensation_has_customer check (patient_id is not null or length(btrim(customer_name)) > 0)
);
create index dispensations_patient_idx on public.dispensations (patient_id, dispensed_at desc);
create index dispensations_invoice_idx on public.dispensations (invoice_id);
create index dispensations_by_idx on public.dispensations (dispensed_by);
create index dispensations_at_idx on public.dispensations (dispensed_at desc);

create table public.dispensation_items (
  id uuid primary key default gen_random_uuid(),
  dispensation_id uuid not null references public.dispensations (id) on delete cascade,
  drug_id integer not null references public.drugs (id),
  batch_id uuid not null references public.drug_batches (id),
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null,
  instructions text
);
create index dispensation_items_disp_idx on public.dispensation_items (dispensation_id);
create index dispensation_items_drug_idx on public.dispensation_items (drug_id);
create index dispensation_items_batch_idx on public.dispensation_items (batch_id);

create view public.drug_stock with (security_invoker = true) as
select
  d.id, d.name, d.strength, d.form, d.unit, d.selling_price, d.reorder_level, d.active,
  coalesce(sum(b.quantity_on_hand) filter (where b.expiry_date > current_date), 0)::integer as on_hand,
  coalesce(sum(b.quantity_on_hand) filter (where b.expiry_date <= current_date), 0)::integer as expired_on_hand,
  min(b.expiry_date) filter (where b.quantity_on_hand > 0 and b.expiry_date > current_date) as next_expiry
from public.drugs d
left join public.drug_batches b on b.drug_id = d.id
group by d.id;

-- ── Laboratory ─────────────────────────────────────────────────────────────
create table public.lab_tests (
  id integer generated always as identity primary key,
  code text not null unique,
  name text not null,
  sample_type text not null default 'Blood',
  result_type text not null default 'numeric' check (result_type in ('numeric', 'choice', 'text')),
  unit text,
  ref_low numeric,
  ref_high numeric,
  ref_text text,
  critical_low numeric,
  critical_high numeric,
  choices text[],
  abnormal_choices text[],
  price numeric(12, 2) not null check (price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
insert into public.lab_tests
  (code, name, sample_type, result_type, unit, ref_low, ref_high, critical_low, critical_high, choices, abnormal_choices, ref_text, price) values
  ('HB', 'Haemoglobin', 'Blood (EDTA)', 'numeric', 'g/dL', 12, 16, 7, 20, null, null, null, 1500),
  ('PCV', 'Packed cell volume', 'Blood (EDTA)', 'numeric', '%', 36, 48, 20, 60, null, null, null, 1000),
  ('WBC', 'White cell count', 'Blood (EDTA)', 'numeric', '×10⁹/L', 4, 11, 2, 30, null, null, null, 1500),
  ('PLT', 'Platelet count', 'Blood (EDTA)', 'numeric', '×10⁹/L', 150, 400, 50, 1000, null, null, null, 1500),
  ('ESR', 'Erythrocyte sedimentation rate', 'Blood (EDTA)', 'numeric', 'mm/hr', 0, 20, null, null, null, null, null, 1000),
  ('FBS', 'Fasting blood sugar', 'Blood (fluoride)', 'numeric', 'mmol/L', 3.9, 5.5, 2.5, 25, null, null, null, 1500),
  ('RBS', 'Random blood sugar', 'Blood (fluoride)', 'numeric', 'mmol/L', 3.9, 7.8, 2.5, 25, null, null, null, 1500),
  ('NA', 'Sodium', 'Blood (serum)', 'numeric', 'mmol/L', 135, 145, 120, 160, null, null, null, 2000),
  ('K', 'Potassium', 'Blood (serum)', 'numeric', 'mmol/L', 3.5, 5.1, 2.8, 6, null, null, null, 2000),
  ('UREA', 'Urea', 'Blood (serum)', 'numeric', 'mmol/L', 2.5, 7.1, null, 30, null, null, null, 2000),
  ('CREA', 'Creatinine', 'Blood (serum)', 'numeric', 'µmol/L', 53, 115, null, 500, null, null, null, 2000),
  ('MP', 'Malaria parasite (film)', 'Blood (EDTA)', 'choice', null, null, null, null, null,
    array['Not seen', '+', '++', '+++'], array['+', '++', '+++'], 'Not seen', 1000),
  ('MRDT', 'Malaria rapid test', 'Blood', 'choice', null, null, null, null, null,
    array['Negative', 'Positive'], array['Positive'], 'Negative', 1500),
  ('HIV', 'HIV screening', 'Blood', 'choice', null, null, null, null, null,
    array['Non-reactive', 'Reactive'], array['Reactive'], 'Non-reactive', 2000),
  ('HBSAG', 'Hepatitis B surface antigen', 'Blood', 'choice', null, null, null, null, null,
    array['Negative', 'Positive'], array['Positive'], 'Negative', 2000),
  ('HCV', 'Hepatitis C antibody', 'Blood', 'choice', null, null, null, null, null,
    array['Negative', 'Positive'], array['Positive'], 'Negative', 2500),
  ('PT', 'Pregnancy test', 'Urine', 'choice', null, null, null, null, null,
    array['Negative', 'Positive'], null, null, 1000),
  ('GENO', 'Haemoglobin genotype', 'Blood (EDTA)', 'choice', null, null, null, null, null,
    array['AA', 'AS', 'AC', 'SS', 'SC'], array['SS', 'SC'], null, 3000),
  ('BG', 'Blood group', 'Blood (EDTA)', 'choice', null, null, null, null, null,
    array['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'], null, null, 1500),
  ('WIDAL', 'Widal test', 'Blood (serum)', 'text', null, null, null, null, null, null, null, 'Titres below 1:80', 2000),
  ('URINE', 'Urinalysis', 'Urine', 'text', null, null, null, null, null, null, null, 'No abnormality detected', 1000);

create sequence public.lab_order_no_seq start 1;
create table public.lab_orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('LAB-' || lpad(nextval('public.lab_order_no_seq')::text, 6, '0')),
  patient_id uuid not null references public.patients (id),
  requested_by text,
  clinical_notes text,
  status text not null default 'ordered' check (status in ('ordered', 'collected', 'resulted', 'released', 'cancelled')),
  invoice_id uuid references public.invoices (id),
  collected_at timestamptz,
  collected_by uuid references public.staff (id),
  resulted_at timestamptz,
  released_at timestamptz,
  released_by uuid references public.staff (id),
  cancel_reason text,
  created_by uuid references public.staff (id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index lab_orders_patient_idx on public.lab_orders (patient_id, created_at desc);
create index lab_orders_status_idx on public.lab_orders (status, created_at desc);
create index lab_orders_invoice_idx on public.lab_orders (invoice_id);
create index lab_orders_collected_by_idx on public.lab_orders (collected_by);
create index lab_orders_released_by_idx on public.lab_orders (released_by);
create index lab_orders_created_by_idx on public.lab_orders (created_by);

create table public.lab_results (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.lab_orders (id) on delete cascade,
  test_id integer not null references public.lab_tests (id),
  value_numeric numeric,
  value_text text,
  flag text check (flag in ('normal', 'low', 'high', 'critical', 'abnormal')),
  entered_by uuid references public.staff (id),
  entered_at timestamptz,
  unique (order_id, test_id)
);
create index lab_results_test_idx on public.lab_results (test_id);
create index lab_results_entered_by_idx on public.lab_results (entered_by);

-- ── Wards ──────────────────────────────────────────────────────────────────
create table public.wards (
  id smallint generated always as identity primary key,
  name text not null unique,
  daily_rate numeric(12, 2) not null check (daily_rate >= 0),
  active boolean not null default true,
  sort integer not null default 0
);
create table public.beds (
  id integer generated always as identity primary key,
  ward_id smallint not null references public.wards (id),
  label text not null,
  active boolean not null default true,
  unique (ward_id, label)
);
with w as (
  insert into public.wards (name, daily_rate, sort) values
    ('Male ward', 5000, 1), ('Female ward', 5000, 2), ('Children''s ward', 4000, 3),
    ('Maternity', 7000, 4), ('Private rooms', 15000, 5)
  returning id, name
)
insert into public.beds (ward_id, label)
select w.id, prefix || '-' || lpad(n::text, 2, '0')
from w
join (values ('Male ward', 'M', 12), ('Female ward', 'F', 12), ('Children''s ward', 'C', 8),
             ('Maternity', 'MAT', 8), ('Private rooms', 'P', 6)) as cfg(name, prefix, count) on cfg.name = w.name
cross join lateral generate_series(1, cfg.count) as n;

create sequence public.admission_no_seq start 1;
create table public.admissions (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('ADM-' || lpad(nextval('public.admission_no_seq')::text, 6, '0')),
  patient_id uuid not null references public.patients (id),
  bed_id integer not null references public.beds (id),
  reason text not null,
  attending_doctor text,
  status text not null default 'admitted' check (status in ('admitted', 'discharged')),
  admitted_at timestamptz not null default now(),
  admitted_by uuid references public.staff (id) default auth.uid(),
  discharged_at timestamptz,
  discharged_by uuid references public.staff (id),
  discharge_outcome text check (discharge_outcome in ('recovered', 'improved', 'referred', 'against_advice', 'died')),
  discharge_summary text,
  invoice_id uuid references public.invoices (id)
);
create unique index admissions_one_per_bed on public.admissions (bed_id) where status = 'admitted';
create unique index admissions_one_per_patient on public.admissions (patient_id) where status = 'admitted';
create index admissions_patient_idx on public.admissions (patient_id, admitted_at desc);
create index admissions_invoice_idx on public.admissions (invoice_id);
create index admissions_admitted_by_idx on public.admissions (admitted_by);
create index admissions_discharged_by_idx on public.admissions (discharged_by);

create table public.bed_stays (
  id uuid primary key default gen_random_uuid(),
  admission_id uuid not null references public.admissions (id) on delete cascade,
  bed_id integer not null references public.beds (id),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create index bed_stays_admission_idx on public.bed_stays (admission_id);
create index bed_stays_bed_idx on public.bed_stays (bed_id);

create table public.ward_notes (
  id uuid primary key default gen_random_uuid(),
  admission_id uuid not null references public.admissions (id) on delete cascade,
  kind text not null check (kind in ('note', 'vitals', 'medication')),
  temperature numeric(4, 1) check (temperature between 25 and 45),
  pulse integer check (pulse between 20 and 250),
  bp_systolic integer check (bp_systolic between 40 and 300),
  bp_diastolic integer check (bp_diastolic between 20 and 200),
  resp_rate integer check (resp_rate between 4 and 80),
  spo2 integer check (spo2 between 40 and 100),
  medication text,
  dose text,
  note text,
  recorded_by uuid references public.staff (id) default auth.uid(),
  recorded_at timestamptz not null default now()
);
create index ward_notes_admission_idx on public.ward_notes (admission_id, recorded_at desc);
create index ward_notes_recorded_by_idx on public.ward_notes (recorded_by);

-- ── Read access for active staff; catalogue edits by the owning role ───────
do $$
declare t text;
begin
  foreach t in array array['services', 'hmo_tariffs', 'invoices', 'invoice_items', 'payments', 'drugs', 'drug_batches',
    'stock_movements', 'dispensations', 'dispensation_items', 'lab_tests', 'lab_orders', 'lab_results', 'wards', 'beds',
    'admissions', 'bed_stays', 'ward_notes']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "staff read %s" on public.%I for select to authenticated using ((select private.is_active_staff()))', t, t);
  end loop;
end;
$$;

create policy "accounts manage services" on public.services for insert to authenticated
  with check ((select private.has_role(array['accountant']::public.staff_role[])));
create policy "accounts edit services" on public.services for update to authenticated
  using ((select private.has_role(array['accountant']::public.staff_role[])))
  with check ((select private.has_role(array['accountant']::public.staff_role[])));
create policy "accounts add tariffs" on public.hmo_tariffs for insert to authenticated
  with check ((select private.has_role(array['accountant']::public.staff_role[])));
create policy "accounts edit tariffs" on public.hmo_tariffs for update to authenticated
  using ((select private.has_role(array['accountant']::public.staff_role[])))
  with check ((select private.has_role(array['accountant']::public.staff_role[])));
create policy "accounts remove tariffs" on public.hmo_tariffs for delete to authenticated
  using ((select private.has_role(array['accountant']::public.staff_role[])));
create policy "pharmacy adds drugs" on public.drugs for insert to authenticated
  with check ((select private.has_role(array['pharmacist']::public.staff_role[])));
create policy "pharmacy edits drugs" on public.drugs for update to authenticated
  using ((select private.has_role(array['pharmacist']::public.staff_role[])))
  with check ((select private.has_role(array['pharmacist']::public.staff_role[])));
create policy "lab adds tests" on public.lab_tests for insert to authenticated
  with check ((select private.has_role(array['lab_scientist']::public.staff_role[])));
create policy "lab edits tests" on public.lab_tests for update to authenticated
  using ((select private.has_role(array['lab_scientist']::public.staff_role[])))
  with check ((select private.has_role(array['lab_scientist']::public.staff_role[])));
create policy "admin edits wards" on public.wards for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "clinical staff add ward notes" on public.ward_notes for insert to authenticated
  with check ((select private.has_role(array['nurse', 'doctor']::public.staff_role[])) and recorded_by = (select auth.uid()));

-- ── Billing functions ──────────────────────────────────────────────────────
-- items: [{ "service_id": 3, "quantity": 1 }, { "description": "…", "quantity": 1, "unit_price": 500 }]
create function private.add_items(p_invoice uuid, p_items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  it jsonb;
  inv public.invoices;
  svc public.services;
  v_price numeric;
begin
  select * into inv from public.invoices where id = p_invoice for update;
  if inv.id is null then raise exception 'Invoice not found.' using errcode = 'P0002'; end if;
  if inv.voided_at is not null then raise exception 'This invoice has been voided.' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one item.' using errcode = 'P0001';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    if (it ->> 'quantity')::numeric is null or (it ->> 'quantity')::numeric <= 0 then
      raise exception 'Each item needs a quantity above zero.' using errcode = 'P0001';
    end if;
    if it ? 'service_id' and it ->> 'service_id' is not null then
      select * into svc from public.services where id = (it ->> 'service_id')::integer and active;
      if svc.id is null then raise exception 'One of the services is no longer offered.' using errcode = 'P0001'; end if;
      v_price := svc.price;
      if inv.payer = 'hmo' then
        select coalesce(t.price, svc.price) into v_price
          from (select 1) x left join public.hmo_tariffs t on t.hmo_id = inv.hmo_id and t.service_id = svc.id;
      end if;
      insert into public.invoice_items (invoice_id, service_id, description, quantity, unit_price)
      values (p_invoice, svc.id, svc.name, (it ->> 'quantity')::numeric, v_price);
    else
      if coalesce(btrim(it ->> 'description'), '') = '' or (it ->> 'unit_price')::numeric is null
         or (it ->> 'unit_price')::numeric < 0 then
        raise exception 'Each custom item needs a description and a price.' using errcode = 'P0001';
      end if;
      insert into public.invoice_items (invoice_id, description, quantity, unit_price)
      values (p_invoice, btrim(it ->> 'description'), (it ->> 'quantity')::numeric, (it ->> 'unit_price')::numeric);
    end if;
  end loop;
end;
$$;

create function private.new_invoice(p_patient uuid, p_customer text, p_payer public.payer_kind, p_auth text, p_source text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_hmo smallint;
  v_id uuid;
begin
  if p_patient is not null then
    select hmo_id into v_hmo from public.patients where id = p_patient;
    if not found then raise exception 'Patient not found.' using errcode = 'P0002'; end if;
  end if;
  if p_payer = 'hmo' and v_hmo is null then
    raise exception 'This patient has no HMO on record. Bill the patient, or add their HMO first.' using errcode = 'P0001';
  end if;
  insert into public.invoices (patient_id, customer_name, payer, hmo_id, hmo_auth_code, claim_status, source)
  values (p_patient, nullif(btrim(p_customer), ''), p_payer,
          case when p_payer = 'hmo' then v_hmo end, nullif(btrim(p_auth), ''),
          case when p_payer = 'hmo' then 'unclaimed'::public.claim_status end, p_source)
  returning id into v_id;
  return v_id;
end;
$$;

create function public.create_invoice(p_patient_id uuid, p_items jsonb, p_payer public.payer_kind default 'patient',
  p_hmo_auth_code text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_role(array['cashier', 'accountant', 'front_desk', 'doctor', 'nurse']::public.staff_role[], 'create bills');
  v_id := private.new_invoice(p_patient_id, null, p_payer, p_hmo_auth_code, 'billing');
  perform private.add_items(v_id, p_items);
  return v_id;
end;
$$;

create function public.add_invoice_items(p_invoice_id uuid, p_items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(array['cashier', 'accountant', 'front_desk', 'doctor', 'nurse']::public.staff_role[], 'add to bills');
  perform private.add_items(p_invoice_id, p_items);
end;
$$;

create function public.record_payment(p_invoice_id uuid, p_amount numeric, p_method public.payment_method,
  p_reference text default null)
returns table (payment_id uuid, receipt_no text) language plpgsql security definer set search_path = '' as $$
declare
  inv record;
begin
  perform private.require_role(array['cashier', 'accountant']::public.staff_role[], 'take payments');
  select * into inv from public.invoice_overview where id = p_invoice_id;
  perform 1 from public.invoices where id = p_invoice_id for update;
  if inv.id is null then raise exception 'Invoice not found.' using errcode = 'P0002'; end if;
  if inv.status = 'void' then raise exception 'This invoice has been voided.' using errcode = 'P0001'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount above zero.' using errcode = 'P0001'; end if;
  if p_amount > inv.balance then
    raise exception 'That is more than the ₦% still owed.', to_char(inv.balance, 'FM999,999,999,990.00') using errcode = 'P0001';
  end if;
  if p_method = 'hmo' and inv.payer <> 'hmo' then
    raise exception 'Only HMO bills can be settled by the HMO.' using errcode = 'P0001';
  end if;
  if p_method in ('transfer', 'pos', 'paystack') and coalesce(btrim(p_reference), '') = '' then
    raise exception 'Enter the transaction reference for this payment.' using errcode = 'P0001';
  end if;
  return query
    insert into public.payments (invoice_id, amount, method, reference)
    values (p_invoice_id, round(p_amount, 2), p_method, nullif(btrim(p_reference), ''))
    returning id, payments.receipt_no;
end;
$$;

create function public.void_invoice(p_invoice_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare inv record;
begin
  perform private.require_role(array['accountant']::public.staff_role[], 'void bills');
  select * into inv from public.invoice_overview where id = p_invoice_id;
  if inv.id is null then raise exception 'Invoice not found.' using errcode = 'P0002'; end if;
  if inv.paid > 0 then raise exception 'Refund the payments on this invoice before voiding it.' using errcode = 'P0001'; end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'Give a reason for voiding.' using errcode = 'P0001'; end if;
  update public.invoices set voided_at = now(), void_reason = btrim(p_reason) where id = p_invoice_id and voided_at is null;
end;
$$;

create function public.refund_payment(p_payment_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(array['accountant']::public.staff_role[], 'refund payments');
  if coalesce(btrim(p_reason), '') = '' then raise exception 'Give a reason for the refund.' using errcode = 'P0001'; end if;
  update public.payments set refunded_at = now(), refunded_by = auth.uid(), refund_reason = btrim(p_reason)
   where id = p_payment_id and refunded_at is null;
  if not found then raise exception 'That payment was not found or is already refunded.' using errcode = 'P0001'; end if;
end;
$$;

create function public.set_claim_status(p_invoice_ids uuid[], p_status public.claim_status) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform private.require_role(array['accountant', 'cashier']::public.staff_role[], 'manage HMO claims');
  update public.invoices set claim_status = p_status
   where id = any (p_invoice_ids) and payer = 'hmo' and voided_at is null;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ── Pharmacy functions ─────────────────────────────────────────────────────
create function public.receive_stock(p_drug_id integer, p_batch_no text, p_expiry date, p_quantity integer,
  p_cost_price numeric default null, p_supplier text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_role(array['pharmacist']::public.staff_role[], 'receive stock');
  if p_quantity is null or p_quantity <= 0 then raise exception 'Enter a quantity above zero.' using errcode = 'P0001'; end if;
  if p_expiry is null or p_expiry <= current_date then
    raise exception 'That batch has already expired. Check the expiry date.' using errcode = 'P0001';
  end if;
  if coalesce(btrim(p_batch_no), '') = '' then raise exception 'Enter the batch number.' using errcode = 'P0001'; end if;
  insert into public.drug_batches (drug_id, batch_no, expiry_date, quantity_received, quantity_on_hand, cost_price, supplier)
  values (p_drug_id, btrim(p_batch_no), p_expiry, p_quantity, p_quantity, p_cost_price, nullif(btrim(p_supplier), ''))
  on conflict (drug_id, batch_no) do update
    set quantity_received = public.drug_batches.quantity_received + excluded.quantity_received,
        quantity_on_hand = public.drug_batches.quantity_on_hand + excluded.quantity_on_hand
  returning id into v_id;
  insert into public.stock_movements (drug_id, batch_id, change, reason, note)
  values (p_drug_id, v_id, p_quantity, 'receive', nullif(btrim(p_supplier), ''));
  return v_id;
end;
$$;

create function public.adjust_stock(p_batch_id uuid, p_change integer, p_reason text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.drug_batches;
begin
  perform private.require_role(array['pharmacist']::public.staff_role[], 'adjust stock');
  if p_reason not in ('adjust', 'expire', 'return') then raise exception 'Choose a reason.' using errcode = 'P0001'; end if;
  if p_change is null or p_change = 0 then raise exception 'Enter how many to add or remove.' using errcode = 'P0001'; end if;
  if coalesce(btrim(p_note), '') = '' then raise exception 'Add a note explaining the change.' using errcode = 'P0001'; end if;
  select * into b from public.drug_batches where id = p_batch_id for update;
  if b.id is null then raise exception 'Batch not found.' using errcode = 'P0002'; end if;
  if b.quantity_on_hand + p_change < 0 then
    raise exception 'Only % left in this batch.', b.quantity_on_hand using errcode = 'P0001';
  end if;
  update public.drug_batches set quantity_on_hand = quantity_on_hand + p_change where id = p_batch_id;
  insert into public.stock_movements (drug_id, batch_id, change, reason, note)
  values (b.drug_id, b.id, p_change, p_reason, btrim(p_note));
end;
$$;

-- items: [{ "drug_id": 1, "quantity": 10, "instructions": "1 tab 3 times daily for 5 days" }]
-- Takes stock from the batch that expires first (FEFO) and bills it on a new invoice.
create function public.dispense(p_patient_id uuid, p_customer_name text, p_prescriber text, p_items jsonb,
  p_payer public.payer_kind default 'patient', p_hmo_auth_code text default null)
returns table (dispensation_id uuid, invoice_id uuid, number text) language plpgsql security definer set search_path = '' as $$
declare
  it jsonb;
  d public.drugs;
  b record;
  need integer;
  take integer;
  v_inv uuid;
  v_disp uuid;
  v_no text;
  have integer;
begin
  perform private.require_role(array['pharmacist']::public.staff_role[], 'dispense');
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one drug.' using errcode = 'P0001';
  end if;
  v_inv := private.new_invoice(p_patient_id, p_customer_name, p_payer, p_hmo_auth_code, 'pharmacy');
  insert into public.dispensations (patient_id, customer_name, prescriber, invoice_id)
  values (p_patient_id, nullif(btrim(p_customer_name), ''), nullif(btrim(p_prescriber), ''), v_inv)
  returning id, dispensations.number into v_disp, v_no;

  for it in select * from jsonb_array_elements(p_items) loop
    select * into d from public.drugs where id = (it ->> 'drug_id')::integer and active;
    if d.id is null then raise exception 'One of the drugs is not in the catalogue.' using errcode = 'P0001'; end if;
    need := (it ->> 'quantity')::integer;
    if need is null or need <= 0 then raise exception 'Enter a quantity for %.', d.name using errcode = 'P0001'; end if;
    select coalesce(sum(quantity_on_hand), 0) into have from public.drug_batches
     where drug_id = d.id and expiry_date > current_date;
    if have < need then
      raise exception 'Only % % of % % in stock.', have, d.unit, d.name, coalesce(d.strength, '') using errcode = 'P0001';
    end if;
    for b in
      select id, quantity_on_hand from public.drug_batches
       where drug_id = d.id and expiry_date > current_date and quantity_on_hand > 0
       order by expiry_date, received_at
       for update
    loop
      exit when need = 0;
      take := least(need, b.quantity_on_hand);
      update public.drug_batches set quantity_on_hand = quantity_on_hand - take where id = b.id;
      insert into public.stock_movements (drug_id, batch_id, change, reason, ref_id)
      values (d.id, b.id, -take, 'dispense', v_disp);
      insert into public.dispensation_items (dispensation_id, drug_id, batch_id, quantity, unit_price, instructions)
      values (v_disp, d.id, b.id, take, d.selling_price, nullif(btrim(it ->> 'instructions'), ''));
      need := need - take;
    end loop;
    insert into public.invoice_items (invoice_id, description, quantity, unit_price)
    values (v_inv, concat_ws(' ', d.name, d.strength), (it ->> 'quantity')::integer, d.selling_price);
  end loop;
  return query select v_disp, v_inv, v_no;
end;
$$;

-- ── Laboratory functions ───────────────────────────────────────────────────
create function public.create_lab_order(p_patient_id uuid, p_test_ids integer[], p_requested_by text,
  p_clinical_notes text default null, p_payer public.payer_kind default 'patient', p_hmo_auth_code text default null)
returns table (order_id uuid, number text) language plpgsql security definer set search_path = '' as $$
declare
  v_inv uuid;
  v_order uuid;
  v_no text;
  n integer;
begin
  perform private.require_role(array['doctor', 'nurse', 'front_desk', 'lab_scientist', 'cashier']::public.staff_role[], 'order lab tests');
  if p_test_ids is null or cardinality(p_test_ids) = 0 then
    raise exception 'Choose at least one test.' using errcode = 'P0001';
  end if;
  select count(*) into n from public.lab_tests where id = any (p_test_ids) and active;
  if n <> cardinality(array(select distinct unnest(p_test_ids))) then
    raise exception 'One of the tests is no longer offered.' using errcode = 'P0001';
  end if;
  v_inv := private.new_invoice(p_patient_id, null, p_payer, p_hmo_auth_code, 'laboratory');
  insert into public.invoice_items (invoice_id, description, quantity, unit_price)
  select v_inv, 'Lab: ' || name, 1, price from public.lab_tests where id = any (p_test_ids);
  insert into public.lab_orders (patient_id, requested_by, clinical_notes, invoice_id)
  values (p_patient_id, nullif(btrim(p_requested_by), ''), nullif(btrim(p_clinical_notes), ''), v_inv)
  returning id, lab_orders.number into v_order, v_no;
  insert into public.lab_results (order_id, test_id) select v_order, t from (select distinct unnest(p_test_ids) as t) x;
  return query select v_order, v_no;
end;
$$;

create function public.collect_lab_sample(p_order_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(array['lab_scientist', 'nurse']::public.staff_role[], 'collect samples');
  update public.lab_orders set status = 'collected', collected_at = now(), collected_by = auth.uid()
   where id = p_order_id and status = 'ordered';
  if not found then raise exception 'This order isn''t waiting for a sample.' using errcode = 'P0001'; end if;
end;
$$;

-- results: [{ "test_id": 9, "value": "6.2" }]
create function public.enter_lab_results(p_order_id uuid, p_results jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.lab_orders;
  r jsonb;
  t public.lab_tests;
  v text;
  num numeric;
  f text;
begin
  perform private.require_role(array['lab_scientist']::public.staff_role[], 'enter results');
  select * into o from public.lab_orders where id = p_order_id for update;
  if o.id is null then raise exception 'Order not found.' using errcode = 'P0002'; end if;
  if o.status not in ('collected', 'resulted') then
    raise exception 'Collect the sample before entering results.' using errcode = 'P0001';
  end if;
  for r in select * from jsonb_array_elements(p_results) loop
    select * into t from public.lab_tests where id = (r ->> 'test_id')::integer;
    v := btrim(coalesce(r ->> 'value', ''));
    continue when v = '';
    num := null;
    f := 'normal';
    if t.result_type = 'numeric' then
      begin
        num := replace(v, ',', '')::numeric;
      exception when others then
        raise exception '% needs a number.', t.name using errcode = 'P0001';
      end;
      if (t.critical_low is not null and num < t.critical_low) or (t.critical_high is not null and num > t.critical_high) then
        f := 'critical';
      elsif t.ref_low is not null and num < t.ref_low then f := 'low';
      elsif t.ref_high is not null and num > t.ref_high then f := 'high';
      end if;
    elsif t.result_type = 'choice' then
      if t.choices is not null and not v = any (t.choices) then
        raise exception 'Choose one of the listed results for %.', t.name using errcode = 'P0001';
      end if;
      if v = any (coalesce(t.abnormal_choices, array[]::text[])) then f := 'abnormal'; end if;
    else
      f := coalesce(nullif(r ->> 'flag', ''), 'normal');
      if f not in ('normal', 'abnormal') then f := 'normal'; end if;
    end if;
    update public.lab_results
       set value_numeric = num, value_text = case when t.result_type = 'numeric' then null else v end,
           flag = f, entered_by = auth.uid(), entered_at = now()
     where order_id = p_order_id and test_id = t.id;
  end loop;
  if not exists (select 1 from public.lab_results where order_id = p_order_id and flag is null) then
    update public.lab_orders set status = 'resulted', resulted_at = coalesce(resulted_at, now()) where id = p_order_id;
  end if;
end;
$$;

create function public.release_lab_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(array['lab_scientist']::public.staff_role[], 'release results');
  update public.lab_orders set status = 'released', released_at = now(), released_by = auth.uid()
   where id = p_order_id and status = 'resulted';
  if not found then raise exception 'Enter every result before releasing.' using errcode = 'P0001'; end if;
end;
$$;

create function public.cancel_lab_order(p_order_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.lab_orders; paid numeric;
begin
  perform private.require_role(array['lab_scientist', 'doctor']::public.staff_role[], 'cancel lab orders');
  if coalesce(btrim(p_reason), '') = '' then raise exception 'Give a reason.' using errcode = 'P0001'; end if;
  select * into o from public.lab_orders where id = p_order_id for update;
  if o.id is null or o.status in ('released', 'cancelled') then
    raise exception 'Released or cancelled orders can''t be cancelled.' using errcode = 'P0001';
  end if;
  select coalesce(sum(amount), 0) into paid from public.payments where invoice_id = o.invoice_id and refunded_at is null;
  update public.lab_orders set status = 'cancelled', cancel_reason = btrim(p_reason) where id = p_order_id;
  if paid = 0 then
    update public.invoices set voided_at = now(), void_reason = 'Lab order cancelled: ' || btrim(p_reason)
     where id = o.invoice_id and voided_at is null;
  end if;
end;
$$;

-- ── Ward functions ─────────────────────────────────────────────────────────
create function public.admit_patient(p_patient_id uuid, p_bed_id integer, p_reason text, p_attending_doctor text,
  p_payer public.payer_kind default 'patient', p_hmo_auth_code text default null)
returns table (admission_id uuid, number text) language plpgsql security definer set search_path = '' as $$
declare v_inv uuid; v_id uuid; v_no text;
begin
  perform private.require_role(array['doctor', 'nurse']::public.staff_role[], 'admit patients');
  if coalesce(btrim(p_reason), '') = '' then raise exception 'Enter the reason for admission.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.admissions where patient_id = p_patient_id and status = 'admitted') then
    raise exception 'This patient is already admitted.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.admissions where bed_id = p_bed_id and status = 'admitted') then
    raise exception 'That bed is taken. Choose another.' using errcode = 'P0001';
  end if;
  v_inv := private.new_invoice(p_patient_id, null, p_payer, p_hmo_auth_code, 'ward');
  insert into public.admissions (patient_id, bed_id, reason, attending_doctor, invoice_id)
  values (p_patient_id, p_bed_id, btrim(p_reason), nullif(btrim(p_attending_doctor), ''), v_inv)
  returning id, admissions.number into v_id, v_no;
  insert into public.bed_stays (admission_id, bed_id) values (v_id, p_bed_id);
  return query select v_id, v_no;
end;
$$;

create function public.transfer_bed(p_admission_id uuid, p_bed_id integer) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.admissions;
begin
  perform private.require_role(array['doctor', 'nurse']::public.staff_role[], 'move patients');
  select * into a from public.admissions where id = p_admission_id and status = 'admitted' for update;
  if a.id is null then raise exception 'This patient is not admitted.' using errcode = 'P0001'; end if;
  if a.bed_id = p_bed_id then return; end if;
  if exists (select 1 from public.admissions where bed_id = p_bed_id and status = 'admitted') then
    raise exception 'That bed is taken. Choose another.' using errcode = 'P0001';
  end if;
  update public.bed_stays set ended_at = now() where admission_id = a.id and ended_at is null;
  insert into public.bed_stays (admission_id, bed_id) values (a.id, p_bed_id);
  update public.admissions set bed_id = p_bed_id where id = a.id;
end;
$$;

-- Bed days: each started 24 hours counts as a day (minimum one), at the ward's daily rate.
create function public.discharge_patient(p_admission_id uuid, p_outcome text, p_summary text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.admissions; s record;
begin
  perform private.require_role(array['doctor', 'nurse']::public.staff_role[], 'discharge patients');
  select * into a from public.admissions where id = p_admission_id and status = 'admitted' for update;
  if a.id is null then raise exception 'This patient is not admitted.' using errcode = 'P0001'; end if;
  if p_outcome not in ('recovered', 'improved', 'referred', 'against_advice', 'died') then
    raise exception 'Choose the discharge outcome.' using errcode = 'P0001';
  end if;
  update public.bed_stays set ended_at = now() where admission_id = a.id and ended_at is null;
  for s in
    select w.name as ward, w.daily_rate,
           greatest(1, ceil(extract(epoch from (bs.ended_at - bs.started_at)) / 86400))::integer as days
      from public.bed_stays bs join public.beds b on b.id = bs.bed_id join public.wards w on w.id = b.ward_id
     where bs.admission_id = a.id
  loop
    insert into public.invoice_items (invoice_id, description, quantity, unit_price)
    values (a.invoice_id, 'Bed: ' || s.ward || ' (' || s.days || case when s.days = 1 then ' day)' else ' days)' end,
            s.days, s.daily_rate);
  end loop;
  update public.admissions
     set status = 'discharged', discharged_at = now(), discharged_by = auth.uid(),
         discharge_outcome = p_outcome, discharge_summary = nullif(btrim(p_summary), '')
   where id = a.id;
end;
$$;

-- ── Grants: functions callable by signed-in users only (each checks the role) ─
do $$
declare f text;
begin
  foreach f in array array[
    'public.create_invoice(uuid, jsonb, public.payer_kind, text)',
    'public.add_invoice_items(uuid, jsonb)',
    'public.record_payment(uuid, numeric, public.payment_method, text)',
    'public.void_invoice(uuid, text)',
    'public.refund_payment(uuid, text)',
    'public.set_claim_status(uuid[], public.claim_status)',
    'public.receive_stock(integer, text, date, integer, numeric, text)',
    'public.adjust_stock(uuid, integer, text, text)',
    'public.dispense(uuid, text, text, jsonb, public.payer_kind, text)',
    'public.create_lab_order(uuid, integer[], text, text, public.payer_kind, text)',
    'public.collect_lab_sample(uuid)',
    'public.enter_lab_results(uuid, jsonb)',
    'public.release_lab_order(uuid)',
    'public.cancel_lab_order(uuid, text)',
    'public.admit_patient(uuid, integer, text, text, public.payer_kind, text)',
    'public.transfer_bed(uuid, integer)',
    'public.discharge_patient(uuid, text, text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;
revoke execute on function private.add_items(uuid, jsonb), private.new_invoice(uuid, text, public.payer_kind, text, text)
  from public, anon, authenticated;

-- ── Audit trail on everything that moves money, stock or care ──────────────
do $$
declare t text;
begin
  foreach t in array array['invoices', 'invoice_items', 'payments', 'services', 'drugs', 'drug_batches', 'dispensations',
    'lab_tests', 'lab_orders', 'lab_results', 'wards', 'admissions', 'ward_notes']
  loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_row()',
      t || '_audit', t);
  end loop;
end;
$$;

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
