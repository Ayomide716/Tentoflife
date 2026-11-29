"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { PatientPicker, type PickedPatient } from "@/components/patient-picker";
import { PayerFields } from "@/components/payer-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { admitPatient } from "@/lib/actions/wards";
import type { BoardWard } from "@/lib/wards";

export function AdmitSheet({
  open,
  onOpenChange,
  wards,
  bedId,
  initialPatient,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  wards: BoardWard[];
  bedId: number | null;
  initialPatient: PickedPatient | null;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        {open ? (
          <AdmitForm wards={wards} bedId={bedId} initialPatient={initialPatient} onDone={() => onOpenChange(false)} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

export function FreeBedSelect({
  wards,
  value,
  onChange,
  id,
}: {
  wards: BoardWard[];
  value: string;
  onChange: (v: string) => void;
  id: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="Choose a free bed" />
      </SelectTrigger>
      <SelectContent className="max-h-80">
        {wards.map((w) => {
          const free = w.beds.filter((b) => !b.admission);
          if (!free.length) return null;
          return (
            <SelectGroup key={w.id}>
              <SelectLabel>{w.name}</SelectLabel>
              {free.map((b) => (
                <SelectItem key={b.id} value={String(b.id)}>
                  {b.label}
                </SelectItem>
              ))}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}

function AdmitForm({
  wards,
  bedId,
  initialPatient,
  onDone,
}: {
  wards: BoardWard[];
  bedId: number | null;
  initialPatient: PickedPatient | null;
  onDone: () => void;
}) {
  const router = useRouter();
  const [patient, setPatient] = React.useState<PickedPatient | null>(initialPatient);
  const [bed, setBed] = React.useState(bedId ? String(bedId) : "");
  const [reason, setReason] = React.useState("");
  const [doctor, setDoctor] = React.useState("");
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
        if (!bed) return setError("Choose a bed.");
        if (!reason.trim()) return setError("Enter the reason for admission.");
        start(async () => {
          const r = await admitPatient({
            patientId: patient.id,
            bedId: Number(bed),
            reason,
            doctor,
            payer,
            authCode: auth,
          }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success(`${patient.name} admitted (${r.data.number})`);
          onDone();
          router.push(`/wards/${r.data.id}`);
        });
      }}
    >
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold">Admit patient</SheetTitle>
        <SheetDescription>
          A ward bill opens now. Bed days are added to it at discharge; take deposits against it any time.
        </SheetDescription>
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
        <FormField id="bed" label="Bed">
          <FreeBedSelect id="bed" wards={wards} value={bed} onChange={setBed} />
        </FormField>
        <FormField id="reason" label="Reason for admission">
          <Textarea
            id="reason"
            rows={2}
            placeholder="e.g. Severe malaria with dehydration"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </FormField>
        <FormField id="doctor" label="Attending doctor">
          <Input id="doctor" placeholder="e.g. Dr Okafor" value={doctor} onChange={(e) => setDoctor(e.target.value)} />
        </FormField>
        {patient ? (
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
          Admit
        </Button>
      </SheetFooter>
    </form>
  );
}
