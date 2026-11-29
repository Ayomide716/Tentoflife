"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { friendlyError, type ActionResult } from "@/lib/db-error";
import { createClient } from "@/lib/supabase/server";

function refresh() {
  revalidatePath("/pharmacy", "layout");
  revalidatePath("/");
}

const SupplierInput = z.object({
  id: z.number().optional(),
  name: z.string().trim().min(2, "Enter the supplier's name."),
  phone: z.string().trim(),
  email: z.string().trim(),
  address: z.string().trim(),
  active: z.boolean(),
});

export async function saveSupplier(input: z.input<typeof SupplierInput>): Promise<ActionResult<{ id: number }>> {
  await requireStaff();
  const parsed = SupplierInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { id, ...v } = parsed.data;
  const row = {
    name: v.name,
    phone: v.phone || null,
    email: v.email || null,
    address: v.address || null,
    active: v.active,
  };
  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("suppliers").update(row).eq("id", id).select("id").single()
    : await supabase.from("suppliers").insert(row).select("id").single();
  if (error) {
    if (error.code === "23505") return { ok: false, error: "A supplier with that name already exists." };
    if (error.message.includes("row-level security") || error.code === "PGRST116")
      return { ok: false, error: "Only pharmacists, accountants and administrators can manage suppliers." };
    return { ok: false, error: friendlyError(error) };
  }
  refresh();
  return { ok: true, data: { id: data.id } };
}

export async function createPurchaseOrder(input: {
  supplierId: number;
  items: { drugId: number; quantity: number; unitCost: number | null }[];
  notes?: string;
  expectedOn?: string;
}): Promise<ActionResult<{ id: string; number: string }>> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_purchase_order", {
    p_supplier_id: input.supplierId,
    p_items: input.items.map((i) => ({ drug_id: i.drugId, quantity: i.quantity, unit_cost: i.unitCost ?? "" })),
    p_notes: input.notes || undefined,
    p_expected_on: input.expectedOn || undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: { id: data[0].po_id, number: data[0].number } };
}

export async function setPurchaseOrderStatus(
  id: string,
  status: "ordered" | "cancelled" | "received",
): Promise<ActionResult> {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_purchase_order_status", { p_po_id: id, p_status: status });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

const Line = z.object({
  itemId: z.uuid(),
  batchNo: z.string().trim().min(1, "Enter the batch number."),
  expiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the expiry date."),
  quantity: z.coerce.number().int("Whole units only.").positive("Enter how many arrived."),
  unitCost: z.union([z.coerce.number().min(0), z.literal("")]).optional(),
});

export async function receiveLine(input: z.input<typeof Line>): Promise<ActionResult> {
  await requireStaff();
  const parsed = Line.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("receive_purchase_order_line", {
    p_item_id: v.itemId,
    p_batch_no: v.batchNo,
    p_expiry: v.expiry,
    p_quantity: v.quantity,
    p_unit_cost: v.unitCost === "" || v.unitCost === undefined ? undefined : v.unitCost,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}
