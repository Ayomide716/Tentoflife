"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CloudOff, Loader2, RefreshCw, Search, Wifi } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { BrandMark } from "@/components/shell/brand-mark";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/lib/format";
import {
  dequeue,
  listQueue,
  loadIndex,
  notifyQueueChanged,
  QUEUE_EVENT,
  type OfflineIndex,
  type QueueItem,
} from "@/lib/offline/db";
import { normalisePhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { saveForLater, useOffline } from "./offline-provider";

const TABS = [
  { id: "find", label: "Find" },
  { id: "register", label: "Register" },
  { id: "ward", label: "Ward notes" },
  { id: "queue", label: "Waiting" },
] as const;

export function OfflineTools() {
  const { online, pending, sync } = useOffline();
  const [tab, setTab] = React.useState<(typeof TABS)[number]["id"]>("find");
  const [index, setIndex] = React.useState<OfflineIndex | null | undefined>(undefined);

  React.useEffect(() => {
    let alive = true;
    loadIndex()
      .then((i) => alive && setIndex(i ?? null))
      .catch(() => alive && setIndex(null));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className="mx-auto min-h-svh w-full max-w-2xl px-4 pt-6 pb-16">
      <header className="mb-6 flex items-center gap-3">
        <BrandMark />
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold">Tent of Life, offline</h1>
          <p className="text-[0.8125rem] text-muted-foreground">
            {index
              ? `Patient list saved on this device ${formatDateTime(index.at)}`
              : index === null
                ? "No patient list on this device yet"
                : "Loading…"}
          </p>
        </div>
        {online ? (
          <Button asChild size="sm" className="gap-1.5">
            <Link href="/">
              <Wifi />
              Back online
            </Link>
          </Button>
        ) : (
          <StatusChip tone="warning">
            <CloudOff className="mr-1 size-3.5" />
            Offline
          </StatusChip>
        )}
      </header>

      <div className="mb-5 rounded-lg border bg-card p-4 text-[0.8125rem] text-muted-foreground">
        You can look patients up, register new ones and record ward observations here. They&apos;re kept on this device
        and saved to Tent of Life automatically when the internet is back. Bills, payments, dispensing and lab results
        need a connection, so nobody double-counts money or stock.
      </div>

      <nav className="-mx-1 mb-5 flex gap-1 overflow-x-auto border-b px-1" aria-label="Offline tools">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-[0.8125rem] font-medium",
              tab === t.id
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {t.id === "queue" && pending ? <span className="ml-1.5 tabular text-warning-ink">{pending}</span> : null}
          </button>
        ))}
      </nav>

      {tab === "find" ? <FindPatient index={index ?? null} /> : null}
      {tab === "register" ? <RegisterOffline hmos={index?.hmos ?? []} onSaved={() => setTab("queue")} /> : null}
      {tab === "ward" ? <WardNoteOffline index={index ?? null} onSaved={() => setTab("queue")} /> : null}
      {tab === "queue" ? <Queue online={online} sync={sync} /> : null}
    </main>
  );
}

