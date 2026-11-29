import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export type StaffRole = Database["public"]["Enums"]["staff_role"];
export type Staff = { id: string; fullName: string; firstName: string; role: StaffRole; email: string | null };

export const ROLE_LABEL: Record<StaffRole, string> = {
  admin: "Administrator",
  doctor: "Doctor",
  nurse: "Nurse",
  front_desk: "Front desk",
  cashier: "Cashier",
  pharmacist: "Pharmacist",
  lab_scientist: "Lab scientist",
  accountant: "Accountant",
};

/**
 * The signed-in, active staff member for this request, or a redirect:
 * to /login when signed out, to /no-access when the login has no active staff record.
 */
export const requireStaff = cache(async (): Promise<Staff> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect("/login");

  const { data: staff } = await supabase
    .from("staff")
    .select("id, full_name, role, active")
    .eq("id", claims.sub)
    .maybeSingle();
  if (!staff || !staff.active) redirect("/no-access");

  return {
    id: staff.id,
    fullName: staff.full_name,
    firstName: staff.full_name.split(/\s+/)[0],
    role: staff.role,
    email: typeof claims.email === "string" ? claims.email : null,
  };
});
