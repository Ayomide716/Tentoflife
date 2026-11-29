import type { Database } from "@/lib/supabase/database.types";

export type StaffRole = Database["public"]["Enums"]["staff_role"];

export const ROLES: { value: StaffRole; label: string; description: string }[] = [
  { value: "admin", label: "Administrator", description: "Everything, including staff, settings and the audit log" },
  { value: "doctor", label: "Doctor", description: "Patients, and consultations when they ship" },
  { value: "nurse", label: "Nurse", description: "Patients and wards" },
  { value: "front_desk", label: "Front desk", description: "Registering and finding patients" },
  { value: "cashier", label: "Cashier", description: "Patients and billing" },
  { value: "pharmacist", label: "Pharmacist", description: "Patients and pharmacy" },
  { value: "lab_scientist", label: "Lab scientist", description: "Patients and laboratory" },
  { value: "accountant", label: "Accountant", description: "Billing and reports" },
];

export const ROLE_LABEL = Object.fromEntries(ROLES.map((r) => [r.value, r.label])) as Record<StaffRole, string>;