function FindPatient({ index }: { index: OfflineIndex | null }) {
  const [q, setQ] = React.useState("");
  if (!index)
    return (
      <p className="text-muted-foreground">
        Open Tent of Life once while online on this device so it can save the patient list.
      </p>
    );
  const query = q.trim().toLowerCase();
  const digits = query.replace(/\D/g, "");
  const rows = query
    ? index.patients
        .filter(
          (p) =>
            p.name.toLowerCase().includes(query) ||
            p.mrn.toLowerCase().includes(query) ||
            (digits.length >= 3 && (p.phone ?? "").replace(/\D/g, "").includes(digits)),
        )
        .slice(0, 30)
    : [];
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus
          placeholder={`Search ${index.patients.length.toLocaleString()} patients by name, MRN or phone`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="pl-9"
        />
      </div>
      {rows.length ? (
        <ul className="divide-y rounded-lg border bg-card">
          {rows.map((p) => (
            <li key={p.id} className="px-4 py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium">{p.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{p.mrn}</span>
              </div>
              <div className="text-[0.8125rem] text-muted-foreground">
                {p.sex === "F" ? "Female" : "Male"}
                {p.age !== null ? `, ${p.age} yrs` : ""}
                {p.phone ? ` · ${p.phone}` : ""} · {p.hmo ?? "Self-pay"}
              </div>
              {p.allergies.length ? (
                <div className="text-[0.8125rem] font-medium text-destructive">Allergy: {p.allergies.join(", ")}</div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : query ? (
        <p className="text-muted-foreground">No match on this device. They may be new: register them.</p>
      ) : null}
    </div>
  );
}

function RegisterOffline({ hmos, onSaved }: { hmos: { id: number; name: string }[]; onSaved: () => void }) {
  const empty = {
    firstName: "",
    lastName: "",
    sex: "",
    dob: "",
    phone: "",
    coverage: "self",
    enrolleeId: "",
    allergies: "",
    nokName: "",
    nokPhone: "",
    consent: "",
  };
  const [v, setV] = React.useState(empty);
  const [error, setError] = React.useState<string | null>(null);
  const set = (k: keyof typeof v) => (val: string) => setV((x) => ({ ...x, [k]: val }));
  return (
    <form
      noValidate
      className="space-y-4 rounded-lg border bg-card p-4 sm:p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!v.firstName.trim() || !v.lastName.trim()) return setError("Enter the first name and surname.");
        if (!v.sex) return setError("Choose a sex.");
        if (v.phone && !normalisePhone(v.phone))
          return setError("Enter an 11-digit Nigerian number, like 0803 123 4567.");
        if (v.coverage !== "self" && !v.enrolleeId.trim()) return setError("Enter the HMO enrollee ID.");
        if (v.consent !== "yes") return setError("The patient must agree to their data being stored.");
        await saveForLater({
          kind: "register",
          label: `Register ${v.firstName.trim()} ${v.lastName.trim()}`,
          payload: { ...v, dob: v.dob, bloodGroup: "", genotype: "" },
        });
        toast.success("Saved on this device. They get an MRN when the internet is back.");
        setV(empty);
        setError(null);
        onSaved();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <FormField id="o-first" label="First name">
          <Input id="o-first" value={v.firstName} onChange={(e) => set("firstName")(e.target.value)} />
        </FormField>
        <FormField id="o-last" label="Surname">
          <Input id="o-last" value={v.lastName} onChange={(e) => set("lastName")(e.target.value)} />
        </FormField>
        <FormField id="o-sex" label="Sex">
          <Select value={v.sex} onValueChange={set("sex")}>
            <SelectTrigger id="o-sex" className="w-full">
              <SelectValue placeholder="Choose" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="F">Female</SelectItem>
              <SelectItem value="M">Male</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="o-dob" label="Date of birth" optional>
          <Input id="o-dob" type="date" value={v.dob} onChange={(e) => set("dob")(e.target.value)} />
        </FormField>
      </div>
      <FormField id="o-phone" label="Phone" optional>
        <Input id="o-phone" type="tel" inputMode="tel" value={v.phone} onChange={(e) => set("phone")(e.target.value)} />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="o-cov" label="Coverage">
          <Select value={v.coverage} onValueChange={set("coverage")}>
            <SelectTrigger id="o-cov" className="w-full">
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
        {v.coverage !== "self" ? (
          <FormField id="o-enr" label="Enrollee ID">
            <Input id="o-enr" value={v.enrolleeId} onChange={(e) => set("enrolleeId")(e.target.value)} />
          </FormField>
        ) : null}
      </div>
      <FormField id="o-all" label="Allergies" optional hint="Separate several with commas">
        <Input id="o-all" value={v.allergies} onChange={(e) => set("allergies")(e.target.value)} />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="o-nok" label="Next of kin" optional>
          <Input id="o-nok" value={v.nokName} onChange={(e) => set("nokName")(e.target.value)} />
        </FormField>
        <FormField id="o-nokp" label="Their phone" optional>
          <Input id="o-nokp" type="tel" value={v.nokPhone} onChange={(e) => set("nokPhone")(e.target.value)} />
        </FormField>
      </div>
      <div className="flex items-start gap-2.5 rounded-md border bg-muted/40 p-3">
        <Checkbox
          id="o-consent"
          checked={v.consent === "yes"}
          onCheckedChange={(c) => set("consent")(c === true ? "yes" : "")}
          className="mt-0.5"
        />
        <Label htmlFor="o-consent" className="leading-snug font-normal">
          The patient agrees to Tent of Life storing their personal and medical information to provide their care.
        </Label>
      </div>
      <FormError>{error}</FormError>
      <div className="flex justify-end">
        <Button type="submit">Save on this device</Button>
      </div>
    </form>
  );
}

function WardNoteOffline({ index, onSaved }: { index: OfflineIndex | null; onSaved: () => void }) {
  const empty = {
    admissionId: "",
    kind: "vitals",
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
  if (!index)
    return (
      <p className="text-muted-foreground">
        Open Tent of Life once while online on this device so it can save the ward list.
      </p>
    );
  if (!index.admissions.length)
    return <p className="text-muted-foreground">Nobody was admitted when this device last synced.</p>;
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((x) => ({ ...x, [k]: e.target.value }));
  const adm = index.admissions.find((a) => a.id === v.admissionId);
  const num = (k: keyof typeof v, label: string, unit: string) => (
    <FormField id={`w-${k}`} label={label} hint={unit}>
      <Input id={`w-${k}`} inputMode="decimal" value={v[k]} onChange={set(k)} className="tabular" />
    </FormField>
  );
  return (
    <form
      noValidate
      className="space-y-4 rounded-lg border bg-card p-4 sm:p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!adm) return setError("Choose the patient.");
        const hasVitals = ["temperature", "pulse", "bpSystolic", "respRate", "spo2"].some(
          (k) => v[k as keyof typeof v],
        );
        if (v.kind === "vitals" && !hasVitals) return setError("Enter at least one vital sign.");
        if (v.kind === "medication" && !v.medication.trim()) return setError("Enter the medication given.");
        if (v.kind === "note" && !v.note.trim()) return setError("Write the note.");
        await saveForLater({
          kind: "ward-note",
          label: `${v.kind === "vitals" ? "Vitals" : v.kind === "medication" ? "Medication" : "Note"} for ${adm.patient} (${adm.bed})`,
          payload: {
            ...v,
            note: v.note
              ? `${v.note}\n(Recorded offline ${formatDateTime(new Date().toISOString())})`
              : `Recorded offline ${formatDateTime(new Date().toISOString())}`,
          },
        });
        toast.success("Saved on this device. It goes on the chart when the internet is back.");
        setV({ ...empty, admissionId: v.admissionId, kind: v.kind });
        setError(null);
        onSaved();
      }}
    >
      <FormField id="w-adm" label="Patient">
        <Select value={v.admissionId} onValueChange={(x) => setV((s) => ({ ...s, admissionId: x }))}>
          <SelectTrigger id="w-adm" className="w-full">
            <SelectValue placeholder="Choose an admitted patient" />
          </SelectTrigger>
          <SelectContent>
            {index.admissions.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.bed} · {a.patient}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      {adm?.allergies.length ? (
        <p className="text-[0.8125rem] font-medium text-destructive">Allergy: {adm.allergies.join(", ")}</p>
      ) : null}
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
            aria-checked={v.kind === k}
            onClick={() => setV((s) => ({ ...s, kind: k }))}
            className={cn(
              "flex-1 rounded px-2 py-1.5 font-medium",
              v.kind === k ? "bg-accent text-accent-foreground" : "text-muted-foreground",
            )}
          >
            {l}
          </button>
        ))}
      </div>
      {v.kind === "vitals" ? (
        <div className="grid grid-cols-3 gap-3">
          {num("temperature", "Temp", "°C")}
          {num("pulse", "Pulse", "/min")}
          {num("respRate", "Resp", "/min")}
          {num("bpSystolic", "BP sys", "mmHg")}
          {num("bpDiastolic", "BP dia", "mmHg")}
          {num("spo2", "SpO₂", "%")}
        </div>
      ) : v.kind === "medication" ? (
        <div className="grid grid-cols-[1fr_9rem] gap-3">
          <FormField id="w-med" label="Medication">
            <Input id="w-med" value={v.medication} onChange={set("medication")} />
          </FormField>
          <FormField id="w-dose" label="Dose and route">
            <Input id="w-dose" value={v.dose} onChange={set("dose")} />
          </FormField>
        </div>
      ) : null}
      <Textarea
        aria-label="Note"
        rows={v.kind === "note" ? 3 : 1}
        placeholder={v.kind === "note" ? "Note" : "Comment (optional)"}
        value={v.note}
        onChange={set("note")}
      />
      <FormError>{error}</FormError>
      <div className="flex justify-end">
        <Button type="submit">Save on this device</Button>
      </div>
    </form>
  );
}

function Queue({ online, sync }: { online: boolean; sync: () => Promise<void> }) {
  const [items, setItems] = React.useState<QueueItem[] | null>(null);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    const load = () =>
      listQueue()
        .then((q) => alive && setItems(q.sort((a, b) => a.createdAt.localeCompare(b.createdAt))))
        .catch(() => alive && setItems([]));
    load();
    window.addEventListener(QUEUE_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(QUEUE_EVENT, load);
    };
  }, []);
  if (!items) return null;
  if (!items.length)
    return <p className="text-muted-foreground">Nothing waiting. Everything made on this device has been saved.</p>;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[0.8125rem] text-muted-foreground">
          {online
            ? "Back online. Save these now, or they'll go automatically."
            : "These will be saved automatically when the internet is back."}
        </p>
        <Button
          size="sm"
          className="gap-1.5"
          disabled={!online || busy}
          onClick={async () => {
            setBusy(true);
            await sync();
            setBusy(false);
            notifyQueueChanged();
          }}
        >
          {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          Save now
        </Button>
      </div>
      <ul className="divide-y rounded-lg border bg-card">
        {items.map((i) => (
          <li key={i.id} className="flex items-start gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="font-medium">{i.label}</div>
              <div className="text-xs text-muted-foreground">Made {formatDateTime(i.createdAt)}</div>
              {i.error ? (
                <div className="mt-1 flex items-center gap-1.5 text-[0.8125rem] text-destructive">
                  <AlertTriangle className="size-3.5" />
                  Couldn&apos;t save: {i.error}
                </div>
              ) : null}
            </div>
            {i.error ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={async () => {
                  await dequeue(i.id);
                  notifyQueueChanged();
                }}
              >
                Discard
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
