"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const HMOS = ["Hygeia HMO", "AXA Mansard", "Reliance HMO", "Leadway Health", "NHIA"];
const DRAFT_KEY = "tol:register-draft";

type Draft = {
  firstName: string;
  lastName: string;
  sex: string;
  dob: string;
  phone: string;
  coverage: string;
  enrolleeId: string;
};
const EMPTY: Draft = { firstName: "", lastName: "", sex: "", dob: "", phone: "", coverage: "self", enrolleeId: "" };

function readDraft(): Draft {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function RegisterSheet({
  open,
  onOpenChange,
  nextMrn,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nextMrn: string;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        {open ? <RegisterForm onDone={() => onOpenChange(false)} nextMrn={nextMrn} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function RegisterForm({ onDone, nextMrn }: { onDone: () => void; nextMrn: string }) {
  // Mounted only while the sheet is open, so an unfinished registration
  // (power cuts and interruptions happen) is restored on every open.
  const [draft, setDraft] = React.useState<Draft>(readDraft);
  const [errors, setErrors] = React.useState<Partial<Record<keyof Draft, string>>>({});

  const update = (key: keyof Draft, value: string) => {
    setDraft((d) => {
      const next = { ...d, [key]: value };
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!draft.firstName.trim()) next.firstName = "Enter a first name.";
    if (!draft.lastName.trim()) next.lastName = "Enter a surname.";
    if (!draft.sex) next.sex = "Choose a sex.";
    if (!/^0[789]\d{9}$/.test(draft.phone.replace(/\s/g, "")))
      next.phone = "Enter an 11-digit Nigerian number, like 0803 123 4567.";
    if (draft.coverage !== "self" && !draft.enrolleeId.trim()) next.enrolleeId = "Enter the HMO enrollee ID.";
    setErrors(next);
    if (Object.keys(next).length) return;
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {}
    toast.success(`${draft.firstName} ${draft.lastName} would be registered as ${nextMrn}`, {
      description: "Demo only: nothing is saved until the database is connected.",
    });
    onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="flex h-full flex-col">
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold tracking-[-0.01em]">Register patient</SheetTitle>
        <SheetDescription>
          Will be assigned <span className="font-mono text-foreground">{nextMrn}</span>. Your draft is kept if you close
          this.
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        <div className="grid grid-cols-2 gap-3">
          <FieldRow id="firstName" label="First name" error={errors.firstName}>
            <Input
              id="firstName"
              autoComplete="off"
              autoFocus
              value={draft.firstName}
              onChange={(e) => update("firstName", e.target.value)}
              aria-invalid={!!errors.firstName}
            />
          </FieldRow>
          <FieldRow id="lastName" label="Surname" error={errors.lastName}>
            <Input
              id="lastName"
              autoComplete="off"
              value={draft.lastName}
              onChange={(e) => update("lastName", e.target.value)}
              aria-invalid={!!errors.lastName}
            />
          </FieldRow>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FieldRow id="sex" label="Sex" error={errors.sex}>
            <Select value={draft.sex} onValueChange={(v) => update("sex", v)}>
              <SelectTrigger id="sex" className="w-full" aria-invalid={!!errors.sex}>
                <SelectValue placeholder="Choose" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="F">Female</SelectItem>
                <SelectItem value="M">Male</SelectItem>
              </SelectContent>
            </Select>
          </FieldRow>
          <FieldRow id="dob" label="Date of birth" hint="Optional">
            <Input id="dob" type="date" value={draft.dob} onChange={(e) => update("dob", e.target.value)} />
          </FieldRow>
        </div>
        <FieldRow id="phone" label="Phone number" error={errors.phone}>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            placeholder="0803 123 4567"
            value={draft.phone}
            onChange={(e) => update("phone", e.target.value)}
            aria-invalid={!!errors.phone}
          />
        </FieldRow>
        <FieldRow id="coverage" label="Coverage">
          <Select value={draft.coverage} onValueChange={(v) => update("coverage", v)}>
            <SelectTrigger id="coverage" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="self">Self-pay</SelectItem>
              {HMOS.map((h) => (
                <SelectItem key={h} value={h}>
                  {h}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FieldRow>
        {draft.coverage !== "self" ? (
          <FieldRow id="enrolleeId" label="Enrollee ID" error={errors.enrolleeId}>
            <Input
              id="enrolleeId"
              className="font-mono"
              value={draft.enrolleeId}
              onChange={(e) => update("enrolleeId", e.target.value)}
              aria-invalid={!!errors.enrolleeId}
            />
          </FieldRow>
        ) : null}
      </div>

      <SheetFooter className="flex-row justify-end gap-2 border-t p-5">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">Register patient</Button>
      </SheetFooter>
    </form>
  );
}

function FieldRow({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="flex items-baseline justify-between font-medium">
        {label}
        {hint ? <span className="text-xs font-normal text-muted-foreground">{hint}</span> : null}
      </Label>
      {children}
      {error ? (
        <p className="text-[0.8125rem] text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
