"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRightLeft, DoorOpen, Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { saveForLater } from "@/components/offline/offline-provider";
import { addWardNote, dischargePatient, transferPatient } from "@/lib/actions/wards";
import { daysSince, formatDate, formatDateTime, formatNaira } from "@/lib/format";
import { cn } from "@/lib/utils";
import { OUTCOMES } from "@/lib/ward-outcomes";
import type { AdmissionDetail, BoardWard } from "@/lib/wards";
import { FreeBedSelect } from "./admit-sheet";

/** Vital signs outside these ranges are highlighted for adults. */
function vitalTone(kind: "temp" | "pulse" | "sys" | "resp" | "spo2", v: number | null) {
  if (v === null) return "";
  const out =
    (kind === "temp" && (v >= 38 || v < 35.5)) ||
    (kind === "pulse" && (v > 100 || v < 50)) ||
    (kind === "sys" && (v >= 140 || v < 90)) ||
    (kind === "resp" && (v > 24 || v < 10)) ||
    (kind === "spo2" && v < 94);
  return out ? "font-semibold text-destructive" : "";
}

export function AdmissionView({
  admission: a,
  wards,
  bill,
  now,
  canCare,
}: {
  admission: AdmissionDetail;
  wards: BoardWard[];
  bill: { total: number; paid: number; balance: number } | null;
  now: string;
  canCare: boolean;
}) {
  const [transferring, setTransferring] = React.useState(false);
  const [discharging, setDischarging] = React.useState(false);
  const nowDate = new Date(now);
  const active = a.status === "admitted";
  const accrued = active
    ? a.stays.reduce(
        (t, s) =>
          t +
          s.rate *
            Math.max(
              1,
              Math.ceil(
                ((s.endedAt ? new Date(s.endedAt) : nowDate).getTime() - new Date(s.startedAt).getTime()) / 86_400_000,
              ),
            ),
        0,
      )
    : 0;
  const days = daysSince(a.admittedAt, a.dischargedAt ? new Date(a.dischargedAt) : nowDate);

  return (
    <>
      <Link
        href="/wards"
        className="mb-4 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Ward board
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-[-0.015em] sm:text-2xl">
              <Link href={`/patients/${a.patient.mrn}`} className="hover:underline">
                {a.patient.full_name}
              </Link>
            </h1>
            <StatusChip tone={active ? "info" : "neutral"}>
              {active ? `Admitted · day ${days}` : "Discharged"}
            </StatusChip>
          </div>
          <p className="mt-1 text-muted-foreground">
            <span className="font-mono">{a.number}</span> · {a.ward}, bed {a.bed} · since {formatDate(a.admittedAt)}
            {a.attendingDoctor ? ` · ${a.attendingDoctor}` : ""}
          </p>
          <p className="mt-0.5">{a.reason}</p>
          {a.patient.allergies.length ? (
            <p className="mt-1.5 inline-block rounded-md bg-danger-soft px-2 py-1 text-[0.8125rem] font-medium text-destructive">
              Allergy: {a.patient.allergies.join(", ")}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {a.invoiceId ? (
            <Button asChild variant="outline" className="h-9">
              <Link href={`/billing/${a.invoiceId}`}>Ward bill</Link>
            </Button>
          ) : null}
          {!active ? (
            <Button asChild variant="outline" className="h-9 gap-1.5">
              <a href={`/print/discharge/${a.id}`} target="_blank" rel="noreferrer">
                <Printer />
                Discharge summary
              </a>
            </Button>
          ) : null}
          {active && canCare ? (
            <>
              <Button variant="outline" className="h-9 gap-1.5" onClick={() => setTransferring(true)}>
                <ArrowRightLeft />
                Move bed
              </Button>
              <Button className="h-9 gap-1.5" onClick={() => setDischarging(true)}>
                <DoorOpen />
                Discharge
              </Button>
            </>
          ) : null}
        </div>
      </div>

      <dl className="mb-8 grid grid-cols-2 overflow-hidden rounded-lg border bg-card sm:grid-cols-4">
        <Stat label={active ? "Bed days so far" : "Bed days"} value={`${days}`} />
        <Stat
          label={active ? "Bed charges so far" : "Billed"}
          value={formatNaira(active ? accrued : (bill?.total ?? 0))}
          border
        />
        <Stat label="Paid / deposits" value={formatNaira(bill?.paid ?? 0)} border />
        <Stat
          label={active ? "Owed if discharged now" : "Balance"}
          value={formatNaira(
            active ? Math.max(0, (bill?.total ?? 0) + accrued - (bill?.paid ?? 0)) : (bill?.balance ?? 0),
          )}
          border
          strong
        />
      </dl>

      {!active ? (
        <section className="mb-8 rounded-lg border bg-card p-4 sm:p-5">
          <h2 className="text-[0.9375rem] font-semibold">
            Discharged {a.dischargedAt ? formatDateTime(a.dischargedAt) : ""}
          </h2>
          <p className="mt-1 text-muted-foreground">
            Outcome:{" "}
            <span className="text-foreground">{OUTCOMES.find(([v]) => v === a.outcome)?.[1] ?? a.outcome}</span>
            {a.dischargedBy ? ` · by ${a.dischargedBy}` : ""}
          </p>
          {a.summary ? <p className="mt-2 whitespace-pre-wrap">{a.summary}</p> : null}
        </section>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-5">
        <section className="lg:col-span-3" aria-labelledby="chart">
          <h2 id="chart" className="mb-3 text-[0.9375rem] font-semibold">
            Notes and observations
          </h2>
          {active && canCare ? <NoteForm admissionId={a.id} /> : null}
          {a.notes.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-8 text-center text-muted-foreground">
              No notes yet. Record vital signs, medication given and nursing notes here.
            </p>
          ) : (
            <ol className="divide-y rounded-lg border bg-card">
              {a.notes.map((n) => (
                <li key={n.id} className="px-4 py-3">
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <StatusChip tone={n.kind === "vitals" ? "info" : n.kind === "medication" ? "success" : "neutral"}>
                      {n.kind === "vitals" ? "Vitals" : n.kind === "medication" ? "Medication" : "Note"}
                    </StatusChip>
                    {formatDateTime(n.recordedAt)}
                    {n.recordedBy ? ` · ${n.recordedBy}` : ""}
                  </div>
                  {n.kind === "vitals" ? (
                    <div className="flex flex-wrap gap-x-5 gap-y-1 tabular">
                      {n.temperature !== null ? (
                        <span className={vitalTone("temp", n.temperature)}>Temp {n.temperature} °C</span>
                      ) : null}
                      {n.pulse !== null ? <span className={vitalTone("pulse", n.pulse)}>Pulse {n.pulse}</span> : null}
                      {n.bpSystolic !== null ? (
                        <span className={vitalTone("sys", n.bpSystolic)}>
                          BP {n.bpSystolic}/{n.bpDiastolic ?? "–"}
                        </span>
                      ) : null}
                      {n.respRate !== null ? (
                        <span className={vitalTone("resp", n.respRate)}>Resp {n.respRate}</span>
                      ) : null}
                      {n.spo2 !== null ? <span className={vitalTone("spo2", n.spo2)}>SpO₂ {n.spo2}%</span> : null}
                    </div>
                  ) : null}
                  {n.kind === "medication" ? (
                    <p>
                      <span className="font-medium">{n.medication}</span>
                      {n.dose ? ` · ${n.dose}` : ""}
                    </p>
                  ) : null}
                  {n.note ? <p className="whitespace-pre-wrap">{n.note}</p> : null}
                </li>
              ))}
            </ol>
          )}
        </section>
        <aside className="space-y-6 lg:col-span-2">
          <section className="rounded-lg border bg-card p-4">
            <h2 className="mb-2 text-sm font-semibold">Patient</h2>
            <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-[0.8125rem]">
              <dt className="text-muted-foreground">MRN</dt>
              <dd className="font-mono">{a.patient.mrn}</dd>
              <dt className="text-muted-foreground">Blood group</dt>
              <dd>{a.patient.blood_group ?? "Not recorded"}</dd>
              <dt className="text-muted-foreground">Genotype</dt>
              <dd>{a.patient.genotype ?? "Not recorded"}</dd>
              <dt className="text-muted-foreground">Next of kin</dt>
              <dd>
                {a.patient.next_of_kin_name ?? "Not recorded"}
                {a.patient.next_of_kin_phone ? (
                  <span className="block tabular text-muted-foreground">{a.patient.next_of_kin_phone}</span>
                ) : null}
              </dd>
            </dl>
          </section>
          <section className="rounded-lg border bg-card p-4">
            <h2 className="mb-2 text-sm font-semibold">Beds</h2>
            <ul className="space-y-1.5 text-[0.8125rem]">
              {a.stays.map((s) => (
                <li key={s.startedAt}>
                  <span className="font-medium">
                    {s.ward}, {s.bed}
                  </span>
                  <span className="block text-muted-foreground">
                    {formatDateTime(s.startedAt)} – {s.endedAt ? formatDateTime(s.endedAt) : "now"} ·{" "}
                    {formatNaira(s.rate)}/day
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <Dialog open={transferring} onOpenChange={setTransferring}>
        <DialogContent className="sm:max-w-md">
          {transferring ? (
            <TransferForm admissionId={a.id} wards={wards} onDone={() => setTransferring(false)} />
          ) : null}
        </DialogContent>
      </Dialog>
      <Dialog open={discharging} onOpenChange={setDischarging}>
        <DialogContent className="sm:max-w-lg">
          {discharging ? (
            <DischargeForm
              admission={a}
              accrued={accrued}
              owed={(bill?.total ?? 0) + accrued - (bill?.paid ?? 0)}
              onDone={() => setDischarging(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Stat({ label, value, border, strong }: { label: string; value: string; border?: boolean; strong?: boolean }) {
  return (
    <div
      className={cn("p-4", border && "border-l max-sm:[&:nth-child(3)]:border-l-0 max-sm:[&:nth-child(n+3)]:border-t")}
    >
      <dt className="text-[0.8125rem] text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 tabular text-lg font-semibold", strong && "text-foreground")}>{value}</dd>
    </div>
  );
}

function NoteForm({ admissionId }: { admissionId: string }) {
  const [kind, setKind] = React.useState<"vitals" | "medication" | "note">("vitals");
  const empty = {
    temperature: "",
    pulse: "",
    bpSystolic: "",
    bpDiastolic: "",
    respRate: "",
    spo2: "",
    medication: "",
    dose: "",
    note: "",
  };
  const [v, setV] = React.useState(empty);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((x) => ({ ...x, [k]: e.target.value }));
  const num = (k: keyof typeof v, label: string, unit?: string) => (
    <FormField id={`n-${k}`} label={label} hint={unit}>
      <Input id={`n-${k}`} inputMode="decimal" value={v[k]} onChange={set(k)} className="h-9 tabular" />
    </FormField>
  );
  return (
    <form
      noValidate
      className="mb-4 space-y-3 rounded-lg border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const r = await addWardNote({ admissionId, kind, ...v }).catch(() => null);
          if (!r) {
            // No connection: keep it on this device and add it to the chart when the internet is back.
            await saveForLater({
              kind: "ward-note",
              label: `${kind === "vitals" ? "Vitals" : kind === "medication" ? "Medication" : "Note"} (saved offline)`,
              payload: { admissionId, kind, ...v, note: v.note ? `${v.note}\n(Recorded offline)` : "Recorded offline" },
            });
            toast.success(
              "No internet, so this is saved on the device. It goes on the chart when the connection is back.",
            );
            setV(empty);
            return;
          }
          if (!r.ok) return setError(r.error);
          toast.success("Saved to the chart");
          setV(empty);
        });
      }}
    >
      <div className="flex rounded-md border p-0.5 text-[0.8125rem]" role="radiogroup" aria-label="Type">
        {(
          [
            ["vitals", "Vital signs"],
            ["medication", "Medication given"],
            ["note", "Note"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            className={cn(
              "flex-1 rounded px-2 py-1.5 font-medium",
              kind === k ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {l}
          </button>
        ))}
      </div>
      {kind === "vitals" ? (
        <div className="grid grid-cols-3 gap-3">
          {num("temperature", "Temp", "°C")}
          {num("pulse", "Pulse", "/min")}
          {num("respRate", "Resp", "/min")}
          {num("bpSystolic", "BP systolic")}
          {num("bpDiastolic", "BP diastolic")}
          {num("spo2", "SpO₂", "%")}
        </div>
      ) : kind === "medication" ? (
        <div className="grid grid-cols-[1fr_9rem] gap-3">
          <FormField id="n-med" label="Medication">
            <Input
              id="n-med"
              placeholder="e.g. IV Artesunate"
              value={v.medication}
              onChange={set("medication")}
              className="h-9"
            />
          </FormField>
          <FormField id="n-dose" label="Dose and route">
            <Input id="n-dose" placeholder="120 mg IV" value={v.dose} onChange={set("dose")} className="h-9" />
          </FormField>
        </div>
      ) : null}
      <Textarea
        aria-label="Note"
        rows={kind === "note" ? 3 : 1}
        placeholder={kind === "note" ? "Nursing or doctor's note" : "Comment (optional)"}
        value={v.note}
        onChange={set("note")}
      />
      <FormError>{error}</FormError>
      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Save to chart
        </Button>
      </div>
    </form>
  );
}

function TransferForm({ admissionId, wards, onDone }: { admissionId: string; wards: BoardWard[]; onDone: () => void }) {
  const [bed, setBed] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!bed) return setError("Choose a bed.");
        start(async () => {
          const r = await transferPatient(admissionId, Number(bed)).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success("Moved");
          onDone();
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>Move to another bed</DialogTitle>
        <DialogDescription>Each ward&apos;s daily rate applies to the days spent in it.</DialogDescription>
      </DialogHeader>
      <FreeBedSelect id="transfer-bed" wards={wards} value={bed} onChange={setBed} />
      <FormError>{error}</FormError>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Move
        </Button>
      </DialogFooter>
    </form>
  );
}

function DischargeForm({
  admission,
  accrued,
  owed,
  onDone,
}: {
  admission: AdmissionDetail;
  accrued: number;
  owed: number;
  onDone: () => void;
}) {
  const [outcome, setOutcome] = React.useState("");
  const [summary, setSummary] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!outcome) return setError("Choose the outcome.");
        start(async () => {
          const r = await dischargePatient(admission.id, outcome, summary).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success(`${admission.patient.full_name} discharged. Bed charges added to the bill.`, {
            action: {
              label: "Print summary",
              onClick: () => window.open(`/print/discharge/${admission.id}`, "_blank"),
            },
          });
          onDone();
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>Discharge {admission.patient.full_name}</DialogTitle>
        <DialogDescription>
          {formatNaira(accrued)} in bed charges will be added to the ward bill. They&apos;ll owe about{" "}
          <span className="font-medium text-foreground">{formatNaira(Math.max(0, owed))}</span>; send them to the
          cashier.
        </DialogDescription>
      </DialogHeader>
      <FormField id="outcome" label="Outcome">
        <Select value={outcome} onValueChange={setOutcome}>
          <SelectTrigger id="outcome" className="w-full">
            <SelectValue placeholder="Choose" />
          </SelectTrigger>
          <SelectContent>
            {OUTCOMES.map(([v, l]) => (
              <SelectItem key={v} value={v}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <FormField id="summary" label="Discharge summary" hint="Printed for the patient">
        <Textarea
          id="summary"
          rows={5}
          placeholder="Diagnosis, treatment given, medication to continue, follow-up date"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
        />
      </FormField>
      <FormError>{error}</FormError>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Discharge
        </Button>
      </DialogFooter>
    </form>
  );
}
