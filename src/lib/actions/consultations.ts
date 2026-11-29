"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { friendlyError, type ActionResult } from "@/lib/db-error";
import { createClient } from "@/lib/supabase/server";

function refresh() {
  revalidatePath("/consultations", "layout");
  revalidatePath("/patients", "layout");
  revalidatePath("/pharmacy", "layout");
  revalidatePath("/laboratory", "layout");
  revalidatePath("/billing", "layout");
  revalidatePath("/");
}

export async function startConsultation(input: {
  patientId: string;
  complaint: string;
  serviceId: number | null;
  payer: "patient" | "hmo";
  authCode?: string;
}): Promise<ActionResult<{ id: string; number: string }>> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_consultation", {
    p_patient_id: input.patientId,
    p_complaint: input.complaint,
    p_service_id: input.serviceId ?? undefined,
    p_payer: input.payer,
    p_hmo_auth_code: input.authCode || undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: { id: data[0].consultation_id, number: data[0].number } };
}

const num = z.union([z.coerce.number(), z.literal(""), z.null()]).optional();
const Note = z.object({
  id: z.uuid(),
  complaint: z.string().trim().min(1, "Enter the presenting complaint."),
  history: z.string(),
  examination: z.string(),
  diagnosis: z.string(),
  diagnosisCode: z.string(),
  plan: z.string(),
  followUpDate: z.string(),
  temperature: num,
  pulse: num,
  bpSystolic: num,
  bpDiastolic: num,
  respRate: num,
  spo2: num,
  weightKg: num,
  heightCm: num,
});

export async function saveConsultation(input: z.input<typeof Note>): Promise<ActionResult> {
  await requireStaff();
  const parsed = Note.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const n = (x: number | "" | null | undefined) => (x === "" || x === null || x === undefined ? null : x);
  const t = (x: string) => x.trim() || null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("consultations")
    .update({
      complaint: v.complaint,
      history: t(v.history),
      examination: t(v.examination),
      diagnosis: t(v.diagnosis),
      diagnosis_code: t(v.diagnosisCode),
      plan: t(v.plan),
      follow_up_date: /^\d{4}-\d{2}-\d{2}$/.test(v.followUpDate) ? v.followUpDate : null,
      temperature: n(v.temperature),
      pulse: n(v.pulse),
      bp_systolic: n(v.bpSystolic),
      bp_diastolic: n(v.bpDiastolic),
      resp_rate: n(v.respRate),
      spo2: n(v.spo2),
      weight_kg: n(v.weightKg),
      height_cm: n(v.heightCm),
    })
    .eq("id", v.id)
    .select("id");
  if (error) {
    if (error.code === "23514")
      return { ok: false, error: "One of the vital signs is outside the possible range. Check it." };
    return { ok: false, error: friendlyError(error) };
  }
  if (!data.length) return { ok: false, error: "Only doctors and nurses can edit an open consultation." };
  revalidatePath("/consultations", "layout");
  return { ok: true, data: null };
}

async function rpc(
  fn: () => PromiseLike<{ error: { code?: string; message?: string } | null }>,
): Promise<ActionResult> {
  await requireStaff();
  const { error } = await fn();
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

export async function closeConsultation(id: string) {
  const supabase = await createClient();
  return rpc(() => supabase.rpc("close_consultation", { p_consultation_id: id }));
}

export async function reopenConsultation(id: string) {
  const supabase = await createClient();
  return rpc(() => supabase.rpc("reopen_consultation", { p_consultation_id: id }));
}

export async function prescribe(
  consultationId: string,
  items: { drugId: number; quantity: number; instructions: string }[],
  notes: string,
) {
  const supabase = await createClient();
  return rpc(() =>
    supabase.rpc("create_prescription", {
      p_consultation_id: consultationId,
      p_items: items.map((i) => ({ drug_id: i.drugId, quantity: i.quantity, instructions: i.instructions })),
      p_notes: notes || undefined,
    }),
  );
}

export async function cancelPrescription(id: string, reason: string) {
  const supabase = await createClient();
  return rpc(() => supabase.rpc("cancel_prescription", { p_prescription_id: id, p_reason: reason }));
}

export async function orderLabsForConsultation(input: {
  consultationId: string;
  testIds: number[];
  notes?: string;
  payer: "patient" | "hmo";
  authCode?: string;
}): Promise<ActionResult<{ id: string; number: string }>> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("order_labs_for_consultation", {
    p_consultation_id: input.consultationId,
    p_test_ids: input.testIds,
    p_notes: input.notes || undefined,
    p_payer: input.payer,
    p_hmo_auth_code: input.authCode || undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: { id: data[0].order_id, number: data[0].number } };
}

export async function dispensePrescription(input: {
  prescriptionId: string;
  items: { drugId: number; quantity: number; instructions?: string }[];
  payer: "patient" | "hmo";
  authCode?: string;
}): Promise<ActionResult<{ invoiceId: string; number: string }>> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dispense_prescription", {
    p_prescription_id: input.prescriptionId,
    p_items: input.items.map((i) => ({ drug_id: i.drugId, quantity: i.quantity, instructions: i.instructions ?? "" })),
    p_payer: input.payer,
    p_hmo_auth_code: input.authCode || undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: { invoiceId: data[0].invoice_id, number: data[0].number } };
}
