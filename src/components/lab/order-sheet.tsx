"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { PatientPicker, type PickedPatient } from "@/components/patient-picker";
import { PayerFields } from "@/components/payer-fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { orderTests } from "@/lib/actions/lab";
import { formatNaira } from "@/lib/format";
import type { LabTest } from "@/lib/lab";

export function OrderSheet({
  open,
  onOpenChange,
  tests,
  initialPatient,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  tests: LabTest[];
  initialPatient: PickedPatient | null;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        {open ? <OrderForm tests={tests} initialPatient={initialPatient} onDone={() => onOpenChange(false)} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function OrderForm({
  tests,
  initialPatient,
  onDone,
}: {
  tests: LabTest[];
  initialPatient: PickedPatient | null;
  onDone: () => void;
}) {
  const router = useRouter();
  const [patient, setPatient] = React.useState<PickedPatient | null>(initialPatient);
  const [payer, setPayer] = React.useState<"patient" | "hmo">(initialPatient?.hmo ? "hmo" : "patient");
  const [auth, setAuth] = React.useState("");
  const [chosen, setChosen] = React.useState<Set<number>>(new Set());
  const [q, setQ] = React.useState("");
  const [requestedBy, setRequestedBy] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();

  const query = q.trim().toLowerCase();
  const visible = tests.filter(
    (t) => !query || t.name.toLowerCase().includes(query) || t.code.toLowerCase().includes(query),
  );
  const total = tests.filter((t) => chosen.has(t.id)).reduce((s, t) => s + t.price, 0);
  const toggle = (id: number, on: boolean) =>
    setChosen((c) => {
      const n = new Set(c);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  return (
    <form
      noValidate
      className="flex h-full min-h-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        if (!patient) return setError("Choose the patient.");
        if (!chosen.size) return setError("Choose at least one test.");
        start(async () => {
          const r = await orderTests({
            patientId: patient.id,
            testIds: [...chosen],
            requestedBy,
            notes,
            payer,
            authCode: auth,
          }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success(`${r.data.number} ordered. The bill is with the cashier.`);
          onDone();
          router.push(`/laboratory/${r.data.id}`);
        });
      }}
    >
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold">Order tests</SheetTitle>
        <SheetDescription>The tests are billed straight away and appear on the lab worklist.</SheetDescription>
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
        {patient ? (
          <PayerFields hmo={patient.hmo} payer={payer} onPayer={setPayer} authCode={auth} onAuthCode={setAuth} />
        ) : null}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="test-search">Tests</Label>
            <span className="tabular text-[0.8125rem] text-muted-foreground">
              {chosen.size} chosen · {formatNaira(total)}
            </span>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="test-search"
              placeholder="Find a test"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>
          <ul className="max-h-72 divide-y overflow-y-auto rounded-md border">
            {visible.map((t) => (
              <li key={t.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/60">
                  <Checkbox checked={chosen.has(t.id)} onCheckedChange={(c) => toggle(t.id, c === true)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{t.name}</span>
                    <span className="block text-xs text-muted-foreground">{t.sample_type}</span>
                  </span>
                  <span className="tabular text-[0.8125rem]">{formatNaira(t.price)}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
        <FormField id="requested-by" label="Requested by">
          <Input
            id="requested-by"
            placeholder="e.g. Dr Okafor"
            value={requestedBy}
            onChange={(e) => setRequestedBy(e.target.value)}
          />
        </FormField>
        <FormField id="notes" label="Clinical notes" hint="Optional">
          <Textarea
            id="notes"
            rows={2}
            placeholder="e.g. Fever for 3 days, ?malaria"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FormField>
        <FormError>{error}</FormError>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-5">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Order {chosen.size ? `${chosen.size} test${chosen.size === 1 ? "" : "s"}` : "tests"}
        </Button>
      </SheetFooter>
    </form>
  );
}
