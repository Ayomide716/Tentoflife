"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { friendlyError, type ActionResult } from "@/lib/db-error";
import { createClient } from "@/lib/supabase/server";

function refresh() {
  revalidatePath("/laboratory", "layout");
  revalidatePath("/billing", "layout");
  revalidatePath("/patients", "layout");
  revalidatePath("/");
}

export async function orderTests(input: {
  patientId: string;
  testIds: number[];
  requestedBy: string;
  notes?: string;
  payer: "patient" | "hmo";
  authCode?: string;
}): Promise<ActionResult<{ id: string; number: string }>> {
  await requireStaff();
  if (!input.testIds.length) return { ok: false, error: "Choose at least one test." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_lab_order", {
    p_patient_id: input.patientId,
    p_test_ids: input.testIds,
    p_requested_by: input.requestedBy,
    p_clinical_notes: input.notes || undefined,
    p_payer: input.payer,
    p_hmo_auth_code: input.authCode || undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: { id: data[0].order_id, number: data[0].number } };
}

async function call(
  fn: () => PromiseLike<{ error: { code?: string; message?: string } | null }>,
): Promise<ActionResult> {
  await requireStaff();
  const { error } = await fn();
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

export async function collectSample(orderId: string) {
  const supabase = await createClient();
  return call(() => supabase.rpc("collect_lab_sample", { p_order_id: orderId }));
}

export async function saveResults(orderId: string, results: { testId: number; value: string; flag?: string }[]) {
  const supabase = await createClient();
  return call(() =>
    supabase.rpc("enter_lab_results", {
      p_order_id: orderId,
      p_results: results.map((r) => ({ test_id: r.testId, value: r.value, flag: r.flag ?? "" })),
    }),
  );
}

export async function releaseResults(orderId: string) {
  const supabase = await createClient();
  return call(() => supabase.rpc("release_lab_order", { p_order_id: orderId }));
}

export async function cancelOrder(orderId: string, reason: string) {
  const supabase = await createClient();
  return call(() => supabase.rpc("cancel_lab_order", { p_order_id: orderId, p_reason: reason }));
}

const Test = z.object({
  id: z.number(),
  price: z.coerce.number().min(0, "Enter a price."),
  refLow: z.union([z.coerce.number(), z.literal("")]).optional(),
  refHigh: z.union([z.coerce.number(), z.literal("")]).optional(),
  criticalLow: z.union([z.coerce.number(), z.literal("")]).optional(),
  criticalHigh: z.union([z.coerce.number(), z.literal("")]).optional(),
  active: z.boolean(),
});

export async function saveTest(input: z.input<typeof Test>): Promise<ActionResult> {
  await requireStaff();
  const parsed = Test.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const n = (x: number | "" | undefined) => (x === "" || x === undefined ? null : x);
  const supabase = await createClient();
  const { error } = await supabase
    .from("lab_tests")
    .update({
      price: v.price,
      ref_low: n(v.refLow),
      ref_high: n(v.refHigh),
      critical_low: n(v.criticalLow),
      critical_high: n(v.criticalHigh),
      active: v.active,
    })
    .eq("id", v.id);
  if (error) {
    if (error.message.includes("row-level security"))
      return { ok: false, error: "Only lab scientists and administrators can edit tests." };
    return { ok: false, error: friendlyError(error) };
  }
  revalidatePath("/laboratory/tests");
  return { ok: true, data: null };
}
