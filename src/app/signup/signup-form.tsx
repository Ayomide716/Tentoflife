"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { signUp, type SignUpState } from "@/lib/actions/auth";
import { ROLES } from "@/lib/roles";

export function SignUpForm() {
  const [state, action, pending] = useActionState<SignUpState, FormData>(signUp, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormField id="fullName" label="Full name">
        <Input
          id="fullName"
          name="fullName"
          autoComplete="name"
          autoFocus
          required
          defaultValue={state.values?.fullName}
          className="h-10"
        />
      </FormField>
      <FormField id="email" label="Work or personal email">
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          required
          defaultValue={state.values?.email}
          className="h-10"
        />
      </FormField>
      <FormField id="role" label="Your job" hint="The administrator confirms this">
        <Select name="role" defaultValue={state.values?.role || undefined}>
          <SelectTrigger id="role" className="h-10 w-full">
            <SelectValue placeholder="Choose" />
          </SelectTrigger>
          <SelectContent>
            {ROLES.filter((r) => r.value !== "admin").map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <FormField id="password" label="Password" hint="At least 10 characters">
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          className="h-10"
        />
      </FormField>
      <FormField id="confirm" label="Type it again">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required className="h-10" />
      </FormField>
      {state.error ? (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-[0.8125rem] text-destructive">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" className="h-10 w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : null}
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
