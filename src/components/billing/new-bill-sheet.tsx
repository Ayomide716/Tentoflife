"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormError } from "@/components/form-field";
import { PatientPicker, type PickedPatient } from "@/components/patient-picker";
import { PayerFields } from "@/components/payer-fields";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { createBill } from "@/lib/actions/billing";
import { ItemEditor, toBillItems, type EditorItem, type Service } from "./item-editor";

export function NewBillSheet({
  open,
  onOpenChange,
  services,
  initialPatient = null,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  services: Service[];
  initialPatient?: PickedPatient | null;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        {open ? (
          <NewBillForm services={services} initialPatient={initialPatient} onDone={() => onOpenChange(false)} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function NewBillForm({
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
  const [payer, setPayer] = React.useState<"patient" | "hmo">(initialPatient?.hmo ? "hmo" : "patient");
  const [auth, setAuth] = React.useState("");
  const [items, setItems] = React.useState<EditorItem[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!patient) return setError("Choose the patient.");
    if (items.length === 0) return setError("Add at least one item.");
    start(async () => {
      const r = await createBill({ patientId: patient.id, payer, authCode: auth, items: toBillItems(items) }).catch(
        () => null,
      );
      if (!r) return setError("Couldn't reach the server. Try again.");
      if (!r.ok) return setError(r.error);
      toast.success("Bill created");
      onDone();
      router.push(`/billing/${r.data.id}`);
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold tracking-[-0.01em]">New bill</SheetTitle>
        <SheetDescription>Bill services from the price list, or add other items with their own price.</SheetDescription>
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
        <div className="space-y-1.5">
          <span className="text-sm font-medium">Items</span>
          <ItemEditor services={services} items={items} onChange={setItems} hmoNote={payer === "hmo"} />
        </div>
        <FormError>{error}</FormError>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-5">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          {pending ? "Saving…" : "Create bill"}
        </Button>
      </SheetFooter>
    </form>
  );
}
