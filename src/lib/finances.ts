import "server-only";
import { requireStaff } from "@/lib/auth";
import type { ACCOUNT_KIND } from "@/lib/finance-kinds";
import { createClient } from "@/lib/supabase/server";

export type Account = {
  id: number;
  name: string;
  kind: keyof typeof ACCOUNT_KIND;
  receivesMethod: string | null;
  openingBalance: number;
  openedOn: string;
  active: boolean;
  balance: number;
};
export type Category = { id: number; name: string; active: boolean };
export type Expense = {
  id: string;
  number: string;
  spentOn: string;
  category: string;
  categoryId: number;
  description: string;
  amount: number;
  account: string;
  payee: string | null;
  reference: string | null;
  hasReceipt: boolean;
  status: "pending" | "approved" | "rejected";
  rejectReason: string | null;
  createdBy: string | null;
  createdById: string | null;
  decidedBy: string | null;
  createdAt: string;
};
export type Movement = { onDate: string; at: string | null; kind: string; amount: number; description: string };

export async function listAccounts(): Promise<Account[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.from("account_balances").select("*").order("sort").order("name");
  if (error) throw new Error(`Couldn't load accounts: ${error.message}`);
  return data.map((a) => ({
    id: a.id!,
    name: a.name!,
    kind: a.kind as Account["kind"],
    receivesMethod: a.receives_method,
    openingBalance: Number(a.opening_balance),
    openedOn: a.opened_on!,
    active: a.active!,
    balance: Number(a.balance),
  }));
}

export async function listCategories(): Promise<Category[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.from("expense_categories").select("id, name, active").order("name");
  if (error) throw new Error(`Couldn't load categories: ${error.message}`);
  return data;
}

export async function listExpenses(opts: { status?: string; from?: string; to?: string } = {}): Promise<Expense[]> {
  await requireStaff();
  const supabase = await createClient();
  let q = supabase
    .from("expenses")
    .select(
      "id, number, spent_on, category_id, description, amount, payee, reference, receipt_path, status, reject_reason, created_by, created_at, category:category_id(name), account:account_id(name), creator:created_by(full_name), decider:decided_by(full_name)",
    )
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(500);
  if (opts.status && opts.status !== "all") q = q.eq("status", opts.status);
  if (opts.from) q = q.gte("spent_on", opts.from);
  if (opts.to) q = q.lte("spent_on", opts.to);
  const { data, error } = await q;
  if (error) throw new Error(`Couldn't load expenses: ${error.message}`);
  return data.map((e) => ({
    id: e.id,
    number: e.number,
    spentOn: e.spent_on,
    categoryId: e.category_id,
    category: (e.category as unknown as { name: string }).name,
    description: e.description,
    amount: Number(e.amount),
    account: (e.account as unknown as { name: string }).name,
    payee: e.payee,
    reference: e.reference,
    hasReceipt: !!e.receipt_path,
    status: e.status as Expense["status"],
    rejectReason: e.reject_reason,
    createdBy: (e.creator as { full_name: string } | null)?.full_name ?? null,
    createdById: e.created_by,
    decidedBy: (e.decider as { full_name: string } | null)?.full_name ?? null,
    createdAt: e.created_at,
  }));
}

/** An account's book for a period: the balance brought forward, then every movement in date order. */
export async function getAccountBook(account: Account, from: string, to: string) {
  await requireStaff();
  const supabase = await createClient();
  const start = from < account.openedOn ? account.openedOn : from;
  const [before, rows] = await Promise.all([
    supabase
      .from("account_movements")
      .select("amount")
      .eq("account_id", account.id)
      .gte("on_date", account.openedOn)
      .lt("on_date", start),
    supabase
      .from("account_movements")
      .select("on_date, at, kind, amount, description")
      .eq("account_id", account.id)
      .gte("on_date", start)
      .lte("on_date", to)
      .order("on_date")
      .order("at"),
  ]);
  if (before.error || rows.error) throw new Error("Couldn't load the account book.");
  const broughtForward = account.openingBalance + before.data.reduce((t, r) => t + Number(r.amount), 0);
  return {
    broughtForward,
    movements: rows.data.map((r) => ({
      onDate: r.on_date!,
      at: r.at,
      kind: r.kind!,
      amount: Number(r.amount),
      description: r.description!,
    })) as Movement[],
  };
}

export type FinanceSummary = {
  period: { from: string; to: string };
  patient_income: number;
  other_income: number;
  expenses: number;
  income_by_source: Record<string, number>;
  other_income_items: { name: string; amount: number }[];
  expenses_by_category: { name: string; amount: number }[];
  by_month: { month: string; income: number; expenses: number }[];
  pending_expenses: { count: number; amount: number };
};

export async function getFinanceSummary(from: string, to: string): Promise<FinanceSummary | { error: string }> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("finance_summary", { p_from: from, p_to: to });
  if (error)
    return {
      error:
        error.code === "42501" || error.code === "P0001" ? error.message : "Couldn't build the summary. Try again.",
    };
  return data as unknown as FinanceSummary;
}
