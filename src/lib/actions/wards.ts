"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { friendlyError, type ActionResult } from "@/lib/db-error";
import { createClient } from "@/lib/supabase/server";

function refresh() {
  revalidatePath("/wards", "layout");
  revalidatePath("/billing", "layout");
  revalidatePath("/patients", "layout");
  revalidatePath("/");
}

export async function admitPatient(input: {
  patientId: string;
  bedId: number;
  reason: string;
  doctor: string;
  payer: "patient" | "hmo";
  authCode?: string;
}): Promise<ActionResult<{ id: string; number: string }>> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admit_patient", {
    p_patient_id: input.patientId,
    p_bed_id: input.bedId,
    p_reason: input.reason,
    p_attending_doctor: input.doctor,
    p_payer: input.payer,
    p_hmo_auth_code: input.authCode || undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: { id: data[0].admission_id, number: data[0].number } };
}

export async function transferPatient(admissionId: string, bedId: number): Promise<ActionResult> {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("transfer_bed", { p_admission_id: admissionId, p_bed_id: bedId });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

export async function dischargePatient(admissionId: string, outcome: string, summary: string): Promise<ActionResult> {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("discharge_patient", {
    p_admission_id: admissionId,
    p_outcome: outcome,
    p_summary: summary,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

const opt = z.union([z.coerce.number(), z.literal("")]).optional();
const Note = z.object({
  admissionId: z.uuid(),
  kind: z.enum(["note", "vitals", "medication"]),
  temperature: opt,
  pulse: opt,
  bpSystolic: opt,
  bpDiastolic: opt,
  respRate: opt,
  spo2: opt,
  medication: z.string().trim().optional(),
  dose: z.string().trim().optional(),
  note: z.string().trim().optional(),
});

export async function addWardNote(input: z.input<typeof Note>): Promise<ActionResult> {
  const staff = await requireStaff();
  const parsed = Note.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the numbers you entered." };
  const v = parsed.data;
  const n = (x: number | "" | undefined) => (x === "" || x === undefined ? null : x);
  if (v.kind === "vitals" && [v.temperature, v.pulse, v.bpSystolic, v.respRate, v.spo2].every((x) => n(x) === null))
    return { ok: false, error: "Enter at least one vital sign." };
  if (v.kind === "medication" && !v.medication) return { ok: false, error: "Enter the medication given." };
  if (v.kind === "note" && !v.note) return { ok: false, error: "Write the note." };
  const supabase = await createClient();
  const { error } = await supabase.from("ward_notes").insert({
    admission_id: v.admissionId,
    kind: v.kind,
    temperature: n(v.temperature),
    pulse: n(v.pulse),
    bp_systolic: n(v.bpSystolic),
    bp_diastolic: n(v.bpDiastolic),
    resp_rate: n(v.respRate),
    spo2: n(v.spo2),
    medication: v.medication || null,
    dose: v.dose || null,
    note: v.note || null,
    recorded_by: staff.id,
  });
  if (error) {
    if (error.message.includes("row-level security"))
      return { ok: false, error: "Only nurses and doctors can add ward notes." };
    if (error.code === "23514")
      return { ok: false, error: "One of the vital signs is outside the possible range. Check it." };
    return { ok: false, error: friendlyError(error) };
  }
  revalidatePath("/wards", "layout");
  return { ok: true, data: null };
}
