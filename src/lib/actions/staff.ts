"use server";

import { revalidatePath } from "next/cache";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { z } from "zod";
import { getAdmin } from "@/lib/auth";
import { ROLES } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

const ROLE_VALUES = ROLES.map((r) => r.value) as [string, ...string[]];

export type Credentials = { fullName: string; email: string; temporaryPassword: string };
export type StaffResult<T = null> = { ok: true; data: T } | { ok: false; error: string; field?: string };

const NOT_ADMIN = { ok: false as const, error: "Only administrators can manage staff." };

/** Calls the staff-admin Supabase function with the signed-in admin's session. */
async function callStaffAdmin(body: Record<string, unknown>): Promise<StaffResult<Credentials>> {
  const supabase = await createClient();
  const { data, error } = await supabase.functions.invoke<Credentials>("staff-admin", { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      return { ok: false, error: payload?.error ?? "Something went wrong. Try again." };
    }
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
  return { ok: true, data: data! };
}

const NewStaff = z.object({
  fullName: z.string().trim().min(2, "Enter the person's full name.").max(120),
  email: z.email("Enter a valid email address.").transform((e) => e.toLowerCase()),
  role: z.enum(ROLE_VALUES, { error: "Choose a role." }),
});

export async function addStaff(input: { fullName: string; email: string; role: string }) {
  if (!(await getAdmin())) return NOT_ADMIN;
  const parsed = NewStaff.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false as const, error: issue.message, field: String(issue.path[0]) };
  }
  const result = await callStaffAdmin({ action: "create", ...parsed.data });
  if (result.ok) revalidatePath("/settings/staff");
  return result;
}

export async function resetStaffPassword(userId: string) {
  if (!(await getAdmin())) return NOT_ADMIN;
  const result = await callStaffAdmin({ action: "reset_password", userId });
  if (result.ok) revalidatePath("/settings/staff");
  return result;
}

/** Database guards stop an admin demoting or deactivating themselves, or removing the last admin. */
function friendly(message: string) {
  if (/own role|own account|at least one active administrator/i.test(message)) return message;
  return "Couldn't save that change. Try again.";
}

export async function changeStaffRole(userId: string, role: string): Promise<StaffResult> {
  if (!(await getAdmin())) return NOT_ADMIN;
  if (!ROLE_VALUES.includes(role)) return { ok: false, error: "Choose a role." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("staff")
    .update({ role: role as (typeof ROLES)[number]["value"] })
    .eq("id", userId);
  if (error) return { ok: false, error: friendly(error.message) };
  revalidatePath("/settings/staff");
  return { ok: true, data: null };
}

export async function setStaffActive(userId: string, active: boolean): Promise<StaffResult> {
  if (!(await getAdmin())) return NOT_ADMIN;
  const supabase = await createClient();
  const { error } = await supabase.from("staff").update({ active }).eq("id", userId);
  if (error) return { ok: false, error: friendly(error.message) };
  revalidatePath("/settings/staff");
  return { ok: true, data: null };
}

export async function approveAccess(userId: string, role: string): Promise<StaffResult> {
  if (!(await getAdmin())) return NOT_ADMIN;
  if (!ROLE_VALUES.includes(role)) return { ok: false, error: "Choose a role." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_access_request", {
    p_user_id: userId,
    p_role: role as (typeof ROLES)[number]["value"],
  });
  if (error)
    return {
      ok: false,
      error: error.code === "P0001" || error.code === "42501" ? error.message : "Couldn't approve. Try again.",
    };
  revalidatePath("/settings/staff");
  revalidatePath("/");
  return { ok: true, data: null };
}

export async function declineAccess(userId: string): Promise<StaffResult> {
  if (!(await getAdmin())) return NOT_ADMIN;
  const supabase = await createClient();
  const { error } = await supabase.rpc("decline_access_request", { p_user_id: userId });
  if (error)
    return {
      ok: false,
      error: error.code === "P0001" || error.code === "42501" ? error.message : "Couldn't decline. Try again.",
    };
  revalidatePath("/settings/staff");
  revalidatePath("/");
  return { ok: true, data: null };
}
