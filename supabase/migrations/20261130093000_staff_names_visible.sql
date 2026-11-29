-- Colleagues' names appear on receipts, results and ward notes, so active staff
-- may read the staff list. A deactivated user can still read their own row.
drop policy "staff read self or admin" on public.staff;
create policy "staff read staff" on public.staff
  for select to authenticated using (id = (select auth.uid()) or (select private.is_active_staff()));
