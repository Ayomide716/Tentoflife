// staff-admin: the only place that holds Supabase's admin key.
// Administrators call it (through the app's server) to create staff logins and
// reset passwords. Every request is checked: the caller must be an active admin.
import { createClient } from "npm:@supabase/supabase-js@2";

const ROLES = ["admin", "doctor", "nurse", "front_desk", "cashier", "pharmacist", "lab_scientist", "accountant"];
const SAFE = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o, 1/l/i

function tempPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = Array.from(bytes, (b) => SAFE[b % SAFE.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function adminKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
  return keys.default ?? Object.values(keys)[0];
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, adminKey(), { auth: { persistSession: false, autoRefreshToken: false } });

  // Who is calling?
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who, error: whoError } = await admin.auth.getUser(token);
  if (whoError || !who.user) return json({ error: "Sign in again to continue." }, 401);
  const { data: caller } = await admin.from("staff").select("id, role, active").eq("id", who.user.id).maybeSingle();
  if (!caller || !caller.active || caller.role !== "admin") {
    return json({ error: "Only administrators can manage staff." }, 403);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request." }, 400);
  }

  if (body.action === "create") {
    const fullName = String(body.fullName ?? "")
      .trim()
      .replace(/\s+/g, " ");
    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    const role = String(body.role ?? "");
    if (fullName.length < 2 || fullName.length > 120) return json({ error: "Enter the person's full name." }, 400);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
    if (!ROLES.includes(role)) return json({ error: "Choose a role." }, 400);

    const password = tempPassword();
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, must_change_password: true },
    });
    if (createError || !created.user) {
      const exists = /already|registered|exists/i.test(createError?.message ?? "");
      return json(
        {
          error: exists ? "Someone with that email already has an account." : "Couldn't create the account. Try again.",
        },
        exists ? 409 : 500,
      );
    }

    const { error: staffError } = await admin
      .from("staff")
      .insert({ id: created.user.id, full_name: fullName, email, role });
    if (staffError) {
      await admin.auth.admin.deleteUser(created.user.id);
      return json({ error: "Couldn't save the staff record. Try again." }, 500);
    }
    await admin.from("audit_log").insert({
      actor: caller.id,
      action: "INSERT",
      table_name: "auth.users",
      record_id: created.user.id,
      changes: { event: "staff account created", email, role },
    });
    return json({ id: created.user.id, email, fullName, temporaryPassword: password });
  }

  if (body.action === "reset_password") {
    const userId = String(body.userId ?? "");
    if (userId === caller.id) return json({ error: "Change your own password from your account menu." }, 400);
    const { data: target } = await admin.from("staff").select("id, email, full_name").eq("id", userId).maybeSingle();
    if (!target) return json({ error: "That staff member wasn't found." }, 404);

    const password = tempPassword();
    const { error } = await admin.auth.admin.updateUserById(userId, {
      password,
      user_metadata: { full_name: target.full_name, must_change_password: true },
    });
    if (error) return json({ error: "Couldn't reset the password. Try again." }, 500);
    await admin.from("audit_log").insert({
      actor: caller.id,
      action: "UPDATE",
      table_name: "auth.users",
      record_id: userId,
      changes: { event: "password reset by administrator" },
    });
    return json({ id: userId, email: target.email, fullName: target.full_name, temporaryPassword: password });
  }

  return json({ error: "Unknown action." }, 400);
});
