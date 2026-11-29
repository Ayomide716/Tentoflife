"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Check, FlaskConical, Loader2, Lock, Pill, Printer, Search, Trash2, Unlock, X } from "lucide-react";
import { toast } from "sonner";
import { ReasonDialog } from "@/components/billing/invoice-view";
import { FormError, FormField } from "@/components/form-field";
import { PayerFields } from "@/components/payer-fields";
import { FLAG, LAB_STATUS, StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  cancelPrescription,
  closeConsultation,
  orderLabsForConsultation,
  prescribe,
  reopenConsultation,
  saveConsultation,
} from "@/lib/actions/consultations";
import type { ConsultationDetail } from "@/lib/consultations";
import { formatDate, formatDateTime, formatNaira } from "@/lib/format";
import type { Permission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type Test = { id: number; name: string; sample: string; price: number };
type Drug = { id: number; name: string; strength: string | null; unit: string; onHand: number };
type Note = ConsultationDetail["note"];
type NoteForm = Record<keyof Note, string>;

const toForm = (n: Note): NoteForm =>
  Object.fromEntries(
    Object.entries(n).map(([k, v]) => [k, v === null || v === undefined ? "" : String(v)]),
  ) as NoteForm;

export function ConsultationView({
  c,
  tests,
  drugs,
  can,
}: {
  c: ConsultationDetail;
  tests: Test[];
  drugs: Drug[];
  can: Record<Permission, boolean>;
}) {
  const draftKey = `tol:consultation:${c.id}`;
  const saved = React.useMemo(() => toForm(c.note), [c.note]);
  const [form, setForm] = React.useState<NoteForm>(saved);
  // Restore an unsaved draft from this device (power cut, lost connection) after hydration.
  React.useEffect(() => {
    const t = setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(draftKey);
        if (raw) {
          setForm((f) => ({ ...f, ...JSON.parse(raw) }));
          toast.info("Restored unsaved changes from this device.");
        }
      } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, [draftKey]);
  const [ordering, setOrdering] = React.useState(false);
  const [prescribing, setPrescribing] = React.useState(false);
  const [cancelling, setCancelling] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const open = c.status === "open";
  const editable = open && can.consult;
  const dirty = (Object.keys(saved) as (keyof NoteForm)[]).some((k) => (form[k] ?? "") !== (saved[k] ?? ""));

  const set = (k: keyof NoteForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const next = { ...form, [k]: e.target.value };
    setForm(next);
    try {
      window.localStorage.setItem(draftKey, JSON.stringify(next));
    } catch {}
  };

  const save = React.useCallback(
    async (quiet = false) => {
      const r = await saveConsultation({ id: c.id, ...form }).catch(() => null);
      if (!r) {
        toast.error("Couldn't reach the server. Your note is kept on this device; save again when you're back online.");
        return false;
      }
      if (!r.ok) {
        toast.error(r.error);
        return false;
      }
      try {
        window.localStorage.removeItem(draftKey);
      } catch {}
      if (!quiet) toast.success("Saved");
      return true;
    },
    [c.id, form, draftKey],
  );

  // ⌘S / Ctrl+S saves the note.
  React.useEffect(() => {
    if (!editable) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        start(async () => void (await save()));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editable, save]);

  const bmi =
    Number(form.weightKg) > 0 && Number(form.heightCm) > 0
      ? Number(form.weightKg) / (Number(form.heightCm) / 100) ** 2
      : null;

  const vital = (k: keyof NoteForm, label: string, unit: string) => (
    <FormField id={`v-${k}`} label={label} hint={unit}>
      <Input
        id={`v-${k}`}
        inputMode="decimal"
        value={form[k]}
        onChange={set(k)}
        readOnly={!editable}
        className="tabular"
      />
    </FormField>
  );
  const text = (k: keyof NoteForm, label: string, rows: number, placeholder?: string) => (
    <FormField id={`n-${k}`} label={label}>
      <Textarea
        id={`n-${k}`}
        rows={rows}
        value={form[k]}
        onChange={set(k)}
        readOnly={!editable}
        placeholder={editable ? placeholder : undefined}
      />
    </FormField>
  );

  return (
    <>
      <Link
        href="/consultations"
        className="mb-4 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Consultations
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-[-0.015em] sm:text-2xl">
              <Link href={`/patients/${c.patient.mrn}`} className="hover:underline">
                {c.patient.name}
              </Link>
            </h1>
            <StatusChip tone={open ? "info" : "neutral"}>{open ? "Open" : "Closed"}</StatusChip>
          </div>
          <p className="mt-1 text-muted-foreground">
            <span className="font-mono">{c.patient.mrn}</span> · {c.patient.sex === "F" ? "Female" : "Male"}
            {c.patient.age !== null ? `, ${c.patient.age} yrs` : ""} · {c.patient.hmo ?? "Self-pay"}
            {c.patient.genotype ? ` · ${c.patient.genotype}` : ""}
            {c.patient.bloodGroup ? ` · ${c.patient.bloodGroup}` : ""}
          </p>
          <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
            <span className="font-mono">{c.number}</span> · {formatDateTime(c.createdAt)}
            {c.doctor ? ` · ${c.doctor}` : ""}
          </p>
          {c.patient.allergies.length ? (
            <p className="mt-2 inline-block rounded-md bg-danger-soft px-2 py-1 text-[0.8125rem] font-medium text-destructive">
              Allergy: {c.patient.allergies.join(", ")}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {c.invoiceId ? (
            <Button asChild variant="outline" className="h-9">
              <Link href={`/billing/${c.invoiceId}`}>Bill</Link>
            </Button>
          ) : null}
          <Button asChild variant="outline" className="h-9 gap-1.5">
            <a href={`/print/consultation/${c.id}`} target="_blank" rel="noreferrer">
              <Printer />
              Print
            </a>
          </Button>
          {open && can.closeConsult ? (
            <Button
              className="h-9 gap-1.5"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  if (dirty && !(await save(true))) return;
                  const r = await closeConsultation(c.id).catch(() => null);
                  if (!r) return void toast.error("Couldn't reach the server. Try again.");
                  if (!r.ok) return void toast.error(r.error);
                  toast.success("Consultation closed");
                })
              }
            >
              <Lock />
              Close consultation
            </Button>
          ) : null}
          {!open && can.closeConsult ? (
            <Button
              variant="outline"
              className="h-9 gap-1.5"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await reopenConsultation(c.id).catch(() => null);
                  if (!r) return void toast.error("Couldn't reach the server. Try again.");
                  if (!r.ok) return void toast.error(r.error);
                  toast.success("Reopened");
                })
              }
            >
              <Unlock />
              Reopen
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <form
          noValidate
          className="space-y-6 lg:col-span-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => void (await save()));
          }}
        >
          <section className="rounded-lg border bg-card p-4 sm:p-5">
            <h2 className="mb-3 text-sm font-semibold">Vital signs</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {vital("temperature", "Temp", "°C")}
              {vital("pulse", "Pulse", "beats/min")}
              {vital("bpSystolic", "BP systolic", "mmHg")}
              {vital("bpDiastolic", "BP diastolic", "mmHg")}
              {vital("respRate", "Resp rate", "/min")}
              {vital("spo2", "SpO₂", "%")}
              {vital("weightKg", "Weight", "kg")}
              {vital("heightCm", "Height", bmi ? `cm · BMI ${bmi.toFixed(1)}` : "cm")}
            </div>
          </section>
          <section className="space-y-4 rounded-lg border bg-card p-4 sm:p-5">
            {text("complaint", "Presenting complaint", 2)}
            {text("history", "History", 4, "History of presenting complaint, past medical, drug and family history")}
            {text("examination", "Examination", 4, "General and systemic examination findings")}
            <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
              <FormField
                id="n-diagnosis"
                label="Diagnosis"
                hint={open ? "Needed to close the consultation" : undefined}
              >
                <Input
                  id="n-diagnosis"
                  value={form.diagnosis}
                  onChange={set("diagnosis")}
                  readOnly={!editable}
                  placeholder={editable ? "e.g. Uncomplicated malaria" : undefined}
                />
              </FormField>
              <FormField id="n-code" label="ICD-10 code" optional>
                <Input
                  id="n-code"
                  value={form.diagnosisCode}
                  onChange={set("diagnosisCode")}
                  readOnly={!editable}
                  className="font-mono uppercase"
                  placeholder={editable ? "B54" : undefined}
                />
              </FormField>
            </div>
            {text("plan", "Plan", 3, "Treatment, advice, referrals")}
            <div className="max-w-48">
              <FormField id="n-follow" label="Follow-up" optional>
                <Input
                  id="n-follow"
                  type="date"
                  value={form.followUpDate}
                  onChange={set("followUpDate")}
                  readOnly={!editable}
                />
              </FormField>
            </div>
          </section>
          {editable ? (
            <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border">
              <span className="mr-auto text-[0.8125rem] text-muted-foreground">
                {dirty ? "Unsaved changes are kept on this device until you save." : "All changes saved."}
              </span>
              <Button type="submit" disabled={pending || !dirty}>
                {pending ? <Loader2 className="animate-spin" /> : <Check />}
                Save note
              </Button>
            </div>
          ) : null}
        </form>

        <aside className="space-y-6">
          <section className="rounded-lg border bg-card">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="text-sm font-semibold">Tests</h2>
              {can.orderLab ? (
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setOrdering(true)}>
                  <FlaskConical />
                  Order tests
                </Button>
              ) : null}
            </div>
            {c.labs.length === 0 ? (
              <p className="px-4 py-5 text-center text-[0.8125rem] text-muted-foreground">No tests ordered.</p>
            ) : (
              <ul className="divide-y">
                {c.labs.map((o) => (
                  <li key={o.id} className="px-4 py-3">
                    <Link
                      href={`/laboratory/${o.id}`}
                      className="flex items-center justify-between gap-2 hover:underline"
                    >
                      <span className="font-mono text-[0.8125rem]">{o.number}</span>
                      <StatusChip tone={LAB_STATUS[o.status].tone}>{LAB_STATUS[o.status].label}</StatusChip>
                    </Link>
                    <ul className="mt-1.5 space-y-0.5 text-[0.8125rem]">
                      {o.results.map((r) => (
                        <li key={r.test} className="flex justify-between gap-2">
                          <span className="text-muted-foreground">{r.test}</span>
                          <span
                            className={cn(
                              "tabular",
                              r.flag && r.flag !== "normal" && "font-semibold",
                              r.flag === "critical" && "text-destructive",
                            )}
                          >
                            {o.status === "released" ? r.value || "—" : "…"}
                            {o.status === "released" && r.flag && r.flag !== "normal" ? ` (${FLAG[r.flag].label})` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border bg-card">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="text-sm font-semibold">Prescriptions</h2>
              {can.prescribe && open ? (
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setPrescribing(true)}>
                  <Pill />
                  Prescribe
                </Button>
              ) : null}
            </div>
            {c.prescriptions.length === 0 ? (
              <p className="px-4 py-5 text-center text-[0.8125rem] text-muted-foreground">Nothing prescribed.</p>
            ) : (
              <ul className="divide-y">
                {c.prescriptions.map((r) => (
                  <li key={r.id} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <StatusChip
                        tone={r.status === "pending" ? "warning" : r.status === "dispensed" ? "success" : "neutral"}
                      >
                        {r.status === "pending"
                          ? "Waiting at pharmacy"
                          : r.status === "dispensed"
                            ? "Dispensed"
                            : "Cancelled"}
                      </StatusChip>
                      {r.status === "pending" && (can.prescribe || can.pharmacy) ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1 text-muted-foreground"
                          onClick={() => setCancelling(r.id)}
                        >
                          <X className="size-3.5" />
                          Cancel
                        </Button>
                      ) : null}
                    </div>
                    <ul
                      className={cn(
                        "mt-1.5 space-y-1 text-[0.8125rem]",
                        r.status === "cancelled" && "text-muted-foreground line-through",
                      )}
                    >
                      {r.items.map((i) => (
                        <li key={i.id}>
                          <span className="font-medium">{i.drug}</span> × {i.quantity} {i.unit}
                          {i.instructions ? (
                            <span className="block text-muted-foreground">{i.instructions}</span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                    {r.notes ? <p className="mt-1 text-xs text-muted-foreground">{r.notes}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {c.previous.length ? (
            <section className="rounded-lg border bg-card">
              <h2 className="border-b px-4 py-3 text-sm font-semibold">Previous visits</h2>
              <ul className="divide-y text-[0.8125rem]">
                {c.previous.map((p) => (
                  <li key={p.id}>
                    <Link href={`/consultations/${p.id}`} className="block px-4 py-2.5 hover:bg-muted/50">
                      <span className="font-medium">{p.diagnosis ?? p.complaint}</span>
                      <span className="block text-muted-foreground">{formatDate(p.createdAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>

      <Sheet open={ordering} onOpenChange={setOrdering}>
        <SheetContent className="gap-0 sm:max-w-lg">
          {ordering ? <OrderTestsForm c={c} tests={tests} onDone={() => setOrdering(false)} /> : null}
        </SheetContent>
      </Sheet>
      <Sheet open={prescribing} onOpenChange={setPrescribing}>
        <SheetContent className="gap-0 sm:max-w-xl">
          {prescribing ? <PrescribeForm c={c} drugs={drugs} onDone={() => setPrescribing(false)} /> : null}
        </SheetContent>
      </Sheet>
      <ReasonDialog
        open={!!cancelling}
        onOpenChange={(o) => !o && setCancelling(null)}
        title="Cancel this prescription?"
        description="The pharmacy will no longer see it."
        confirm="Cancel prescription"
        action={(reason) => cancelPrescription(cancelling!, reason)}
        success="Prescription cancelled"
      />
    </>
  );
}

function OrderTestsForm({ c, tests, onDone }: { c: ConsultationDetail; tests: Test[]; onDone: () => void }) {
  const [chosen, setChosen] = React.useState<Set<number>>(new Set());
  const [q, setQ] = React.useState("");
  const [payer, setPayer] = React.useState<"patient" | "hmo">(c.patient.hmo ? "hmo" : "patient");
  const [auth, setAuth] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const query = q.trim().toLowerCase();
  const visible = tests.filter((t) => !query || t.name.toLowerCase().includes(query));
  const total = tests.filter((t) => chosen.has(t.id)).reduce((s, t) => s + t.price, 0);
  return (
    <form
      noValidate
      className="flex h-full min-h-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (!chosen.size) return setError("Choose at least one test.");
        start(async () => {
          const r = await orderLabsForConsultation({
            consultationId: c.id,
            testIds: [...chosen],
            payer,
            authCode: auth,
          }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success(`${r.data.number} sent to the lab`);
          onDone();
        });
      }}
    >
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold">Order tests</SheetTitle>
        <SheetDescription>
          For {c.patient.name}. Results appear on this consultation when the lab releases them.
        </SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Find a test"
            aria-label="Find a test"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-9"
            autoFocus
          />
        </div>
        <ul className="max-h-80 divide-y overflow-y-auto rounded-md border">
          {visible.map((t) => (
            <li key={t.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/60">
                <Checkbox
                  checked={chosen.has(t.id)}
                  onCheckedChange={(v) =>
                    setChosen((s) => {
                      const n = new Set(s);
                      if (v) n.add(t.id);
                      else n.delete(t.id);
                      return n;
                    })
                  }
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{t.name}</span>
                  <span className="block text-xs text-muted-foreground">{t.sample}</span>
                </span>
                <span className="tabular text-[0.8125rem]">{formatNaira(t.price)}</span>
              </label>
            </li>
          ))}
        </ul>
        <PayerFields hmo={c.patient.hmo} payer={payer} onPayer={setPayer} authCode={auth} onAuthCode={setAuth} />
        <FormError>{error}</FormError>
      </div>
      <SheetFooter className="flex-row items-center justify-end gap-2 border-t p-5">
        <span className="mr-auto tabular text-[0.8125rem] text-muted-foreground">{formatNaira(total)}</span>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Send to lab
        </Button>
      </SheetFooter>
    </form>
  );
}

type RxLine = { key: string; drug: Drug; quantity: string; instructions: string };

function PrescribeForm({ c, drugs, onDone }: { c: ConsultationDetail; drugs: Drug[]; onDone: () => void }) {
  const [lines, setLines] = React.useState<RxLine[]>([]);
  const [q, setQ] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const label = (d: Drug) => [d.name, d.strength].filter(Boolean).join(" ");
  const query = q.trim().toLowerCase();
  const matches = query
    ? drugs.filter((d) => label(d).toLowerCase().includes(query) && !lines.some((l) => l.drug.id === d.id)).slice(0, 6)
    : [];
  const add = (d: Drug) => {
    setLines((ls) => [...ls, { key: crypto.randomUUID(), drug: d, quantity: "", instructions: "" }]);
    setQ("");
  };
  const update = (key: string, patch: Partial<RxLine>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  return (
    <form
      noValidate
      className="flex h-full min-h-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (!lines.length) return setError("Add at least one drug.");
        if (lines.some((l) => !(Number(l.quantity) > 0))) return setError("Enter a quantity for every drug.");
        if (lines.some((l) => !l.instructions.trim())) return setError("Write directions for every drug.");
        start(async () => {
          const r = await prescribe(
            c.id,
            lines.map((l) => ({ drugId: l.drug.id, quantity: Number(l.quantity), instructions: l.instructions })),
            notes,
          ).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success("Prescription sent to the pharmacy");
          onDone();
        });
      }}
    >
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold">Prescribe</SheetTitle>
        <SheetDescription>
          It goes to the pharmacy&apos;s queue; they dispense and bill it.
          {c.patient.allergies.length ? (
            <span className="mt-1 block font-medium text-destructive">Allergy: {c.patient.allergies.join(", ")}</span>
          ) : null}
        </SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Type a drug name"
            aria-label="Find a drug"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches[0]) {
                e.preventDefault();
                add(matches[0]);
              }
            }}
            className="pl-9"
            autoFocus
            autoComplete="off"
          />
        </div>
        {matches.length ? (
          <ul className="divide-y overflow-hidden rounded-md border">
            {matches.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => add(d)}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-accent"
                >
                  <span className="min-w-0 flex-1 truncate font-medium">{label(d)}</span>
                  <span
                    className={cn("tabular text-xs", d.onHand === 0 ? "text-destructive" : "text-muted-foreground")}
                  >
                    {d.onHand === 0 ? "Out of stock" : `${d.onHand} ${d.unit} in stock`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : query ? (
          <p className="text-[0.8125rem] text-muted-foreground">Not in the pharmacy catalogue.</p>
        ) : null}
        {lines.length ? (
          <ul className="divide-y rounded-md border">
            {lines.map((l) => (
              <li key={l.key} className="space-y-2 px-3 py-3">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-medium">{label(l.drug)}</span>
                  <Input
                    aria-label={`Quantity of ${label(l.drug)}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    placeholder="Qty"
                    value={l.quantity}
                    onChange={(e) => update(l.key, { quantity: e.target.value })}
                    className="w-20 text-right tabular"
                  />
                  <span className="w-12 text-xs text-muted-foreground">{l.drug.unit}</span>
                  <button
                    type="button"
                    onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                    className="flex size-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-destructive"
                    aria-label={`Remove ${label(l.drug)}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <Input
                  aria-label={`Directions for ${label(l.drug)}`}
                  placeholder="Directions, e.g. 1 tablet three times daily for 5 days"
                  value={l.instructions}
                  onChange={(e) => update(l.key, { instructions: e.target.value })}
                />
                {l.drug.onHand < Number(l.quantity) ? (
                  <p className="text-xs text-warning-ink">
                    Only {l.drug.onHand} {l.drug.unit} in stock now; the pharmacy can adjust.
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        <FormField id="rx-notes" label="Note to the pharmacist" optional>
          <Textarea id="rx-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormField>
        <FormError>{error}</FormError>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-5">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Send to pharmacy
        </Button>
      </SheetFooter>
    </form>
  );
}
