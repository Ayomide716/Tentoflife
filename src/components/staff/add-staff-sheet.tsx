"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { addStaff, type Credentials } from "@/lib/actions/staff";
import { ROLES } from "@/lib/roles";
import { cn } from "@/lib/utils";

export function AddStaffSheet({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (credentials: Credentials) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        {open ? <AddStaffForm onCancel={() => onOpenChange(false)} onCreated={onCreated} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function AddStaffForm({ onCancel, onCreated }: { onCancel: () => void; onCreated: (c: Credentials) => void }) {
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState("");
  const [error, setError] = React.useState<{ message: string; field?: string } | null>(null);
  const [pending, startTransition] = React.useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await addStaff({ fullName, email, role }).catch(() => null);
      if (!result) return setError({ message: "Couldn't reach the server. Check your connection and try again." });
      if (!result.ok)
        return setError({
          message: result.error,
          field: "field" in result ? (result.field as string | undefined) : undefined,
        });
      onCreated(result.data);
    });
  };

  const fieldError = (f: string) => (error?.field === f ? error.message : undefined);

  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold tracking-[-0.01em]">Add staff member</SheetTitle>
        <SheetDescription>
          They&apos;ll get a temporary password from you, and choose their own the first time they sign in.
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        <div className="space-y-1.5">
          <Label htmlFor="fullName">Full name</Label>
          <Input
            id="fullName"
            autoFocus
            autoComplete="off"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={!!fieldError("fullName")}
          />
          {fieldError("fullName") ? <FieldError>{fieldError("fullName")}</FieldError> : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email" className="flex items-baseline justify-between">
            Email
            <span className="text-xs font-normal text-muted-foreground">They sign in with this</span>
          </Label>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!fieldError("email")}
          />
          {fieldError("email") ? <FieldError>{fieldError("email")}</FieldError> : null}
        </div>
        <fieldset className="space-y-1.5">
          <legend className="mb-1.5 text-sm font-medium">Role</legend>
          <div role="radiogroup" aria-label="Role" className="divide-y overflow-hidden rounded-md border">
            {ROLES.map((r) => {
              const checked = role === r.value;
              return (
                <label
                  key={r.value}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 px-3 py-2.5 transition-colors hover:bg-muted/60",
                    checked && "bg-accent hover:bg-accent",
                  )}
                >
                  <input
                    type="radio"
                    name="role"
                    value={r.value}
                    checked={checked}
                    onChange={() => setRole(r.value)}
                    className="mt-1 size-4 accent-[var(--brand-blue)]"
                  />
                  <span className="min-w-0">
                    <span className="block font-medium">{r.label}</span>
                    <span className="block text-[0.8125rem] text-muted-foreground">{r.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {fieldError("role") ? <FieldError>{fieldError("role")}</FieldError> : null}
        </fieldset>
        {error && !error.field ? (
          <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-[0.8125rem] text-destructive">
            {error.message}
          </p>
        ) : null}
      </div>

      <SheetFooter className="flex-row justify-end gap-2 border-t p-5">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </SheetFooter>
    </form>
  );
}

function FieldError({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[0.8125rem] text-destructive" role="alert">
      {children}
    </p>
  );
}
