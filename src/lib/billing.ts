import "server-only";
import { requireStaff } from "@/lib/auth";
import { lagosDayRange } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export type InvoiceStatus = "unpaid" | "part_paid" | "paid" | "void" | "empty";
export type Invoice = {
  id: string;
  number: string;
  patient_id: string | null;
  patient_mrn: string | null;
  customer: string;
  payer: "patient" | "hmo";
  hmo_id: number | null;
  hmo_name: string | null;
  hmo_auth_code: string | null;
  claim_status: "unclaimed" | "claimed" | "paid" | null;
  source: "billing" | "pharmacy" | "laboratory" | "ward";
  voided_at: string | null;
  void_reason: string | null;
  created_at: string;
  total: number;
  paid: number;
  balance: number;
  status: InvoiceStatus;
};
export type InvoiceItem = { id: string; description: string; quantity: number; unit_price: number; amount: number };
export type Payment = {
  id: string;
  receipt_no: string;
  amount: number;
  method: "cash" | "transfer" | "pos" | "paystack" | "hmo";
  reference: string | null;
  received_at: string;
  received_by_name: string | null;
  refunded_at: string | null;
  refund_reason: string | null;
};
export type Service = { id: number; name: string; category: string; price: number; active: boolean };

export const METHOD_LABEL: Record<Payment["method"], string> = {
  cash: "Cash",
  transfer: "Transfer",
  pos: "POS",
  paystack: "Paystack",
  hmo: "HMO",
};
export const SOURCE_LABEL: Record<Invoice["source"], string> = {
  billing: "Billing",
  pharmacy: "Pharmacy",
  laboratory: "Laboratory",
  ward: "Ward",
};

const n = (v: unknown) => Number(v ?? 0);
function toInvoice(r: Record<string, unknown>): Invoice {
  return { ...(r as unknown as Invoice), total: n(r.total), paid: n(r.paid), balance: n(r.balance) };
}

export async function listInvoices(opts: { status?: string; patientId?: string; limit?: number } = {}) {
  await requireStaff();
  const supabase = await createClient();
  let q = supabase.from("invoice_overview").select("*").order("created_at", { ascending: false });
  if (opts.patientId) q = q.eq("patient_id", opts.patientId);
  if (opts.status === "owing") q = q.in("status", ["unpaid", "part_paid"]);
  else if (opts.status === "hmo") q = q.eq("payer", "hmo");
  else if (opts.status && opts.status !== "all") q = q.eq("status", opts.status);
  const { data, error } = await q.limit(opts.limit ?? 300);
  if (error) throw new Error(`Couldn't load bills: ${error.message}`);
  return data.map((r) => toInvoice(r));
}

export async function getInvoice(id: string) {
  await requireStaff();
  const supabase = await createClient();
  const [inv, items, pays] = await Promise.all([
    supabase.from("invoice_overview").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("invoice_items")
      .select("id, description, quantity, unit_price, amount")
      .eq("invoice_id", id)
      .order("created_at"),
    supabase
      .from("payments")
      .select(
        "id, receipt_no, amount, method, reference, received_at, refunded_at, refund_reason, staff:received_by(full_name)",
      )
      .eq("invoice_id", id)
      .order("received_at"),
  ]);
  if (inv.error || items.error || pays.error) throw new Error("Couldn't load this bill.");
  if (!inv.data) return null;
  return {
    invoice: toInvoice(inv.data),
    items: items.data.map((i) => ({
      ...i,
      quantity: n(i.quantity),
      unit_price: n(i.unit_price),
      amount: n(i.amount),
    })) as InvoiceItem[],
    payments: pays.data.map((p) => ({
      id: p.id,
      receipt_no: p.receipt_no,
      amount: n(p.amount),
      method: p.method,
      reference: p.reference,
      received_at: p.received_at,
      refunded_at: p.refunded_at,
      refund_reason: p.refund_reason,
      received_by_name: (p.staff as { full_name: string } | null)?.full_name ?? null,
    })) as Payment[],
  };
}

export async function listServices(includeInactive = false): Promise<Service[]> {
  await requireStaff();
  const supabase = await createClient();
  let q = supabase.from("services").select("id, name, category, price, active").order("category").order("name");
  if (!includeInactive) q = q.eq("active", true);
  const { data, error } = await q;
  if (error) throw new Error(`Couldn't load the price list: ${error.message}`);
  return data.map((s) => ({ ...s, price: n(s.price) }));
}

export async function paymentsForDay(ymd: string) {
  await requireStaff();
  const { start, end } = lagosDayRange(ymd);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payments")
    .select(
      "id, receipt_no, amount, method, reference, received_at, refunded_at, staff:received_by(full_name), invoice:invoice_id(number, patient:patient_id(full_name, mrn), customer_name)",
    )
    .gte("received_at", start)
    .lt("received_at", end)
    .order("received_at");
  if (error) throw new Error(`Couldn't load payments: ${error.message}`);
  return data.map((p) => {
    const inv = p.invoice as {
      number: string;
      customer_name: string | null;
      patient: { full_name: string; mrn: string } | null;
    } | null;
    return {
      id: p.id,
      receiptNo: p.receipt_no,
      amount: n(p.amount),
      method: p.method as Payment["method"],
      reference: p.reference,
      receivedAt: p.received_at,
      refunded: !!p.refunded_at,
      cashier: (p.staff as { full_name: string } | null)?.full_name ?? "Unknown",
      invoiceNumber: inv?.number ?? "",
      customer: inv?.patient?.full_name ?? inv?.customer_name ?? "",
    };
  });
}

export async function hmoInvoices(hmoId: number | null, month: string) {
  await requireStaff();
  const start = new Date(`${month}-01T00:00:00+01:00`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const supabase = await createClient();
  let q = supabase
    .from("invoice_overview")
    .select("*")
    .eq("payer", "hmo")
    .is("voided_at", null)
    .gte("created_at", start.toISOString())
    .lt("created_at", end.toISOString())
    .order("created_at");
  if (hmoId) q = q.eq("hmo_id", hmoId);
  const { data, error } = await q;
  if (error) throw new Error(`Couldn't load HMO bills: ${error.message}`);
  return data.map((r) => toInvoice(r)).filter((i) => i.total > 0);
}

export async function getHospital() {
  const supabase = await createClient();
  const { data } = await supabase.from("hospital_settings").select("*").maybeSingle();
  return (
    data ?? {
      name: "Tent of Life",
      address: null,
      phone: null,
      email: null,
      receipt_footer: null,
      id: true,
      updated_at: "",
    }
  );
}
