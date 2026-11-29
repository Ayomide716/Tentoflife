"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { updatePatient } from "@/lib/actions/patients";
import type { PatientRecord } from "@/lib/patients";

const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const GENOTYPES = ["AA", "AS", "AC", "SS", "SC"];
const NONE = "unknown";

export function EditPatientSheet({
  open,
  onOpenChange,
  patient,
  hmos,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  patient: PatientRecord;
  hmos: { id: number; name: string }[];
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        {open ? <EditForm patient={patient} hmos={hmos} onDone={() => onOpenChange(false)} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function EditForm({
  patient: p,
  hmos,
  onDone,
}: {
  patient: PatientRecord;
  hmos: { id: number; name: string }[];
  onDone: () => void;
}) {
  const [v, setV] = React.useState({
    firstName: p.firstName,
    lastName: p.lastName,
    sex: p.sex,
    dob: p.dob ?? "",
    phone: p.phone ?? "",
    email: p.email ?? "",
    address: p.address ?? "",
    coverage: p.hmoId ? String(p.hmoId) : "self",
    enrolleeId: p.coverage.kind === "hmo" ? (p.coverage.enrolleeId ?? "") : "",
    bloodGroup: p.bloodGroup ?? NONE,
    genotype: p.genotype ?? NONE,
    allergies: p.allergies.join(", "),
    nokName: p.nextOfKin?.name ?? "",
    nokPhone: p.nextOfKin?.phone ?? "",
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const set = (k: keyof typeof v) => (val: string) => setV((x) => ({ ...x, [k]: val }));
  const text = (k: keyof typeof v, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <FormField id={`e-${k}`} label={label} error={errors[k]}>
      <Input
        id={`e-${k}`}
        value={v[k]}
        onChange={(e) => set(k)(e.target.value)}
        aria-invalid={!!errors[k]}
        {...props}
      />
    </FormField>
  );

  return (
    <form
      noValidate
      className="flex h-full min-h-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        setFormError(null);
        start(async () => {
          const r = await updatePatient({
            id: p.id,
            ...v,
            bloodGroup: v.bloodGroup === NONE ? "" : v.bloodGroup,
            genotype: v.genotype === NONE ? "" : v.genotype,
          }).catch(() => null);
          if (!r) return setFormError("Couldn't reach the server. Try again.");
          if (!r.ok) {
            setErrors(r.errors);
            setFormError(r.formError ?? (Object.keys(r.errors).length ? "Check the highlighted fields." : null));
            return;
          }
          toast.success("Details saved");
          onDone();
        });
      }}
    >
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold">Edit details</SheetTitle>
        <SheetDescription>
          {p.name} · <span className="font-mono">{p.mrn}</span>. Every change is kept in the audit log.
        </SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        <div className="grid grid-cols-2 gap-3">
          {text("firstName", "First name")}
          {text("lastName", "Surname")}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField id="e-sex" label="Sex">
            <Select value={v.sex} onValueChange={set("sex")}>
              <SelectTrigger id="e-sex" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="F">Female</SelectItem>
                <SelectItem value="M">Male</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
          {text("dob", "Date of birth", { type: "date" })}
        </div>
        {text("phone", "Phone", { type: "tel", inputMode: "tel" })}
        {text("email", "Email", { type: "email", inputMode: "email" })}
        {text("address", "Address")}
        <div className="grid grid-cols-2 gap-3">
          <FormField id="e-cov" label="Coverage">
            <Select value={v.coverage} onValueChange={set("coverage")}>
              <SelectTrigger id="e-cov" className="w-full">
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
          </FormField>
          {v.coverage !== "self" ? text("enrolleeId", "Enrollee ID", { className: "font-mono" }) : null}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField id="e-bg" label="Blood group">
            <Select value={v.bloodGroup} onValueChange={set("bloodGroup")}>
              <SelectTrigger id="e-bg" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Not known</SelectItem>
                {BLOOD.map((b) => (
                  <SelectItem key={b} value={b}>
                    {b}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField id="e-geno" label="Genotype">
            <Select value={v.genotype} onValueChange={set("genotype")}>
              <SelectTrigger id="e-geno" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Not known</SelectItem>
                {GENOTYPES.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>
        {text("allergies", "Allergies", { placeholder: "Separate with commas" })}
        <div className="grid grid-cols-2 gap-3">
          {text("nokName", "Next of kin")}
          {text("nokPhone", "Their phone", { type: "tel", inputMode: "tel" })}
        </div>
        <FormError>{formError}</FormError>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-5">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Save changes
        </Button>
      </SheetFooter>
    </form>
  );
}
