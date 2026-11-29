"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { PatientPicker, type PickedPatient } from "@/components/patient-picker";
import { PayerFields } from "@/components/payer-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { dispensePrescription } from "@/lib/actions/consultations";
import { dispenseDrugs } from "@/lib/actions/pharmacy";
import type { PendingPrescription } from "@/lib/consultations";
import { formatNaira } from "@/lib/format";
import type { DrugStock } from "@/lib/pharmacy";
import { cn } from "@/lib/utils";
import { drugLabel } from "./drug-label";

type Line = { key: string; drug: DrugStock; quantity: string; instructions: string };

export function DispenseSheet({
  open,
  onOpenChange,
  stock,
  initialPatient,
  prescription = null,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  stock: DrugStock[];
  initialPatient: PickedPatient | null;
  prescription?: PendingPrescription | null;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 sm:max-w-xl">
        {open ? (
          <DispenseForm
            stock={stock}
            initialPatient={prescription ? prescription.patient : initialPatient}
            prescription={prescription}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function DispenseForm({
  stock,
  initialPatient,
  prescription,
  onDone,
}: {
  stock: DrugStock[];
  initialPatient: PickedPatient | null;
  prescription: PendingPrescription | null;
  onDone: () => void;
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState<"patient" | "walkin">("patient");
  const [patient, setPatient] = React.useState<PickedPatient | null>(initialPatient);
  const [walkIn, setWalkIn] = React.useState("");
  const [prescriber, setPrescriber] = React.useState(prescription?.doctor ?? "");
  const [payer, setPayer] = React.useState<"patient" | "hmo">(initialPatient?.hmo ? "hmo" : "patient");
  const [auth, setAuth] = React.useState("");
  const [lines, setLines] = React.useState<Line[]>(() =>
    (prescription?.items ?? []).flatMap((i) => {
      const drug = stock.find((d) => d.id === i.drugId);
      return drug
        ? [{ key: crypto.randomUUID(), drug, quantity: String(i.quantity), instructions: i.instructions }]
        : [];
    }),
  );
  const [q, setQ] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();

  const query = q.trim().toLowerCase();
  const matches = query
    ? stock
        .filter((d) => d.active && drugLabel(d).toLowerCase().includes(query) && !lines.some((l) => l.drug.id === d.id))
        .slice(0, 6)
    : [];
  const add = (d: DrugStock) => {
    setLines((ls) => [...ls, { key: crypto.randomUUID(), drug: d, quantity: "", instructions: "" }]);
    setQ("");
  };
  const update = (key: string, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const total = lines.reduce((t, l) => t + (Number(l.quantity) || 0) * l.drug.selling_price, 0);
  const short = lines.filter((l) => Number(l.quantity) > l.drug.on_hand);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === "patient" && !patient) return setError("Choose the patient, or switch to walk-in.");
    if (mode === "walkin" && !walkIn.trim()) return setError("Enter the customer's name.");
    if (!lines.length) return setError("Add at least one drug.");
    if (lines.some((l) => !(Number(l.quantity) > 0))) return setError("Enter a quantity for every drug.");
    start(async () => {
      if (prescription) {
        const r = await dispensePrescription({
          prescriptionId: prescription.id,
          payer,
          authCode: auth,
          items: lines.map((l) => ({ drugId: l.drug.id, quantity: Number(l.quantity), instructions: l.instructions })),
        }).catch(() => null);
        if (!r) return setError("Couldn't reach the server. Try again.");
        if (!r.ok) return setError(r.error);
        toast.success(`Dispensed (${r.data.number}). Bill sent to the cashier.`, {
          action: { label: "Open bill", onClick: () => router.push(`/billing/${r.data.invoiceId}`) },
        });
        return onDone();
      }
      const r = await dispenseDrugs({
        patientId: mode === "patient" ? patient!.id : null,
        customerName: mode === "walkin" ? walkIn : undefined,
        prescriber,
        payer: mode === "patient" ? payer : "patient",
        authCode: auth,
        items: lines.map((l) => ({ drugId: l.drug.id, quantity: Number(l.quantity), instructions: l.instructions })),
      }).catch(() => null);
      if (!r) return setError("Couldn't reach the server. Try again.");
      if (!r.ok) return setError(r.error);
      toast.success(`Dispensed (${r.data.number}). Bill sent to the cashier.`, {
        action: { label: "Open bill", onClick: () => router.push(`/billing/${r.data.invoiceId}`) },
      });
      onDone();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold">Dispense</SheetTitle>
        <SheetDescription>
          Stock is taken from the batch that expires first, and the bill goes to the cashier.
        </SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {prescription ? (
          <div className="rounded-md border bg-info-soft px-3 py-2 text-[0.8125rem]">
            Prescribed by <span className="font-medium">{prescription.doctor ?? "a doctor"}</span>
            {prescription.diagnosis ? ` for ${prescription.diagnosis}` : ""}. Change quantities if stock is short.
            {prescription.notes ? <span className="mt-1 block">Note: {prescription.notes}</span> : null}
          </div>
        ) : null}
        <div
          className={cn("flex rounded-md border p-0.5 text-[0.8125rem]", prescription && "hidden")}
          role="radiogroup"
          aria-label="Customer"
        >
          {(
            [
              ["patient", "Registered patient"],
              ["walkin", "Walk-in customer"],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={mode === v}
              onClick={() => setMode(v)}
              className={cn(
                "flex-1 rounded px-3 py-1.5 font-medium",
                mode === v ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {l}
            </button>
          ))}
        </div>
        {mode === "patient" ? (
          <>
            <div className={cn("space-y-1.5", prescription && "pointer-events-none")}>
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
            {patient ? (
              <PayerFields hmo={patient.hmo} payer={payer} onPayer={setPayer} authCode={auth} onAuthCode={setAuth} />
            ) : null}
          </>
        ) : (
          <FormField id="walkin" label="Customer name">
            <Input id="walkin" value={walkIn} onChange={(e) => setWalkIn(e.target.value)} autoFocus />
          </FormField>
        )}
        <FormField id="prescriber" label="Prescribed by" hint="Optional">
          <Input
            id="prescriber"
            placeholder="e.g. Dr Okafor"
            value={prescriber}
            onChange={(e) => setPrescriber(e.target.value)}
          />
        </FormField>

        <div className="space-y-2">
          <Label htmlFor="drug-search">Drugs</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="drug-search"
              placeholder="Type a drug name"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches[0]) {
                  e.preventDefault();
                  add(matches[0]);
                }
              }}
              className="pl-9"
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
                    <span className="min-w-0 flex-1 truncate font-medium">{drugLabel(d)}</span>
                    <span
                      className={cn("tabular text-xs", d.on_hand === 0 ? "text-destructive" : "text-muted-foreground")}
                    >
                      {d.on_hand} {d.unit} · {formatNaira(d.selling_price)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : query ? (
            <p className="text-[0.8125rem] text-muted-foreground">No drug matches. Add it to the catalogue first.</p>
          ) : null}

          {lines.length ? (
            <ul className="divide-y rounded-md border">
              {lines.map((l) => {
                const over = Number(l.quantity) > l.drug.on_hand;
                return (
                  <li key={l.key} className="space-y-2 px-3 py-3">
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate font-medium">{drugLabel(l.drug)}</span>
                      <Input
                        aria-label={`Quantity of ${drugLabel(l.drug)}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        placeholder="Qty"
                        value={l.quantity}
                        onChange={(e) => update(l.key, { quantity: e.target.value })}
                        className={cn("h-8 w-20 text-right tabular", over && "border-destructive")}
                      />
                      <span className="w-12 text-xs text-muted-foreground">{l.drug.unit}</span>
                      <span className="w-20 text-right tabular">
                        {formatNaira((Number(l.quantity) || 0) * l.drug.selling_price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                        className="flex size-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-destructive"
                        aria-label={`Remove ${drugLabel(l.drug)}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <Input
                      aria-label={`Directions for ${drugLabel(l.drug)}`}
                      placeholder="Directions, e.g. 1 tablet three times daily for 5 days"
                      value={l.instructions}
                      onChange={(e) => update(l.key, { instructions: e.target.value })}
                      className="h-8"
                    />
                    {over ? (
                      <p className="text-xs text-destructive">
                        Only {l.drug.on_hand} {l.drug.unit} in date.
                      </p>
                    ) : null}
                  </li>
                );
              })}
              <li className="flex justify-between px-3 py-2.5">
                <span className="font-medium">Total</span>
                <span className="tabular text-base font-semibold">{formatNaira(total)}</span>
              </li>
            </ul>
          ) : null}
        </div>
        <FormError>{error}</FormError>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-5">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending || short.length > 0}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Dispense and bill
        </Button>
      </SheetFooter>
    </form>
  );
}
