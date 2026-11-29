"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { friendlyError, type ActionResult } from "@/lib/db-error";
import { getDrugDetail } from "@/lib/pharmacy";
import { createClient } from "@/lib/supabase/server";

function refresh() {
  revalidatePath("/pharmacy", "layout");
  revalidatePath("/billing", "layout");
  revalidatePath("/patients", "layout");
  revalidatePath("/");
}

export async function dispenseDrugs(input: {
  patientId: string | null;
  customerName?: string;
  prescriber?: string;
  payer: "patient" | "hmo";
  authCode?: string;
  items: { drugId: number; quantity: number; instructions?: string }[];
}): Promise<ActionResult<{ invoiceId: string; number: string }>> {
  await requireStaff();
  if (!input.patientId && !input.customerName?.trim())
    return { ok: false, error: "Choose a patient, or enter the walk-in customer's name." };
  if (input.items.length === 0) return { ok: false, error: "Add at least one drug." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("dispense", {
    // A walk-in sale has no patient; the database accepts null here.
    p_patient_id: input.patientId as string,
    p_customer_name: input.customerName ?? "",
    p_prescriber: input.prescriber ?? "",
    p_items: input.items.map((i) => ({ drug_id: i.drugId, quantity: i.quantity, instructions: i.instructions ?? "" })),
    p_payer: input.payer,
    p_hmo_auth_code: input.authCode || undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: { invoiceId: data[0].invoice_id, number: data[0].number } };
}

const Receive = z.object({
  drugId: z.number(),
  batchNo: z.string().trim().min(1, "Enter the batch number."),
  expiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the expiry date."),
  quantity: z.coerce.number().int("Whole units only.").positive("Enter a quantity above zero."),
  costPrice: z.coerce.number().min(0).optional(),
  supplier: z.string().trim().optional(),
});

export async function receiveStock(input: z.input<typeof Receive>): Promise<ActionResult> {
  await requireStaff();
  const parsed = Receive.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("receive_stock", {
    p_drug_id: v.drugId,
    p_batch_no: v.batchNo,
    p_expiry: v.expiry,
    p_quantity: v.quantity,
    p_cost_price: v.costPrice,
    p_supplier: v.supplier,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

export async function adjustStock(input: {
  batchId: string;
  change: number;
  reason: "adjust" | "expire" | "return";
  note: string;
}): Promise<ActionResult> {
  await requireStaff();
  if (!Number.isInteger(input.change) || input.change === 0)
    return { ok: false, error: "Enter a whole number to add or remove." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("adjust_stock", {
    p_batch_id: input.batchId,
    p_change: input.change,
    p_reason: input.reason,
    p_note: input.note,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

const Drug = z.object({
  id: z.number().optional(),
  name: z.string().trim().min(2, "Enter the drug name."),
  strength: z.string().trim().optional(),
  form: z.enum([
    "tablet",
    "capsule",
    "syrup",
    "suspension",
    "injection",
    "infusion",
    "cream",
    "drops",
    "inhaler",
    "suppository",
    "other",
  ]),
  unit: z.string().trim().min(1, "Enter the unit it's sold in (tab, bottle, vial…)."),
  sellingPrice: z.coerce.number().min(0, "Enter the selling price."),
  reorderLevel: z.coerce.number().int().min(0),
  active: z.boolean(),
});

export async function saveDrug(input: z.input<typeof Drug>): Promise<ActionResult> {
  await requireStaff();
  const parsed = Drug.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const row = {
    name: v.name,
    strength: v.strength || null,
    form: v.form,
    unit: v.unit,
    selling_price: v.sellingPrice,
    reorder_level: v.reorderLevel,
    active: v.active,
  };
  const supabase = await createClient();
  const { error } = v.id
    ? await supabase.from("drugs").update(row).eq("id", v.id)
    : await supabase.from("drugs").insert(row);
  if (error) {
    if (error.message.includes("row-level security"))
      return { ok: false, error: "Only pharmacists and administrators can edit drugs." };
    if (error.code === "23505")
      return { ok: false, error: "That drug, strength and form is already in the catalogue." };
    return { ok: false, error: friendlyError(error) };
  }
  refresh();
  return { ok: true, data: null };
}

export async function loadDrugDetail(id: number) {
  return getDrugDetail(id);
}
