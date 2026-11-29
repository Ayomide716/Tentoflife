import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { StaffRole } from "@/lib/roles";

export { ROLE_LABEL, type StaffRole } from "@/lib/roles";

export type Staff = {
  id: string;
  fullName: string;
  firstName: string;
  role: StaffRole;
  email: string | null;
};

/** The signed-in user's claims, or null. Does not check staff status. */
export const getClaims = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ?? null;
});

export function mustChangePassword(claims: Awaited<ReturnType<typeof getClaims>>) {
  const meta = claims?.user_metadata as { must_change_password?: boolean } | undefined;
  return meta?.must_change_password === true;
}

/**
 * The signed-in, active staff member for this request, or a redirect:
 * to /login when signed out, to /set-password while a temporary password is
 * still in use, and to /no-access when the login has no active staff record.
 */
export const requireStaff = cache(async (): Promise<Staff> => {
  const claims = await getClaims();
  if (!claims) redirect("/login");
  if (mustChangePassword(claims)) redirect("/set-password");

  const supabase = await createClient();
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

/** Like requireStaff, but returns null for anyone who isn't an administrator. */
export async function getAdmin(): Promise<Staff | null> {
  const staff = await requireStaff();
  return staff.role === "admin" ? staff : null;
}
