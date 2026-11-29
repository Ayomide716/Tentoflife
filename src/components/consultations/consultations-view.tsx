"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { PageHeader } from "@/components/page-header";
import { PatientPicker, type PickedPatient } from "@/components/patient-picker";
import { PayerFields } from "@/components/payer-fields";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { startConsultation } from "@/lib/actions/consultations";
import type { Service } from "@/lib/billing";
import type { ConsultationRow } from "@/lib/consultations";
import { formatDateTime, formatNaira } from "@/lib/format";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "open", label: "Open" },
  { id: "closed", label: "Closed" },
  { id: "all", label: "All" },
];

export function ConsultationsView({
  rows,
  status,
  services,
  canStart,
  openNew,
  initialPatient,
}: {
  rows: ConsultationRow[];
  status: string;
  services: Service[];
  canStart: boolean;
  openNew: boolean;
  initialPatient: PickedPatient | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [starting, setStarting] = React.useState(openNew && canStart);
  return (
    <>
      <PageHeader
        title="Consultations"
        description="Doctors' notes, diagnoses, prescriptions and tests for each visit."
        actions={
          canStart ? (
            <Button className="h-9 gap-1.5" onClick={() => setStarting(true)}>
              <Plus />
              Start consultation
            </Button>
          ) : null
        }
      />
      <div role="radiogroup" aria-label="Show" className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={status === t.id}
            onClick={() => router.replace(`${pathname}?status=${t.id}`, { scroll: false })}
            className={cn(
              "h-8 shrink-0 rounded-md border px-3 text-[0.8125rem] font-medium transition-colors",
              status === t.id
                ? "border-primary/30 bg-accent text-accent-foreground"
                : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        {rows.length === 0 ? (
          <p className="px-6 py-14 text-center text-muted-foreground">
            {status === "open" ? "No open consultations. Start one when a patient is called in." : "Nothing here yet."}
          </p>
        ) : (
          <ul className="divide-y">
            {rows.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/consultations/${c.id}`}
                  className="flex items-start gap-4 px-4 py-3 transition-colors hover:bg-muted/50 sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      <span className="font-medium">{c.patient}</span>
                      <span className="font-mono text-xs text-muted-foreground">{c.mrn}</span>
                    </div>
                    <div className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">
                      {c.diagnosis ? <span className="text-foreground">{c.diagnosis}</span> : c.complaint}
                      {c.doctor ? ` · ${c.doctor}` : ""} · {formatDateTime(c.createdAt)}
                    </div>
                  </div>
                  <StatusChip tone={c.status === "open" ? "info" : "neutral"} className="shrink-0">
                    {c.status === "open" ? "Open" : "Closed"}
                  </StatusChip>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Sheet open={starting} onOpenChange={setStarting}>
        <SheetContent className="gap-0 sm:max-w-lg">
          {starting ? (
            <StartForm services={services} initialPatient={initialPatient} onDone={() => setStarting(false)} />
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

const NO_FEE = "none";

function StartForm({
  services,
  initialPatient,
  onDone,
}: {
  services: Service[];
  initialPatient: PickedPatient | null;
  onDone: () => void;
}) {
  const router = useRouter();
  const [patient, setPatient] = React.useState<PickedPatient | null>(initialPatient);
  const [complaint, setComplaint] = React.useState("");
  const [fee, setFee] = React.useState(services[0] ? String(services[0].id) : NO_FEE);
  const [payer, setPayer] = React.useState<"patient" | "hmo">(initialPatient?.hmo ? "hmo" : "patient");
  const [auth, setAuth] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <form
      noValidate
      className="flex h-full min-h-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        if (!patient) return setError("Choose the patient.");
        if (!complaint.trim()) return setError("Enter why they've come in.");
        start(async () => {
          const r = await startConsultation({
            patientId: patient.id,
            complaint,
            serviceId: fee === NO_FEE ? null : Number(fee),
            payer,
            authCode: auth,
          }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success(`Consultation ${r.data.number} started`);
          onDone();
          router.push(`/consultations/${r.data.id}`);
        });
      }}
    >
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold">Start consultation</SheetTitle>
        <SheetDescription>The consultation fee goes to the cashier straight away.</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <div className="space-y-1.5">
          <Label htmlFor="patient">Patient</Label>
          <PatientPicker
            value={patient}
            autoFocus={!initialPatient}
            onChange={(p) => {
              setPatient(p);
              setPayer(p?.hmo ? "hmo" : "patient");
            }}
          />
        </div>
        <FormField id="complaint" label="Presenting complaint">
          <Textarea
            id="complaint"
            rows={2}
            placeholder="e.g. Fever and headache for 3 days"
            value={complaint}
            onChange={(e) => setComplaint(e.target.value)}
          />
        </FormField>
        <FormField id="fee" label="Consultation fee">
          <Select value={fee} onValueChange={setFee}>
            <SelectTrigger id="fee" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {services.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.name} · {formatNaira(s.price)}
                </SelectItem>
              ))}
              <SelectItem value={NO_FEE}>No fee (already paid or free)</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
        {patient && fee !== NO_FEE ? (
          <PayerFields hmo={patient.hmo} payer={payer} onPayer={setPayer} authCode={auth} onAuthCode={setAuth} />
        ) : null}
        <FormError>{error}</FormError>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-5">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Start
        </Button>
      </SheetFooter>
    </form>
  );
}
