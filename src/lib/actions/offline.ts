"use server";

import { requireStaff } from "@/lib/auth";
import { ageFrom } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

/** The small lookup list kept on the device for offline use: no clinical notes, results or money. */
export async function getOfflineIndex() {
  await requireStaff();
  const supabase = await createClient();
  // The API returns at most 1,000 rows per request, so page through.
  type Row = {
    id: string;
    mrn: string;
    full_name: string | null;
    phone: string | null;
    sex: string;
    date_of_birth: string | null;
    allergies: string[];
    hmos: { name: string } | null;
  };
  const rows: Row[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const { data, error } = await supabase
      .from("patients")
      .select("id, mrn, full_name, phone, sex, date_of_birth, allergies, hmos(name)")
      .order("mrn")
      .range(from, from + 999)
      .overrideTypes<Row[], { merge: false }>();
    if (error) throw new Error("Couldn't refresh the offline list.");
    rows.push(...data);
    if (data.length < 1000) break;
  }
  const patients = { data: rows, error: null };
  const [admissions, hmos] = await Promise.all([
    supabase
      .from("admissions")
      .select("id, bed:bed_id(label, ward:ward_id(name)), patient:patient_id(full_name, mrn, allergies)")
      .eq("status", "admitted"),
    supabase.from("hmos").select("id, name").eq("active", true).order("name"),
  ]);
  if (patients.error || admissions.error || hmos.error) throw new Error("Couldn't refresh the offline list.");
  const now = new Date();
  return {
    at: now.toISOString(),
    hmos: hmos.data,
    patients: patients.data.map((p) => ({
      id: p.id,
      mrn: p.mrn,
      name: p.full_name ?? "",
      phone: formatPhone(p.phone),
      sex: (p.sex === "M" ? "M" : "F") as "F" | "M",
      age: p.date_of_birth ? ageFrom(p.date_of_birth, now) : null,
      hmo: (p.hmos as { name: string } | null)?.name ?? null,
      allergies: p.allergies ?? [],
    })),
    admissions: admissions.data.map((a) => {
      const bed = a.bed as unknown as { label: string; ward: { name: string } };
      const pt = a.patient as unknown as { full_name: string; mrn: string; allergies: string[] };
      return {
        id: a.id,
        patient: pt.full_name,
        mrn: pt.mrn,
        ward: bed.ward.name,
        bed: bed.label,
        allergies: pt.allergies ?? [],
      };
    }),
  };
}
