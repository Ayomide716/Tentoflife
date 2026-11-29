import "server-only";
import { getAdmin } from "@/lib/auth";
import type { StaffRole } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

export type StaffMember = {
  id: string;
  fullName: string;
  email: string;
  role: StaffRole;
  active: boolean;
  createdAt: string;
  lastSignInAt: string | null;
  awaitingFirstSignIn: boolean;
};

/** Everyone with a login, for administrators. Returns null for anyone else. */
export async function listStaff(): Promise<StaffMember[] | null> {
  if (!(await getAdmin())) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("staff_directory");
  if (error) throw new Error(`Couldn't load staff: ${error.message}`);
  return data.map((s) => ({
    id: s.id,
    fullName: s.full_name,
    email: s.email,
    role: s.role,
    active: s.active,
    createdAt: s.created_at,
    lastSignInAt: s.last_sign_in_at,
    awaitingFirstSignIn: s.must_change_password,
  }));
}
