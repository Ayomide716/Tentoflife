"use client";

import { Copy, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatNaira } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PatientRow } from "./patients-view";

function intlPhone(phone: string) {
  return `234${phone.replace(/\D/g, "").replace(/^0/, "")}`;
}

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
            {p.sex === "F" ? "Female" : "Male"}, {p.age} yrs
          </span>
        </SheetDescription>
        <div className="mt-3 flex gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <a href={`tel:+${intlPhone(p.phone)}`}>
              <Phone />
              Call
            </a>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <a href={`https://wa.me/${intlPhone(p.phone)}`} target="_blank" rel="noreferrer">
              <MessageCircle />
              WhatsApp
            </a>
          </Button>
        </div>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto">
        {p.allergies.length > 0 ? (
          <div className="mx-5 mt-5 rounded-md border border-destructive/25 bg-danger-soft px-3 py-2.5 text-destructive">
            <span className="font-semibold">Allergy:</span> {p.allergies.join(", ")}
          </div>
        ) : null}
        {p.admitted ? (
          <div className="mx-5 mt-5 rounded-md border border-primary/20 bg-info-soft px-3 py-2.5">
            <span className="font-semibold text-primary">Admitted</span>{" "}
            <span className="text-foreground">
              {p.admitted.ward}, bed {p.admitted.bed}
            </span>
          </div>
        ) : null}

        <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-3 p-5">
          <Field label="Date of birth">{p.dobLabel}</Field>
          <Field label="Phone">
            <span className="tabular">{p.phone}</span>
          </Field>
          <Field label="Coverage">
            {p.coverage.kind === "hmo" ? (
              <>
                {p.coverage.name}
                <span className="block font-mono text-xs text-muted-foreground">{p.coverage.enrolleeId}</span>
              </>
            ) : (
              "Self-pay"
            )}
          </Field>
          <Field label="Blood group">{p.bloodGroup}</Field>
          <Field label="Allergies">
            {p.allergies.length ? p.allergies.join(", ") : <span className="text-muted-foreground">None recorded</span>}
          </Field>
          <Field label="Last visit">{p.lastVisitLabel}</Field>
          <Field label="Balance">
            <span className={cn("tabular font-medium", p.balance > 0 ? "text-destructive" : "text-muted-foreground")}>
              {p.balance > 0 ? `${formatNaira(p.balance)} owing` : "Settled"}
            </span>
          </Field>
        </dl>
      </div>

      <div className="border-t p-5 text-[0.8125rem] text-muted-foreground">
        The full record, visit history and payments open here once Patients &amp; records ships in Phase 1.
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  );
}
