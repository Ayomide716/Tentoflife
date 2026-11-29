"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { friendlyError, type ActionResult } from "@/lib/db-error";
import { createClient } from "@/lib/supabase/server";

export type BillItemInput = { serviceId?: number; description?: string; quantity: number; unitPrice?: number };

function toJson(items: BillItemInput[]) {
  return items.map((i) =>
    i.serviceId
      ? { service_id: i.serviceId, quantity: i.quantity }
      : { description: i.description, quantity: i.quantity, unit_price: i.unitPrice },
  );
}

function refresh() {
  revalidatePath("/billing", "layout");
  revalidatePath("/patients", "layout");
  revalidatePath("/");
}

export async function createBill(input: {
  patientId: string;
  payer: "patient" | "hmo";
  authCode?: string;
  items: BillItemInput[];
}): Promise<ActionResult<{ id: string }>> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_invoice", {
    p_patient_id: input.patientId,
    p_items: toJson(input.items),
    p_payer: input.payer,
    p_hmo_auth_code: input.authCode ?? undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: { id: data } };
}

export async function addBillItems(invoiceId: string, items: BillItemInput[]): Promise<ActionResult> {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_invoice_items", { p_invoice_id: invoiceId, p_items: toJson(items) });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

const Payment = z.object({
  invoiceId: z.uuid(),
  amount: z.coerce.number().positive("Enter an amount above zero."),
  method: z.enum(["cash", "transfer", "pos", "paystack", "hmo"]),
  reference: z.string().trim().optional(),
});

export async function takePayment(
  input: z.input<typeof Payment>,
): Promise<ActionResult<{ receiptNo: string; paymentId: string }>> {
  await requireStaff();
  const parsed = Payment.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_payment", {
    p_invoice_id: parsed.data.invoiceId,
    p_amount: parsed.data.amount,
    p_method: parsed.data.method,
    p_reference: parsed.data.reference || undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  const row = data[0];
  return { ok: true, data: { receiptNo: row.receipt_no, paymentId: row.payment_id } };
}

export async function voidBill(invoiceId: string, reason: string): Promise<ActionResult> {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("void_invoice", { p_invoice_id: invoiceId, p_reason: reason });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

export async function refundPayment(paymentId: string, reason: string): Promise<ActionResult> {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("refund_payment", { p_payment_id: paymentId, p_reason: reason });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

export async function setClaimStatus(
  invoiceIds: string[],
  status: "unclaimed" | "claimed" | "paid",
): Promise<ActionResult<number>> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_claim_status", { p_invoice_ids: invoiceIds, p_status: status });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data };
}

const ServiceInput = z.object({
  id: z.number().optional(),
  name: z.string().trim().min(2, "Enter a name."),
  category: z.enum([
    "registration",
    "consultation",
    "procedure",
    "imaging",
    "nursing",
    "laboratory",
    "pharmacy",
    "ward",
    "other",
  ]),
  price: z.coerce.number().min(0, "Enter a price."),
  active: z.boolean(),
});

export async function saveService(input: z.input<typeof ServiceInput>): Promise<ActionResult> {
  await requireStaff();
  const parsed = ServiceInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { id, ...row } = parsed.data;
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("services").update(row).eq("id", id)
    : await supabase.from("services").insert(row);
  if (error) {
    if (error.code === "42501" || error.message.includes("row-level security"))
      return { ok: false, error: "Only accountants and administrators can change prices." };
    return { ok: false, error: friendlyError(error) };
  }
  revalidatePath("/billing/prices");
  return { ok: true, data: null };
}
