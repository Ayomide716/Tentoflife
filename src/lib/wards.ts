import "server-only";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type BoardBed = {
  id: number;
  label: string;
  admission: { id: string; number: string; patient: string; mrn: string; admittedAt: string; reason: string } | null;
};
export type BoardWard = { id: number; name: string; dailyRate: number; beds: BoardBed[] };

export async function getBoard(): Promise<BoardWard[]> {
  await requireStaff();
  const supabase = await createClient();
  const [wards, admissions] = await Promise.all([
    supabase
      .from("wards")
      .select("id, name, daily_rate, sort, beds(id, label, active)")
      .eq("active", true)
      .order("sort"),
    supabase
      .from("admissions")
      .select("id, number, bed_id, admitted_at, reason, patient:patient_id(full_name, mrn)")
      .eq("status", "admitted"),
  ]);
  if (wards.error || admissions.error) throw new Error("Couldn't load the ward board.");
  const byBed = new Map(
    admissions.data.map((a) => {
      const p = a.patient as unknown as { full_name: string; mrn: string };
      return [
        a.bed_id,
        { id: a.id, number: a.number, patient: p.full_name, mrn: p.mrn, admittedAt: a.admitted_at, reason: a.reason },
      ];
    }),
  );
  return wards.data.map((w) => ({
    id: w.id,
    name: w.name,
    dailyRate: Number(w.daily_rate),
    beds: (w.beds as { id: number; label: string; active: boolean }[])
      .filter((b) => b.active)
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
      .map((b) => ({ id: b.id, label: b.label, admission: byBed.get(b.id) ?? null })),
  }));
}

export async function getAdmission(id: string) {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("admissions")
    .select(
      "*, patient:patient_id(id, full_name, mrn, sex, date_of_birth, phone, allergies, blood_group, genotype, next_of_kin_name, next_of_kin_phone), bed:bed_id(label, ward:ward_id(name, daily_rate)), admitter:admitted_by(full_name), discharger:discharged_by(full_name), stays:bed_stays(started_at, ended_at, bed:bed_id(label, ward:ward_id(name, daily_rate))), notes:ward_notes(*, recorder:recorded_by(full_name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Couldn't load this admission: ${error.message}`);
  if (!data) return null;
  type Ward = { name: string; daily_rate: number };
  const bed = data.bed as unknown as { label: string; ward: Ward };
  const notes = (data.notes as unknown as (Record<string, unknown> & { recorder: { full_name: string } | null })[])
    .map((n) => ({
      id: n.id as string,
      kind: n.kind as "note" | "vitals" | "medication",
      temperature: n.temperature === null ? null : Number(n.temperature),
      pulse: n.pulse as number | null,
      bpSystolic: n.bp_systolic as number | null,
      bpDiastolic: n.bp_diastolic as number | null,
      respRate: n.resp_rate as number | null,
      spo2: n.spo2 as number | null,
      medication: n.medication as string | null,
      dose: n.dose as string | null,
      note: n.note as string | null,
      recordedAt: n.recorded_at as string,
      recordedBy: n.recorder?.full_name ?? null,
    }))
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  const stays = (
    data.stays as unknown as { started_at: string; ended_at: string | null; bed: { label: string; ward: Ward } }[]
  )
    .map((s) => ({
      startedAt: s.started_at,
      endedAt: s.ended_at,
      bed: s.bed.label,
      ward: s.bed.ward.name,
      rate: Number(s.bed.ward.daily_rate),
    }))
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  return {
    id: data.id,
    number: data.number,
    status: data.status as "admitted" | "discharged",
    reason: data.reason,
    attendingDoctor: data.attending_doctor,
    admittedAt: data.admitted_at,
    admittedBy: (data.admitter as { full_name: string } | null)?.full_name ?? null,
    dischargedAt: data.discharged_at,
    dischargedBy: (data.discharger as { full_name: string } | null)?.full_name ?? null,
    outcome: data.discharge_outcome,
    summary: data.discharge_summary,
    invoiceId: data.invoice_id,
    bed: bed.label,
    ward: bed.ward.name,
    patient: data.patient as unknown as {
      id: string;
      full_name: string;
      mrn: string;
      sex: string;
      date_of_birth: string | null;
      phone: string | null;
      allergies: string[];
      blood_group: string | null;
      genotype: string | null;
      next_of_kin_name: string | null;
      next_of_kin_phone: string | null;
    },
    stays,
    notes,
  };
}
export type AdmissionDetail = NonNullable<Awaited<ReturnType<typeof getAdmission>>>;

export async function listAdmissions(patientId: string) {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("admissions")
    .select("id, number, status, reason, admitted_at, discharged_at, bed:bed_id(label, ward:ward_id(name))")
    .eq("patient_id", patientId)
    .order("admitted_at", { ascending: false });
  if (error) throw new Error(`Couldn't load admissions: ${error.message}`);
  return data.map((a) => {
    const bed = a.bed as unknown as { label: string; ward: { name: string } };
    return {
      id: a.id,
      number: a.number,
      status: a.status,
      reason: a.reason,
      admittedAt: a.admitted_at,
      dischargedAt: a.discharged_at,
      bed: bed.label,
      ward: bed.ward.name,
    };
  });
}
