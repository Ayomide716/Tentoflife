"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setPassword, type SetPasswordState } from "@/lib/actions/auth";

export function SetPasswordForm({ canCancel }: { canCancel: boolean }) {
  const [state, action, pending] = useActionState<SetPasswordState, FormData>(setPassword, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="password" className="flex items-baseline justify-between">
          New password
          <span className="text-xs font-normal text-muted-foreground">At least 10 characters</span>
        </Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          autoFocus
          required
          minLength={10}
          aria-invalid={!!state.error}
          className="h-10"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="confirm">Type it again</Label>
        <Input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={!!state.error}
          className="h-10"
        />
      </div>
      {state.error ? (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-[0.8125rem] text-destructive">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" className="h-10 w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : null}
        {pending ? "Saving…" : "Save password"}
      </Button>
      {canCancel ? (
        <Button asChild variant="ghost" className="h-10 w-full">
          <Link href="/">Cancel</Link>
        </Button>
      ) : null}
    </form>
  );
}
