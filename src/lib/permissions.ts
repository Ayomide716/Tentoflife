import type { StaffRole } from "@/lib/roles";

/** Mirrors the role checks in the database functions, so the UI only offers what will succeed. */
const RULES = {
  createBills: ["cashier", "accountant", "front_desk", "doctor", "nurse"],
  takePayments: ["cashier", "accountant"],
  voidAndRefund: ["accountant"],
  manageClaims: ["accountant", "cashier"],
  editPrices: ["accountant"],
  pharmacy: ["pharmacist"],
  orderLab: ["doctor", "nurse", "front_desk", "lab_scientist", "cashier"],
  collectSamples: ["lab_scientist", "nurse"],
  labResults: ["lab_scientist"],
  cancelLab: ["lab_scientist", "doctor"],
  wards: ["doctor", "nurse"],
  consult: ["doctor", "nurse"],
  prescribe: ["doctor"],
  closeConsult: ["doctor"],
  purchasing: ["pharmacist", "accountant"],
  reports: ["accountant"],
  finances: ["accountant"],
  recordExpenses: ["accountant", "cashier"],
  approveExpenses: ["accountant"],
  importPatients: ["front_desk"],
  registerPatients: ["admin", "doctor", "nurse", "front_desk", "cashier", "pharmacist", "lab_scientist", "accountant"],
} satisfies Record<string, StaffRole[]>;

export type Permission = keyof typeof RULES;

export function can(role: StaffRole, permission: Permission) {
  return role === "admin" || (RULES[permission] as StaffRole[]).includes(role);
}

export function permissionsFor(role: StaffRole) {
  return Object.fromEntries(Object.keys(RULES).map((k) => [k, can(role, k as Permission)])) as Record<
    Permission,
    boolean
  >;
}
