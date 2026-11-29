import "server-only";
import type { PickedPatient } from "@/components/patient-picker";
import { searchPatientsQuery } from "@/lib/patients";

/** Resolve ?patient=TOL-000123 into a picker value, for "New bill / Order test / Admit" from a patient's record. */
export async function pickedPatientFromMrn(mrn: string | undefined | null): Promise<PickedPatient | null> {
  if (!mrn) return null;
  const rows = await searchPatientsQuery(mrn, 3);
  const p = rows.find((r) => r.mrn === mrn);
  if (!p) return null;
  return {
    id: p.id,
    mrn: p.mrn,
    name: p.name,
    phone: p.phone,
    sex: p.sex,
    age: p.age,
    hmo: p.coverage.kind === "hmo" ? p.coverage.name : null,
    allergies: p.allergies,
  };
}
