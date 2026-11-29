import "server-only";
import { requireStaff } from "@/lib/auth";
import { ageFrom } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export type ConsultationRow = {
  id: string;
  number: string;
  status: "open" | "closed";
  complaint: string;
  diagnosis: string | null;
  createdAt: string;
  patient: string;
  mrn: string;
  doctor: string | null;
};

export async function listConsultations(
  opts: { status?: string; patientId?: string; limit?: number } = {},
): Promise<ConsultationRow[]> {
  await requireStaff();
  const supabase = await createClient();
  let q = supabase
    .from("consultations")
    .select(
      "id, number, status, complaint, diagnosis, created_at, patient:patient_id(full_name, mrn), doctor:doctor_id(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 200);
  if (opts.status && opts.status !== "all") q = q.eq("status", opts.status);
  if (opts.patientId) q = q.eq("patient_id", opts.patientId);
  const { data, error } = await q;
  if (error) throw new Error(`Couldn't load consultations: ${error.message}`);
  return data.map((c) => {
    const p = c.patient as unknown as { full_name: string; mrn: string };
    return {
      id: c.id,
      number: c.number,
      status: c.status as "open" | "closed",
      complaint: c.complaint,
      diagnosis: c.diagnosis,
      createdAt: c.created_at,
      patient: p.full_name,
      mrn: p.mrn,
      doctor: (c.doctor as { full_name: string } | null)?.full_name ?? null,
    };
  });
}

export async function getConsultation(id: string) {
  await requireStaff();
  const supabase = await createClient();
  const { data: c, error } = await supabase
    .from("consultations")
    .select(
      "*, patient:patient_id(id, full_name, mrn, sex, date_of_birth, allergies, blood_group, genotype, hmos(name)), doctor:doctor_id(full_name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Couldn't load this consultation: ${error.message}`);
  if (!c) return null;
  const [labs, rxs, previous] = await Promise.all([
    supabase
      .from("lab_orders")
      .select(
        "id, number, status, created_at, results:lab_results(value_numeric, value_text, flag, test:test_id(name, unit))",
      )
      .eq("consultation_id", id)
      .order("created_at"),
    supabase
      .from("prescriptions")
      .select(
        "id, status, notes, cancel_reason, created_at, items:prescription_items(id, quantity, instructions, drug:drug_id(id, name, strength, unit))",
      )
      .eq("consultation_id", id)
      .order("created_at"),
    supabase
      .from("consultations")
      .select("id, number, created_at, diagnosis, complaint")
      .eq("patient_id", c.patient_id)
      .neq("id", id)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);
  if (labs.error || rxs.error || previous.error) throw new Error("Couldn't load this consultation.");
  const p = c.patient as unknown as {
    id: string;
    full_name: string;
    mrn: string;
    sex: string;
    date_of_birth: string | null;
    allergies: string[];
    blood_group: string | null;
    genotype: string | null;
    hmos: { name: string } | null;
  };
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    id: c.id,
    number: c.number,
    status: c.status as "open" | "closed",
    createdAt: c.created_at,
    closedAt: c.closed_at,
    doctor: (c.doctor as { full_name: string } | null)?.full_name ?? null,
    invoiceId: c.invoice_id,
    note: {
      complaint: c.complaint,
      history: c.history ?? "",
      examination: c.examination ?? "",
      diagnosis: c.diagnosis ?? "",
      diagnosisCode: c.diagnosis_code ?? "",
      plan: c.plan ?? "",
      followUpDate: c.follow_up_date ?? "",
      temperature: num(c.temperature),
      pulse: c.pulse,
      bpSystolic: c.bp_systolic,
      bpDiastolic: c.bp_diastolic,
      respRate: c.resp_rate,
      spo2: c.spo2,
      weightKg: num(c.weight_kg),
      heightCm: num(c.height_cm),
    },
    patient: {
      id: p.id,
      name: p.full_name,
      mrn: p.mrn,
      sex: p.sex as "F" | "M",
      age: p.date_of_birth ? ageFrom(p.date_of_birth, new Date()) : null,
      allergies: p.allergies ?? [],
      bloodGroup: p.blood_group,
      genotype: p.genotype,
      hmo: p.hmos?.name ?? null,
    },
    labs: labs.data.map((o) => ({
      id: o.id,
      number: o.number,
      status: o.status,
      createdAt: o.created_at,
      results: (
        o.results as unknown as {
          value_numeric: number | null;
          value_text: string | null;
          flag: string | null;
          test: { name: string; unit: string | null };
        }[]
      ).map((r) => ({
        test: r.test.name,
        value:
          r.value_numeric !== null
            ? `${Number(r.value_numeric)}${r.test.unit ? ` ${r.test.unit}` : ""}`
            : (r.value_text ?? ""),
        flag: r.flag,
      })),
    })),
    prescriptions: rxs.data.map((r) => ({
      id: r.id,
      status: r.status as "pending" | "dispensed" | "cancelled",
      notes: r.notes,
      cancelReason: r.cancel_reason,
      createdAt: r.created_at,
      items: (
        r.items as unknown as {
          id: string;
          quantity: number;
          instructions: string | null;
          drug: { id: number; name: string; strength: string | null; unit: string };
        }[]
      ).map((i) => ({
        id: i.id,
        quantity: i.quantity,
        instructions: i.instructions,
        drugId: i.drug.id,
        drug: [i.drug.name, i.drug.strength].filter(Boolean).join(" "),
        unit: i.drug.unit,
      })),
    })),
    previous: previous.data.map((x) => ({
      id: x.id,
      number: x.number,
      createdAt: x.created_at,
      diagnosis: x.diagnosis,
      complaint: x.complaint,
    })),
  };
}
export type ConsultationDetail = NonNullable<Awaited<ReturnType<typeof getConsultation>>>;

export async function listPendingPrescriptions() {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("prescriptions")
    .select(
      "id, created_at, notes, patient:patient_id(id, full_name, mrn, sex, date_of_birth, phone, allergies, hmos(name)), doctor:prescribed_by(full_name), consultation:consultation_id(number, diagnosis), items:prescription_items(quantity, instructions, drug:drug_id(id, name, strength, unit))",
    )
    .eq("status", "pending")
    .order("created_at");
  if (error) throw new Error(`Couldn't load prescriptions: ${error.message}`);
  const now = new Date();
  return data.map((r) => {
    const p = r.patient as unknown as {
      id: string;
      full_name: string;
      mrn: string;
      sex: string;
      date_of_birth: string | null;
      phone: string | null;
      allergies: string[];
      hmos: { name: string } | null;
    };
    const con = r.consultation as { number: string; diagnosis: string | null } | null;
    return {
      id: r.id,
      createdAt: r.created_at,
      notes: r.notes,
      doctor: (r.doctor as { full_name: string } | null)?.full_name ?? null,
      consultation: con?.number ?? null,
      diagnosis: con?.diagnosis ?? null,
      patient: {
        id: p.id,
        mrn: p.mrn,
        name: p.full_name,
        phone: p.phone,
        sex: (p.sex === "M" ? "M" : "F") as "F" | "M",
        age: p.date_of_birth ? ageFrom(p.date_of_birth, now) : null,
        hmo: p.hmos?.name ?? null,
        allergies: p.allergies ?? [],
      },
      items: (
        r.items as unknown as {
          quantity: number;
          instructions: string | null;
          drug: { id: number; name: string; strength: string | null; unit: string };
        }[]
      ).map((i) => ({ drugId: i.drug.id, quantity: i.quantity, instructions: i.instructions ?? "" })),
    };
  });
}
export type PendingPrescription = Awaited<ReturnType<typeof listPendingPrescriptions>>[number];
