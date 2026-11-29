"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type SignInState = { error?: string; email?: string };

const SignIn = z.object({
  email: z.email("Enter the email address your administrator set up for you."),
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});

/** Only allow redirects back into this app. */
function safeNext(next: string | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = SignIn.safeParse(Object.fromEntries(formData));
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) {
    if (error.status === 400) return { error: "That email and password don't match. Check them and try again.", email };
    return { error: "Couldn't reach the server. Check your internet connection and try again.", email };
  }
  redirect(safeNext(parsed.data.next));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export type SetPasswordState = { error?: string };

const NewPassword = z
  .object({
    password: z.string().min(10, "Use at least 10 characters."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "The two passwords don't match.", path: ["confirm"] });

export async function setPassword(_prev: SetPasswordState, formData: FormData): Promise<SetPasswordState> {
  const parsed = NewPassword.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/login");

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    data: { must_change_password: false },
  });
  if (error) {
    if (error.code === "same_password") return { error: "Choose a password different from your temporary one." };
    if (error.code === "weak_password") return { error: "That password is too easy to guess. Try a longer one." };
    return { error: "Couldn't save your password. Check your connection and try again." };
  }
  // Refresh so the session no longer carries the "must change password" flag.
  await supabase.auth.refreshSession();
  redirect("/");
}

export type SignUpState = { error?: string; values?: { fullName: string; email: string; role: string } };

const SignUp = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(120),
    email: z.email("Enter a valid email address."),
    role: z.string(),
    password: z.string().min(10, "Use at least 10 characters for your password."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "The two passwords don't match.", path: ["confirm"] });

/** Creates a login with no access; an administrator approves it and chooses the role. */
export async function signUp(_prev: SignUpState, formData: FormData): Promise<SignUpState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { fullName: raw.fullName ?? "", email: raw.email ?? "", role: raw.role ?? "" };
  const parsed = SignUp.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const v = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: v.email.toLowerCase(),
    password: v.password,
    options: { data: { full_name: v.fullName, requested_role: v.role, self_signup: "true" } },
  });
  if (error) {
    if (error.code === "user_already_exists" || /already registered/i.test(error.message))
      return { error: "An account with that email already exists. Sign in instead.", values };
    if (error.code === "weak_password")
      return { error: "That password is too easy to guess. Try a longer one.", values };
    if (error.code === "over_request_rate_limit" || error.status === 429)
      return { error: "Too many attempts. Wait a few minutes and try again.", values };
    return { error: "Couldn't create the account. Check your connection and try again.", values };
  }
  // With email confirmation off, Supabase returns a session; an existing email returns a user with no identities.
  if (!data.session) return { error: "An account with that email already exists. Sign in instead.", values };
  redirect("/no-access");
}
