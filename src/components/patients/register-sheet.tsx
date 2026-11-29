"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { registerPatient } from "@/lib/actions/patients";

const DRAFT_KEY = "tol:register-draft";
const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const GENOTYPES = ["AA", "AS", "AC", "SS", "SC"];
const UNKNOWN = "unknown";

type Draft = {
  firstName: string;
  lastName: string;
  sex: string;
  dob: string;
  phone: string;
  coverage: string;
  enrolleeId: string;
  bloodGroup: string;
  genotype: string;
  allergies: string;
  nokName: string;
  nokPhone: string;
  consent: string;
};
const EMPTY: Draft = {
  firstName: "",
  lastName: "",
  sex: "",
  dob: "",
  phone: "",
  coverage: "self",
  enrolleeId: "",
  bloodGroup: UNKNOWN,
  genotype: UNKNOWN,
  allergies: "",
  nokName: "",
  nokPhone: "",
  consent: "",
};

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
  hmos,
  onOpenChange,
  onRegistered,
}: {
  open: boolean;
  hmos: { id: number; name: string }[];
  onOpenChange: (open: boolean) => void;
  onRegistered: (mrn: string) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        {open ? <RegisterForm hmos={hmos} onCancel={() => onOpenChange(false)} onRegistered={onRegistered} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function RegisterForm({
  hmos,
  onCancel,
  onRegistered,
}: {
  hmos: { id: number; name: string }[];
  onCancel: () => void;
  onRegistered: (mrn: string) => void;
}) {
  // Mounted only while the sheet is open, so an unfinished registration
  // (power cuts and interruptions happen) is restored on every open.
  const [draft, setDraft] = React.useState<Draft>(readDraft);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const update = (key: keyof Draft, value: string) => {
    setDraft((d) => {
      const next = { ...d, [key]: value };
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    startTransition(async () => {
      const payload = {
        ...draft,
        bloodGroup: draft.bloodGroup === UNKNOWN ? "" : draft.bloodGroup,
        genotype: draft.genotype === UNKNOWN ? "" : draft.genotype,
      };
      const result = await registerPatient(payload).catch(() => null);
      if (!result) {
        setFormError("Couldn't reach the server. Your draft is saved; try again when you're back online.");
        return;
      }
      if (!result.ok) {
        setErrors(result.errors);
        setFormError(result.formError ?? null);
        return;
      }
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {}
      toast.success(`${result.name} registered as ${result.mrn}`);
      onRegistered(result.mrn);
    });
  };

  const err = (k: keyof Draft) => errors[k] || undefined;

  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold tracking-[-0.01em]">Register patient</SheetTitle>
        <SheetDescription>An MRN is assigned when you save. Your draft is kept if you close this.</SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        <div className="grid grid-cols-2 gap-3">
          <FieldRow id="firstName" label="First name" error={err("firstName")}>
            <Input
              id="firstName"
              autoComplete="off"
              autoFocus
              value={draft.firstName}
              onChange={(e) => update("firstName", e.target.value)}
              aria-invalid={!!err("firstName")}
            />
          </FieldRow>
          <FieldRow id="lastName" label="Surname" error={err("lastName")}>
            <Input
              id="lastName"
              autoComplete="off"
              value={draft.lastName}
              onChange={(e) => update("lastName", e.target.value)}
              aria-invalid={!!err("lastName")}
            />
          </FieldRow>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FieldRow id="sex" label="Sex" error={err("sex")}>
            <Select value={draft.sex} onValueChange={(v) => update("sex", v)}>
              <SelectTrigger id="sex" className="w-full" aria-invalid={!!err("sex")}>
                <SelectValue placeholder="Choose" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="F">Female</SelectItem>
                <SelectItem value="M">Male</SelectItem>
              </SelectContent>
            </Select>
          </FieldRow>
          <FieldRow id="dob" label="Date of birth" hint="Optional" error={err("dob")}>
            <Input id="dob" type="date" value={draft.dob} onChange={(e) => update("dob", e.target.value)} />
          </FieldRow>
        </div>
        <FieldRow id="phone" label="Phone number" hint="Optional" error={err("phone")}>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            placeholder="0803 123 4567"
            value={draft.phone}
            onChange={(e) => update("phone", e.target.value)}
            aria-invalid={!!err("phone")}
          />
        </FieldRow>
        <div className="grid grid-cols-2 gap-3">
          <FieldRow id="coverage" label="Coverage">
            <Select value={draft.coverage} onValueChange={(v) => update("coverage", v)}>
              <SelectTrigger id="coverage" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="self">Self-pay</SelectItem>
                {hmos.map((h) => (
                  <SelectItem key={h.id} value={String(h.id)}>
                    {h.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FieldRow>
          {draft.coverage !== "self" ? (
            <FieldRow id="enrolleeId" label="Enrollee ID" error={err("enrolleeId")}>
              <Input
                id="enrolleeId"
                className="font-mono"
                value={draft.enrolleeId}
                onChange={(e) => update("enrolleeId", e.target.value)}
                aria-invalid={!!err("enrolleeId")}
              />
            </FieldRow>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FieldRow id="bloodGroup" label="Blood group">
            <Select value={draft.bloodGroup} onValueChange={(v) => update("bloodGroup", v)}>
              <SelectTrigger id="bloodGroup" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UNKNOWN}>Not known</SelectItem>
                {BLOOD.map((b) => (
                  <SelectItem key={b} value={b}>
                    {b}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FieldRow>
          <FieldRow id="genotype" label="Genotype">
            <Select value={draft.genotype} onValueChange={(v) => update("genotype", v)}>
              <SelectTrigger id="genotype" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UNKNOWN}>Not known</SelectItem>
                {GENOTYPES.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FieldRow>
        </div>
        <FieldRow id="allergies" label="Allergies" hint="Separate with commas">
          <Input
            id="allergies"
            placeholder="e.g. Penicillin, groundnuts"
            value={draft.allergies}
            onChange={(e) => update("allergies", e.target.value)}
          />
        </FieldRow>
        <div className="grid grid-cols-2 gap-3">
          <FieldRow id="nokName" label="Next of kin" hint="Optional">
            <Input id="nokName" value={draft.nokName} onChange={(e) => update("nokName", e.target.value)} />
          </FieldRow>
          <FieldRow id="nokPhone" label="Their phone" error={err("nokPhone")}>
            <Input
              id="nokPhone"
              type="tel"
              inputMode="tel"
              value={draft.nokPhone}
              onChange={(e) => update("nokPhone", e.target.value)}
              aria-invalid={!!err("nokPhone")}
            />
          </FieldRow>
        </div>
        <div className="space-y-1.5 rounded-md border bg-muted/40 p-3">
          <div className="flex items-start gap-2.5">
            <Checkbox
              id="consent"
              checked={draft.consent === "yes"}
              onCheckedChange={(c) => update("consent", c === true ? "yes" : "")}
              aria-invalid={!!err("consent")}
              className="mt-0.5"
            />
            <Label htmlFor="consent" className="leading-snug font-normal">
              The patient agrees to Tent of Life storing their personal and medical information to provide their care.
            </Label>
          </div>
          {err("consent") ? (
            <p className="text-[0.8125rem] text-destructive" role="alert">
              {err("consent")}
            </p>
          ) : null}
        </div>
        {formError ? (
          <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-[0.8125rem] text-destructive">
            {formError}
          </p>
        ) : null}
      </div>

      <SheetFooter className="flex-row justify-end gap-2 border-t p-5">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          {pending ? "Saving…" : "Register patient"}
        </Button>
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
    <div className="min-w-0 space-y-1.5">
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
