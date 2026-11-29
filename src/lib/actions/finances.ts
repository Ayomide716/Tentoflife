"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { friendlyError, type ActionResult } from "@/lib/db-error";
import { createClient } from "@/lib/supabase/server";

function refresh() {
  revalidatePath("/finances", "layout");
}

const Expense = z.object({
  spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date."),
  categoryId: z.coerce.number().int().positive("Choose a category."),
  description: z.string().trim().min(2, "Describe what the money was spent on."),
  amount: z.coerce.number().positive("Enter an amount above zero."),
  accountId: z.coerce.number().int().positive("Choose where the money came from."),
  payee: z.string().trim().optional(),
  reference: z.string().trim().optional(),
});

export async function recordExpense(
  input: z.input<typeof Expense>,
): Promise<ActionResult<{ id: string; number: string }>> {
  await requireStaff();
  const parsed = Expense.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_expense", {
    p_spent_on: v.spentOn,
    p_category_id: v.categoryId,
    p_description: v.description,
    p_amount: v.amount,
    p_account_id: v.accountId,
    p_payee: v.payee || undefined,
    p_reference: v.reference || undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: { id: data[0].expense_id, number: data[0].number } };
}

export async function attachReceipt(expenseId: string, path: string): Promise<ActionResult> {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("attach_expense_receipt", { p_expense_id: expenseId, p_path: path });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

export async function receiptUrl(expenseId: string): Promise<ActionResult<string>> {
  await requireStaff();
  const supabase = await createClient();
  const { data: e } = await supabase.from("expenses").select("receipt_path").eq("id", expenseId).maybeSingle();
  if (!e?.receipt_path) return { ok: false, error: "No receipt attached." };
  const { data, error } = await supabase.storage.from("expense-receipts").createSignedUrl(e.receipt_path, 300);
  if (error || !data) return { ok: false, error: "Couldn't open the receipt." };
  return { ok: true, data: data.signedUrl };
}

export async function decideExpense(id: string, approve: boolean, reason?: string): Promise<ActionResult> {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_expense", {
    p_expense_id: id,
    p_approve: approve,
    p_reason: reason || undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

export async function recordTransfer(input: {
  from: number;
  to: number;
  amount: number;
  on: string;
  note: string;
}): Promise<ActionResult> {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_transfer", {
    p_from: input.from,
    p_to: input.to,
    p_amount: input.amount,
    p_on: input.on,
    p_note: input.note || undefined,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

export async function recordOtherIncome(input: {
  accountId: number;
  amount: number;
  on: string;
  description: string;
}): Promise<ActionResult> {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_other_income", {
    p_account_id: input.accountId,
    p_amount: input.amount,
    p_on: input.on,
    p_description: input.description,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  refresh();
  return { ok: true, data: null };
}

const AccountInput = z.object({
  id: z.number().optional(),
  name: z.string().trim().min(2, "Enter a name."),
  kind: z.enum(["cash", "petty_cash", "bank", "pos", "online"]),
  openingBalance: z.coerce.number(),
  openedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date of the opening balance."),
  active: z.boolean(),
});

export async function saveAccount(input: z.input<typeof AccountInput>): Promise<ActionResult> {
  await requireStaff();
  const parsed = AccountInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { id, ...v } = parsed.data;
  const row = {
    name: v.name,
    kind: v.kind,
    opening_balance: v.openingBalance,
    opened_on: v.openedOn,
    active: v.active,
  };
  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("finance_accounts").update(row).eq("id", id).select("id")
    : await supabase.from("finance_accounts").insert(row).select("id");
  if (error)
    return {
      ok: false,
      error: error.code === "23505" ? "An account with that name already exists." : friendlyError(error),
    };
  if (!data?.length) return { ok: false, error: "Only accountants and administrators can manage accounts." };
  refresh();
  return { ok: true, data: null };
}

export async function saveCategory(input: { id?: number; name: string; active: boolean }): Promise<ActionResult> {
  await requireStaff();
  const name = input.name.trim();
  if (name.length < 2) return { ok: false, error: "Enter a name." };
  const supabase = await createClient();
  const { data, error } = input.id
    ? await supabase.from("expense_categories").update({ name, active: input.active }).eq("id", input.id).select("id")
    : await supabase.from("expense_categories").insert({ name, active: input.active }).select("id");
  if (error)
    return { ok: false, error: error.code === "23505" ? "That category already exists." : friendlyError(error) };
  if (!data?.length) return { ok: false, error: "Only accountants and administrators can manage categories." };
  refresh();
  return { ok: true, data: null };
}
