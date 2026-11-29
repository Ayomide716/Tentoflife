"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { searchPatientsQuery } from "@/lib/patients";
import { normalisePhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

const optionalText = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v));

const Registration = z
  .object({
    firstName: z.string().trim().min(1, "Enter a first name.").max(80),
    lastName: z.string().trim().min(1, "Enter a surname.").max(80),
    sex: z.enum(["F", "M"], { error: "Choose a sex." }),
    dob: optionalText.refine((v) => v === null || (!Number.isNaN(Date.parse(v)) && new Date(v) <= new Date()), {
      message: "Enter a date of birth that isn't in the future.",
    }),
    phone: z.string().transform((v, ctx) => {
      if (!v.trim()) return null;
      const n = normalisePhone(v);
      if (!n) ctx.addIssue({ code: "custom", message: "Enter an 11-digit Nigerian number, like 0803 123 4567." });
      return n;
    }),
    coverage: z.string(),
    enrolleeId: optionalText,
    bloodGroup: optionalText,
    genotype: optionalText,
    allergies: z.string().transform((v) =>
      v
        .split(/[,;\n]/)
        .map((a) => a.trim())
        .filter(Boolean),
    ),
    nokName: optionalText,
    nokPhone: z.string().transform((v, ctx) => {
      if (!v.trim()) return null;
      const n = normalisePhone(v);
      if (!n) ctx.addIssue({ code: "custom", message: "Enter an 11-digit Nigerian number for the next of kin." });
      return n;
    }),
    consent: z.literal("yes", { error: "The patient must agree to their data being stored." }),
  })
  .superRefine((v, ctx) => {
    if (v.coverage !== "self" && !v.enrolleeId)
      ctx.addIssue({ code: "custom", path: ["enrolleeId"], message: "Enter the HMO enrollee ID." });
  });

export type RegisterState =
  { ok: true; mrn: string; name: string } | { ok: false; errors: Record<string, string>; formError?: string };

export async function registerPatient(input: Record<string, string>): Promise<RegisterState> {
  const staff = await requireStaff();
  const parsed = Registration.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      errors[key] ??= issue.message;
    }
    return { ok: false, errors };
  }
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patients")
    .insert({
      first_name: v.firstName,
      last_name: v.lastName,
      sex: v.sex,
      date_of_birth: v.dob,
      phone: v.phone,
      hmo_id: v.coverage === "self" ? null : Number(v.coverage),
      hmo_enrollee_id: v.coverage === "self" ? null : v.enrolleeId,
      blood_group: v.bloodGroup,
      genotype: v.genotype,
      allergies: v.allergies,
      next_of_kin_name: v.nokName,
      next_of_kin_phone: v.nokPhone,
      consent_given_at: new Date().toISOString(),
      created_by: staff.id,
    })
    .select("mrn, full_name")
    .single();
  if (error) {
    return { ok: false, errors: {}, formError: "Couldn't save this patient. Check your connection and try again." };
  }
  revalidatePath("/patients");
  return { ok: true, mrn: data.mrn, name: data.full_name ?? `${v.firstName} ${v.lastName}` };
}

/** Records that the signed-in staff member opened this patient's record (NDPA audit trail). */
export async function logPatientView(patientId: string) {
  await requireStaff();
  const supabase = await createClient();
  await supabase.rpc("log_patient_view", { patient_id: patientId });
}

export async function searchPatients(q: string) {
  const rows = await searchPatientsQuery(q, 8);
  return rows.map((p) => ({
    id: p.id,
    mrn: p.mrn,
    name: p.name,
    phone: p.phone,
    sex: p.sex,
    age: p.age,
    hmo: p.coverage.kind === "hmo" ? p.coverage.name : null,
    allergies: p.allergies,
  }));
}

const Update = z.object({
  id: z.uuid(),
  firstName: z.string().trim().min(1, "Enter a first name.").max(80),
  lastName: z.string().trim().min(1, "Enter a surname.").max(80),
  sex: z.enum(["F", "M"]),
  dob: optionalText,
  phone: z.string().transform((v, ctx) => {
    if (!v.trim()) return null;
    const n = normalisePhone(v);
    if (!n) ctx.addIssue({ code: "custom", message: "Enter an 11-digit Nigerian number, like 0803 123 4567." });
    return n;
  }),
  email: optionalText,
  address: optionalText,
  coverage: z.string(),
  enrolleeId: optionalText,
  bloodGroup: optionalText,
  genotype: optionalText,
  allergies: z.string().transform((v) =>
    v
      .split(/[,;\n]/)
      .map((a) => a.trim())
      .filter(Boolean),
  ),
  nokName: optionalText,
  nokPhone: z.string().transform((v, ctx) => {
    if (!v.trim()) return null;
    const n = normalisePhone(v);
    if (!n) ctx.addIssue({ code: "custom", message: "Enter an 11-digit Nigerian number for the next of kin." });
    return n;
  }),
});

export async function updatePatient(input: Record<string, string>): Promise<RegisterState> {
  await requireStaff();
  const parsed = Update.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0] ?? "form")] ??= issue.message;
    return { ok: false, errors };
  }
  const v = parsed.data;
  if (v.coverage !== "self" && !v.enrolleeId)
    return { ok: false, errors: { enrolleeId: "Enter the HMO enrollee ID." } };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patients")
    .update({
      first_name: v.firstName,
      last_name: v.lastName,
      sex: v.sex,
      date_of_birth: v.dob,
      phone: v.phone,
      email: v.email,
      address: v.address,
      hmo_id: v.coverage === "self" ? null : Number(v.coverage),
      hmo_enrollee_id: v.coverage === "self" ? null : v.enrolleeId,
      blood_group: v.bloodGroup,
      genotype: v.genotype,
      allergies: v.allergies,
      next_of_kin_name: v.nokName,
      next_of_kin_phone: v.nokPhone,
    })
    .eq("id", v.id)
    .select("mrn, full_name")
    .single();
  if (error)
    return { ok: false, errors: {}, formError: "Couldn't save the changes. Check your connection and try again." };
  revalidatePath("/patients", "layout");
  return { ok: true, mrn: data.mrn, name: data.full_name ?? "" };
}
