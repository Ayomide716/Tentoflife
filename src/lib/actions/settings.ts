"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdmin, requireStaff } from "@/lib/auth";
import { friendlyError, type ActionResult } from "@/lib/db-error";
import { can } from "@/lib/permissions";
import { normalisePhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

const Hospital = z.object({
  name: z.string().trim().min(2, "Enter the hospital's name."),
  address: z.string().trim(),
  phone: z.string().trim(),
  email: z.string().trim(),
  receiptFooter: z.string().trim(),
});

export async function saveHospital(input: z.input<typeof Hospital>): Promise<ActionResult> {
  if (!(await getAdmin())) return { ok: false, error: "Only administrators can change hospital details." };
  const parsed = Hospital.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("hospital_settings")
    .update({
      name: v.name,
      address: v.address || null,
      phone: v.phone || null,
      email: v.email || null,
      receipt_footer: v.receiptFooter || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);
  if (error) return { ok: false, error: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, data: null };
}

export type ImportRow = {
  firstName: string;
  lastName: string;
  sex: "F" | "M";
  dob: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  hmoId: number | null;
  enrolleeId: string | null;
  bloodGroup: string | null;
  genotype: string | null;
  allergies: string[];
  nokName: string | null;
  nokPhone: string | null;
};

/** Imports a batch of patients from the old spreadsheets. Skips anyone already registered with the same name and phone. */
export async function importPatients(rows: ImportRow[]): Promise<ActionResult<{ imported: number; skipped: number }>> {
  const admin = await requireStaff();
  if (!can(admin.role, "importPatients"))
    return { ok: false, error: "Only administrators and front desk staff can import patients." };
  if (rows.length > 500) return { ok: false, error: "Send at most 500 rows at a time." };
  const clean = rows
    .filter((r) => r.firstName?.trim() && r.lastName?.trim() && (r.sex === "F" || r.sex === "M"))
    .map((r) => ({
      first_name: r.firstName.trim().slice(0, 80),
      last_name: r.lastName.trim().slice(0, 80),
      sex: r.sex,
      date_of_birth:
        r.dob && /^\d{4}-\d{2}-\d{2}$/.test(r.dob) && r.dob <= new Date().toISOString().slice(0, 10) ? r.dob : null,
      phone: r.phone ? normalisePhone(r.phone) : null,
      email: r.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email) ? r.email : null,
      address: r.address || null,
      hmo_id: r.hmoId,
      hmo_enrollee_id: r.hmoId ? r.enrolleeId : null,
      blood_group: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].includes(r.bloodGroup ?? "")
        ? r.bloodGroup
        : null,
      genotype: ["AA", "AS", "AC", "SS", "SC"].includes(r.genotype ?? "") ? r.genotype : null,
      allergies: (r.allergies ?? []).filter(Boolean).slice(0, 20),
      next_of_kin_name: r.nokName || null,
      next_of_kin_phone: r.nokPhone ? normalisePhone(r.nokPhone) : null,
      created_by: admin.id,
    }));

  const supabase = await createClient();
  const phones = [...new Set(clean.map((r) => r.phone).filter((p): p is string => !!p))];
  const existing = new Set<string>();
  for (let i = 0; i < phones.length; i += 200) {
    const { data } = await supabase
      .from("patients")
      .select("full_name, phone")
      .in("phone", phones.slice(i, i + 200));
    for (const p of data ?? []) existing.add(`${(p.full_name ?? "").toLowerCase()}|${p.phone}`);
  }
  const fresh = clean.filter(
    (r) => !r.phone || !existing.has(`${r.first_name} ${r.last_name}`.toLowerCase() + `|${r.phone}`),
  );
  if (fresh.length) {
    const { error } = await supabase.from("patients").insert(fresh);
    if (error) return { ok: false, error: `Couldn't import this batch: ${friendlyError(error)}` };
  }
  revalidatePath("/patients", "layout");
  return { ok: true, data: { imported: fresh.length, skipped: rows.length - fresh.length } };
}
