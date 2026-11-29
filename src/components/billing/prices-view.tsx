"use client";

import * as React from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { saveService } from "@/lib/actions/billing";
import type { Service } from "@/lib/billing";
import { formatNaira } from "@/lib/format";

const CATEGORIES = [
  ["registration", "Registration"],
  ["consultation", "Consultation"],
  ["procedure", "Procedure"],
  ["imaging", "Imaging"],
  ["nursing", "Nursing"],
  ["other", "Other"],
] as const;

export function PricesView({ services, canEdit }: { services: Service[]; canEdit: boolean }) {
  const [editing, setEditing] = React.useState<Service | "new" | null>(null);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <p className="max-w-xl text-muted-foreground">
          Services billed at the front desk and cashier. Drug prices live in Pharmacy, test prices in Laboratory and bed
          rates in Wards.
        </p>
        {canEdit ? (
          <Button className="h-9 gap-1.5 sm:ml-auto" onClick={() => setEditing("new")}>
            <Plus />
            Add service
          </Button>
        ) : null}
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-left">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="py-2.5 pr-3 pl-4 font-medium sm:pl-5">Service</th>
              <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Category</th>
              <th className="px-3 py-2.5 text-right font-medium">Price</th>
              {canEdit ? <th className="w-12 py-2.5 pr-3" /> : null}
            </tr>
          </thead>
          <tbody className="divide-y">
            {services.map((s) => (
              <tr key={s.id} className={s.active ? "" : "text-muted-foreground"}>
                <td className="py-2.5 pr-3 pl-4 sm:pl-5">
                  <span className="font-medium">{s.name}</span>{" "}
                  {s.active ? null : <StatusChip className="ml-1">Not offered</StatusChip>}
                </td>
                <td className="hidden px-3 py-2.5 text-muted-foreground capitalize sm:table-cell">{s.category}</td>
                <td className="px-3 py-2.5 text-right tabular">{formatNaira(s.price)}</td>
                {canEdit ? (
                  <td className="py-2.5 pr-3 text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label={`Edit ${s.name}`}
                      onClick={() => setEditing(s)}
                    >
                      <Pencil />
                    </Button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          {editing ? (
            <ServiceForm service={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ServiceForm({ service, onDone }: { service: Service | null; onDone: () => void }) {
  const [name, setName] = React.useState(service?.name ?? "");
  const [category, setCategory] = React.useState(service?.category ?? "consultation");
  const [price, setPrice] = React.useState(String(service?.price ?? ""));
  const [active, setActive] = React.useState(service?.active ?? true);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveService({
            id: service?.id,
            name,
            category: category as "consultation",
            price: Number(price),
            active,
          }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success("Price list updated");
          onDone();
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>{service ? "Edit service" : "Add service"}</DialogTitle>
      </DialogHeader>
      <FormField id="svc-name" label="Name">
        <Input id="svc-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="svc-cat" label="Category">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger id="svc-cat" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map(([v, l]) => (
                <SelectItem key={v} value={v}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="svc-price" label="Price (₦)">
          <Input
            id="svc-price"
            type="number"
            inputMode="decimal"
            min={0}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="tabular"
          />
        </FormField>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="svc-active" checked={active} onCheckedChange={(c) => setActive(c === true)} />
        <Label htmlFor="svc-active" className="font-normal">
          Offered (shows when billing)
        </Label>
      </div>
      <FormError>{error}</FormError>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}
