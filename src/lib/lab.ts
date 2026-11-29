import "server-only";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type LabTest = {
  id: number;
  code: string;
  name: string;
  sample_type: string;
  result_type: "numeric" | "choice" | "text";
  unit: string | null;
  ref_low: number | null;
  ref_high: number | null;
  ref_text: string | null;
  critical_low: number | null;
  critical_high: number | null;
  choices: string[] | null;
  abnormal_choices: string[] | null;
  price: number;
  active: boolean;
};
export type LabStatus = "ordered" | "collected" | "resulted" | "released" | "cancelled";
export type LabOrderRow = {
  id: string;
  number: string;
  status: LabStatus;
  createdAt: string;
  patient: string;
  mrn: string;
  requestedBy: string | null;
  tests: string[];
  critical: number;
  abnormal: number;
};

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
function toTest(t: Record<string, unknown>): LabTest {
  return {
    ...(t as unknown as LabTest),
    ref_low: num(t.ref_low),
    ref_high: num(t.ref_high),
    critical_low: num(t.critical_low),
    critical_high: num(t.critical_high),
    price: Number(t.price),
  };
}

export async function listTests(includeInactive = false): Promise<LabTest[]> {
  await requireStaff();
  const supabase = await createClient();
  let q = supabase.from("lab_tests").select("*").order("name");
  if (!includeInactive) q = q.eq("active", true);
  const { data, error } = await q;
  if (error) throw new Error(`Couldn't load tests: ${error.message}`);
  return data.map(toTest);
}

export async function listLabOrders(
  opts: { status?: string; patientId?: string; limit?: number } = {},
): Promise<LabOrderRow[]> {
  await requireStaff();
  const supabase = await createClient();
  let q = supabase
    .from("lab_orders")
    .select(
      "id, number, status, created_at, requested_by, patient:patient_id(full_name, mrn), results:lab_results(flag, test:test_id(name))",
    )
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 200);
  if (opts.patientId) q = q.eq("patient_id", opts.patientId);
  if (opts.status && opts.status !== "all") q = q.eq("status", opts.status);
  const { data, error } = await q;
  if (error) throw new Error(`Couldn't load lab orders: ${error.message}`);
  return data.map((o) => {
    const results = o.results as unknown as { flag: string | null; test: { name: string } }[];
    const patient = o.patient as unknown as { full_name: string; mrn: string };
    return {
      id: o.id,
      number: o.number,
      status: o.status as LabStatus,
      createdAt: o.created_at,
      patient: patient.full_name,
      mrn: patient.mrn,
      requestedBy: o.requested_by,
      tests: results.map((r) => r.test.name),
      critical: results.filter((r) => r.flag === "critical").length,
      abnormal: results.filter((r) => r.flag && r.flag !== "normal" && r.flag !== "critical").length,
    };
  });
}

export async function getLabOrder(id: string) {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lab_orders")
    .select(
      "*, patient:patient_id(id, full_name, mrn, sex, date_of_birth, phone), collector:collected_by(full_name), releaser:released_by(full_name), results:lab_results(id, value_numeric, value_text, flag, entered_at, test:test_id(*), enterer:entered_by(full_name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Couldn't load this order: ${error.message}`);
  if (!data) return null;
  const results = (
    data.results as unknown as {
      id: string;
      value_numeric: number | null;
      value_text: string | null;
      flag: string | null;
      entered_at: string | null;
      test: Record<string, unknown>;
      enterer: { full_name: string } | null;
    }[]
  )
    .map((r) => ({
      id: r.id,
      value: r.value_numeric !== null ? String(Number(r.value_numeric)) : (r.value_text ?? ""),
      flag: r.flag as "normal" | "low" | "high" | "critical" | "abnormal" | null,
      enteredAt: r.entered_at,
      enteredBy: r.enterer?.full_name ?? null,
      test: toTest(r.test),
    }))
    .sort((a, b) => a.test.name.localeCompare(b.test.name));
  const patient = data.patient as unknown as {
    id: string;
    full_name: string;
    mrn: string;
    sex: string;
    date_of_birth: string | null;
    phone: string | null;
  };
  return {
    id: data.id,
    number: data.number,
    status: data.status as LabStatus,
    createdAt: data.created_at,
    requestedBy: data.requested_by,
    clinicalNotes: data.clinical_notes,
    invoiceId: data.invoice_id,
    collectedAt: data.collected_at,
    collectedBy: (data.collector as { full_name: string } | null)?.full_name ?? null,
    resultedAt: data.resulted_at,
    releasedAt: data.released_at,
    releasedBy: (data.releaser as { full_name: string } | null)?.full_name ?? null,
    cancelReason: data.cancel_reason,
    patient,
    results,
  };
}
export type LabOrderDetail = NonNullable<Awaited<ReturnType<typeof getLabOrder>>>;

export function refRange(t: LabTest) {
  if (t.result_type === "numeric") {
    if (t.ref_low !== null && t.ref_high !== null) return `${t.ref_low}–${t.ref_high}${t.unit ? ` ${t.unit}` : ""}`;
    if (t.ref_high !== null) return `< ${t.ref_high}${t.unit ? ` ${t.unit}` : ""}`;
    if (t.ref_low !== null) return `> ${t.ref_low}${t.unit ? ` ${t.unit}` : ""}`;
  }
  return t.ref_text ?? "";
}
