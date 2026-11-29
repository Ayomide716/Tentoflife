# Tent of Life: handover and go-live guide

**Web address:** https://tent-of-life.vercel.app
Works in any modern browser on a computer, tablet or phone. Staff sign in with the email and password an administrator gives them.

---

## 1. Before the first day (administrator)

Do these in order. Each takes a few minutes.

1. **Hospital details.** Settings → Hospital details. Enter the address, phone, email and receipt footer. They print on every receipt, lab report and discharge summary.
2. **Staff.** Settings → Staff → Add staff member. Choose each person's role. You'll get a one-time temporary password: give it to them in person or by private message. They choose their own password at first sign-in.
3. **Price list.** Billing → Price list. Check the services and prices, add missing ones, and untick anything not offered.
4. **HMO prices (optional).** If an HMO pays different prices, ask your developer to load that HMO's tariff. Without one, HMO bills use the normal price list.
5. **Drugs and opening stock.** Pharmacy → Add drug for anything missing, then Receive stock for every batch on the shelves (batch number, expiry date, quantity). Stock you don't receive can't be dispensed.
6. **Lab tests.** Laboratory → Tests and prices. Check prices and normal ranges against your lab's own ranges.
7. **Ward rates.** Ward daily rates are set per ward (currently ₦4,000 to ₦15,000). Tell your developer if they need changing, or if wards and beds don't match the building.
8. **Import patients.** Patients → Import CSV. Download the template, fill one patient per row in Excel or Google Sheets (only first name, surname and sex are required), then upload it as .csv or .xlsx. Old spreadsheets work too: check the columns it matched, look at the preview, then Import. Front desk staff can do this as well as administrators. Anyone already registered with the same name and phone is skipped, so importing twice is safe.
9. **Trial run.** Do one full patient journey (section 3) with staff watching, and print a receipt on the real printer.

## 2. Who can do what

| Role          | Patients | Bills                    | Payments | Pharmacy | Lab                          | Wards                   |
| ------------- | -------- | ------------------------ | -------- | -------- | ---------------------------- | ----------------------- |
| Administrator | ✓        | ✓ (plus void and refund) | ✓        | ✓        | ✓                            | ✓                       |
| Front desk    | ✓        | Create bills             |          |          | Order tests                  |                         |
| Cashier       | ✓        | Create bills, HMO claims | ✓        |          | Order tests                  |                         |
| Accountant    | ✓        | ✓ (plus void and refund) | ✓        |          |                              |                         |
| Doctor        | ✓        | Create bills             |          |          | Order tests, cancel orders   | Admit, notes, discharge |
| Nurse         | ✓        | Create bills             |          |          | Order tests, collect samples | Admit, notes, discharge |
| Pharmacist    | ✓        |                          |          | ✓        |                              |                         |
| Lab scientist | ✓        |                          |          |          | ✓ (results and release)      |                         |

Everyone can look up any patient. Only administrators see Staff, the Audit log and Import, and can change hospital details. The database enforces all of this, not just the screens.

## 3. A day at Tent of Life

- **Front desk:** search first (top bar, or press `/`) by name, MRN or phone. If they're new, **Register patient**: the MRN is assigned on save. Tick the consent box after asking the patient.
- **Services:** open the patient → **New bill** → pick services from the price list.
- **Lab:** patient → **Order tests**. The bill goes to the cashier automatically. The lab works from Laboratory → Worklist: **Sample collected**, enter results (abnormal and critical values are flagged as you type), **Save**, then **Release**. Critical results show at the top of Today and the lab worklist until released. Print the report from the order.
- **Pharmacy:** patient (or walk-in) → **Dispense**. Stock comes from the batch that expires first, and the bill goes to the cashier.
- **Cashier:** Billing → Bills (shows who owes) → open the bill → **Take payment**. Part-payments are fine. Transfer, POS and Paystack need the transaction reference. Print the receipt on A4 or 80 mm.
- **Wards:** Wards → click a free bed → **Admit**. Record vital signs, medication given and notes on the admission page. Take deposits against the ward bill at the cashier. **Discharge** adds the bed days to the bill and prints the discharge summary.
- **End of day:** Billing → End of day shows takings by method and by cashier ("cash to hand in"). Print it.
- **HMO claims:** at month end, Billing → HMO claims → choose the month and HMO → **Export** the CSV for the HMO, then mark the bills as claimed, and later as paid.

## 4. Safety and records (NDPA)

- Every registration, change, payment, result and **every time a record is opened** is written to the audit log (Settings → Audit log). Entries can't be edited or deleted.
- Nothing is ever deleted. Wrong bills are **voided** with a reason, wrong payments **refunded** with a reason, and staff who leave are **deactivated**.
- Patient data is stored with Supabase in the EU (Ireland), encrypted at rest and in transit.
- Forgotten password: an administrator uses Staff → ⋯ → Reset password.

## 5. Not included yet

- Paystack online payments. Record Paystack payments with their reference; collecting money online needs a Paystack account and a short integration.
- Sending receipts or results by WhatsApp, SMS or email. Print them, or share the PDF from the print screen ("Save as PDF").
- Purchase orders to suppliers. Receiving stock is built.
- Appointments, doctors' consultation notes and prescriptions written by doctors (pharmacy enters prescriptions for now).
- Working while the internet is down. Unsaved registration drafts survive a dropped connection, but the system needs internet to save.

## 6. Technical (for the developer)

- Code: GitHub `ayomide716/tentoflife`, branch `ccr-aa30e79d-tlylfl` (auto-deploys to Vercel project `tent-of-life`).
- Database: Supabase project `fcuxhwveefytpyvpmwmc` (eu-west-1). The schema is in `supabase/migrations/`, and the staff account function in `supabase/functions/staff-admin/`.
- All writes go through role-checked database functions; reads are protected by row-level security.
- Supabase is on the free plan. Before go-live, upgrade to **Pro** for daily backups and point-in-time recovery, and so the project never pauses for inactivity.
