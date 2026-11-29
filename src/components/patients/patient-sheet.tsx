"use client";

import * as React from "react";
import Link from "next/link";
import { Copy, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { logPatientView } from "@/lib/actions/patients";
import type { PatientRow } from "@/lib/patients";
import { intlPhone } from "@/lib/phone";

export function PatientSheet({
  patient,
  onOpenChange,
}: {
  patient: PatientRow | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={!!patient} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        {patient ? <PatientSummary p={patient} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function PatientSummary({ p }: { p: PatientRow }) {
  // Every time a record is opened, it goes in the audit trail (NDPA).
  React.useEffect(() => {
    void logPatientView(p.id);
  }, [p.id]);

  const copyMrn = async () => {
    try {
      await navigator.clipboard.writeText(p.mrn);
      toast.success(`Copied ${p.mrn}`);
    } catch {
      toast.error("Couldn't copy. Select the MRN and copy it manually.");
    }
  };

  return (
    <>
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold tracking-[-0.01em]">{p.name}</SheetTitle>
        <SheetDescription className="flex flex-wrap items-center gap-x-2">
          <button
            type="button"
            onClick={copyMrn}
            className="inline-flex items-center gap-1 rounded font-mono text-foreground hover:text-primary"
          >
            {p.mrn}
            <Copy className="size-3" aria-hidden />
            <span className="sr-only">Copy MRN</span>
          </button>
          <span aria-hidden>·</span>
          <span>
            {p.sex === "F" ? "Female" : "Male"}
            {p.age !== null ? `, ${p.age} yrs` : ""}
          </span>
        </SheetDescription>
        {p.phoneDigits ? (
          <div className="mt-3 flex gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <a href={`tel:+${intlPhone(p.phoneDigits)}`}>
                <Phone />
                Call
              </a>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <a href={`https://wa.me/${intlPhone(p.phoneDigits)}`} target="_blank" rel="noreferrer">
                <MessageCircle />
                WhatsApp
              </a>
            </Button>
          </div>
        ) : null}
      </SheetHeader>

      <div className="flex-1 overflow-y-auto">
        {p.allergies.length > 0 ? (
          <div className="mx-5 mt-5 rounded-md border border-destructive/25 bg-danger-soft px-3 py-2.5 text-destructive">
            <span className="font-semibold">Allergy:</span> {p.allergies.join(", ")}
          </div>
        ) : null}

        <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-3 p-5">
          <Field label="Date of birth">{p.dobLabel ?? <Missing />}</Field>
          <Field label="Phone">{p.phone ? <span className="tabular">{p.phone}</span> : <Missing />}</Field>
          <Field label="Coverage">
            {p.coverage.kind === "hmo" ? (
              <>
                {p.coverage.name}
                {p.coverage.enrolleeId ? (
                  <span className="block font-mono text-xs text-muted-foreground">{p.coverage.enrolleeId}</span>
                ) : null}
              </>
            ) : (
              "Self-pay"
            )}
          </Field>
          <Field label="Blood group">{p.bloodGroup ?? <Missing />}</Field>
          <Field label="Genotype">{p.genotype ?? <Missing />}</Field>
          <Field label="Allergies">
            {p.allergies.length ? p.allergies.join(", ") : <span className="text-muted-foreground">None recorded</span>}
          </Field>
          <Field label="Next of kin">
            {p.nextOfKin ? (
              <>
                {p.nextOfKin.name}
                {p.nextOfKin.phone ? (
                  <span className="block tabular text-xs text-muted-foreground">{p.nextOfKin.phone}</span>
                ) : null}
              </>
            ) : (
              <Missing />
            )}
          </Field>
          <Field label="Registered">{p.registeredLabel}</Field>
        </dl>
      </div>

      <div className="border-t p-5">
        <Button asChild className="w-full">
          <Link href={`/patients/${p.mrn}`}>Open full record</Link>
        </Button>
      </div>
    </>
  );
}

function Missing() {
  return <span className="text-muted-foreground">Not recorded</span>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  );
}
