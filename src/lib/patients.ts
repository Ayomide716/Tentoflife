import "server-only";
import { requireStaff } from "@/lib/auth";
import { ageFrom, formatDate, formatRelativeDay } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

export type PatientRow = {
  id: string;
  mrn: string;
  name: string;
  sex: "F" | "M";
  age: number | null;
  dobLabel: string | null;
  phone: string | null;
  phoneDigits: string | null;
  coverage: { kind: "self" } | { kind: "hmo"; name: string; enrolleeId: string | null };
  bloodGroup: string | null;
  genotype: string | null;
  allergies: string[];
  nextOfKin: { name: string; phone: string | null } | null;
  registeredAt: string;
  registeredLabel: string;
};

const COLUMNS =
  "id, mrn, full_name, sex, date_of_birth, phone, hmo_enrollee_id, blood_group, genotype, allergies, next_of_kin_name, next_of_kin_phone, created_at, hmos(name)";

type Raw = {
  id: string;
  mrn: string;
  full_name: string | null;
  sex: string;
  date_of_birth: string | null;
  phone: string | null;
  hmo_enrollee_id: string | null;
  blood_group: string | null;
  genotype: string | null;
  allergies: string[];
  next_of_kin_name: string | null;
  next_of_kin_phone: string | null;
  created_at: string;
  hmos: { name: string } | null;
};

function toRow(p: Raw, now: Date): PatientRow {
  return {
    id: p.id,
    mrn: p.mrn,
    name: p.full_name ?? "",
    sex: p.sex === "M" ? "M" : "F",
    age: p.date_of_birth ? ageFrom(p.date_of_birth, now) : null,
    dobLabel: p.date_of_birth ? formatDate(p.date_of_birth) : null,
    phone: formatPhone(p.phone),
    phoneDigits: p.phone,
    coverage: p.hmos ? { kind: "hmo", name: p.hmos.name, enrolleeId: p.hmo_enrollee_id } : { kind: "self" },
    bloodGroup: p.blood_group,
    genotype: p.genotype,
    allergies: p.allergies ?? [],
    nextOfKin: p.next_of_kin_name ? { name: p.next_of_kin_name, phone: formatPhone(p.next_of_kin_phone) } : null,
    registeredAt: p.created_at,
    registeredLabel: formatRelativeDay(p.created_at, now),
  };
}

/** The most recently registered patients (up to 1,000), newest first. */
export async function listPatients(): Promise<PatientRow[]> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patients")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .limit(1000)
    .overrideTypes<Raw[], { merge: false }>();
  if (error) throw new Error(`Couldn't load patients: ${error.message}`);
  const now = new Date();
  return data.map((p) => toRow(p, now));
}

export async function listHmos() {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.from("hmos").select("id, name").eq("active", true).order("name");
  if (error) throw new Error(`Couldn't load HMOs: ${error.message}`);
  return data;
}

/** Search by name, MRN or phone digits. */
export async function searchPatientsQuery(q: string, limit = 8): Promise<PatientRow[]> {
  await requireStaff();
  const query = q.trim();
  if (!query) return [];
  const supabase = await createClient();
  const digits = query.replace(/\D/g, "");
  const safe = query.replace(/[%_,()*\\]/g, " ");
  const filters = [`full_name.ilike.%${safe}%`, `mrn.ilike.%${safe}%`];
  if (digits.length >= 3) filters.push(`phone.like.%${digits}%`);
  const { data, error } = await supabase
    .from("patients")
    .select(COLUMNS)
    .or(filters.join(","))
    .order("created_at", { ascending: false })
    .limit(limit)
    .overrideTypes<Raw[], { merge: false }>();
  if (error) throw new Error(`Search failed: ${error.message}`);
  const now = new Date();
  return data.map((p) => toRow(p, now));
}

export type PatientRecord = PatientRow & {
  firstName: string;
  lastName: string;
  dob: string | null;
  email: string | null;
  address: string | null;
  hmoId: number | null;
  consentGivenAt: string | null;
};

export async function getPatientByMrn(mrn: string): Promise<PatientRecord | null> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patients")
    .select(`${COLUMNS}, first_name, last_name, email, address, hmo_id, consent_given_at`)
    .eq("mrn", mrn)
    .maybeSingle()
    .overrideTypes<
      Raw & {
        first_name: string;
        last_name: string;
        email: string | null;
        address: string | null;
        hmo_id: number | null;
        consent_given_at: string | null;
      },
      { merge: false }
    >();
  if (error) throw new Error(`Couldn't load this patient: ${error.message}`);
  if (!data) return null;
  return {
    ...toRow(data, new Date()),
    firstName: data.first_name,
    lastName: data.last_name,
    dob: data.date_of_birth,
    email: data.email,
    address: data.address,
    hmoId: data.hmo_id,
    consentGivenAt: data.consent_given_at,
  };
}
