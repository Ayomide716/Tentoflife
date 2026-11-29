"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveHospital } from "@/lib/actions/settings";

type Values = { name: string; address: string; phone: string; email: string; receiptFooter: string };

export function HospitalForm({ initial, canEdit }: { initial: Values; canEdit: boolean }) {
  const [v, setV] = React.useState(initial);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((x) => ({ ...x, [k]: e.target.value }));
  return (
    <form
      noValidate
      className="max-w-xl space-y-4 rounded-lg border bg-card p-5 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveHospital(v).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          setError(null);
          toast.success("Hospital details saved");
        });
      }}
    >
      <fieldset disabled={!canEdit} className="space-y-4">
        <FormField id="h-name" label="Name">
          <Input id="h-name" value={v.name} onChange={set("name")} />
        </FormField>
        <FormField id="h-address" label="Address">
          <Input id="h-address" value={v.address} onChange={set("address")} placeholder="Street, town, state" />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="h-phone" label="Phone">
            <Input id="h-phone" type="tel" value={v.phone} onChange={set("phone")} />
          </FormField>
          <FormField id="h-email" label="Email">
            <Input id="h-email" type="email" value={v.email} onChange={set("email")} />
          </FormField>
        </div>
        <FormField id="h-footer" label="Receipt footer" hint="Bottom of every receipt">
          <Textarea id="h-footer" rows={2} value={v.receiptFooter} onChange={set("receiptFooter")} />
        </FormField>
      </fieldset>
      <FormError>{error}</FormError>
      {canEdit ? (
        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : null}
            Save
          </Button>
        </div>
      ) : (
        <p className="text-[0.8125rem] text-muted-foreground">Only administrators can change these.</p>
      )}
    </form>
  );
}
