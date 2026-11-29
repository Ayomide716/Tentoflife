"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, Loader2, Pencil, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { drugLabel } from "@/components/pharmacy/drug-label";
import { StatusChip, type Tone } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { createPurchaseOrder, saveSupplier } from "@/lib/actions/purchasing";
import { formatDate, formatNaira } from "@/lib/format";
import type { DrugStock } from "@/lib/pharmacy";
import type { PORow, POStatus, Supplier } from "@/lib/purchasing";
import { cn } from "@/lib/utils";

export const PO_STATUS: Record<POStatus, { label: string; tone: Tone }> = {
  draft: { label: "Draft", tone: "neutral" },
  ordered: { label: "Sent to supplier", tone: "info" },
  partial: { label: "Part received", tone: "warning" },
  received: { label: "Received", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

const TABS = [
  { id: "open", label: "Open" },
  { id: "received", label: "Received" },
  { id: "all", label: "All" },
];

export function OrdersView({
  orders,
  status,
  suppliers,
  stock,
  canManage,
  openNew,
}: {
  orders: PORow[];
  status: string;
  suppliers: Supplier[];
  stock: DrugStock[];
  canManage: boolean;
  openNew: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [creating, setCreating] = React.useState(openNew && canManage);
  const [managing, setManaging] = React.useState(false);
  return (
    <>
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div role="radiogroup" aria-label="Show" className="-mx-1 flex gap-1 overflow-x-auto px-1">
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
        {canManage ? (
          <div className="flex gap-2 md:ml-auto">
            <Button variant="outline" className="h-9 gap-1.5" onClick={() => setManaging(true)}>
              <Building2 />
              Suppliers
            </Button>
            <Button className="h-9 gap-1.5" onClick={() => setCreating(true)}>
              <Plus />
              New order
            </Button>
          </div>
        ) : null}
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        {orders.length === 0 ? (
          <p className="px-6 py-14 text-center text-muted-foreground">
            {status === "open"
              ? "No open orders. Raise one when stock runs low; “Add everything that's low” fills it for you."
              : "Nothing here."}
          </p>
        ) : (
          <ul className="divide-y">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/pharmacy/orders/${o.id}`}
                  className="flex items-start gap-4 px-4 py-3 hover:bg-muted/50 sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5">
                      <span className="font-mono text-[0.8125rem] font-medium">{o.number}</span>
                      <span className="font-medium">{o.supplier}</span>
                    </div>
                    <div className="text-[0.8125rem] text-muted-foreground">
                      {o.lines} item{o.lines === 1 ? "" : "s"}
                      {o.total ? ` · ${formatNaira(o.total)}` : ""} · {formatDate(o.createdAt)}
                      {o.expectedOn ? ` · expected ${formatDate(o.expectedOn)}` : ""}
                    </div>
                  </div>
                  <StatusChip tone={PO_STATUS[o.status].tone} className="shrink-0">
                    {PO_STATUS[o.status].label}
                  </StatusChip>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Sheet open={creating} onOpenChange={setCreating}>
        <SheetContent className="gap-0 sm:max-w-xl">
          {creating ? (
            <NewOrderForm
              suppliers={suppliers}
              stock={stock}
              onManageSuppliers={() => setManaging(true)}
              onDone={() => setCreating(false)}
            />
          ) : null}
        </SheetContent>
      </Sheet>
      <Dialog open={managing} onOpenChange={setManaging}>
        <DialogContent className="sm:max-w-lg">
          {managing ? <SuppliersManager suppliers={suppliers} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

type Line = { key: string; drug: DrugStock; quantity: string; unitCost: string };

function NewOrderForm({
  suppliers,
  stock,
  onManageSuppliers,
  onDone,
}: {
  suppliers: Supplier[];
  stock: DrugStock[];
  onManageSuppliers: () => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const active = suppliers.filter((s) => s.active);
  const [supplier, setSupplier] = React.useState(active[0] ? String(active[0].id) : "");
  const [lines, setLines] = React.useState<Line[]>([]);
  const [q, setQ] = React.useState("");
  const [expected, setExpected] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const query = q.trim().toLowerCase();
  const matches = query
    ? stock
        .filter((d) => d.active && drugLabel(d).toLowerCase().includes(query) && !lines.some((l) => l.drug.id === d.id))
        .slice(0, 6)
    : [];
  const add = (d: DrugStock, qty = "") =>
    setLines((ls) =>
      ls.some((l) => l.drug.id === d.id)
        ? ls
        : [...ls, { key: crypto.randomUUID(), drug: d, quantity: qty, unitCost: "" }],
    );
  const addLow = () => {
    const low = stock.filter((d) => d.active && d.on_hand <= d.reorder_level);
    if (!low.length) return toast.info("Nothing is at or below its reorder level.");
    // Bring each drug back up to twice its reorder level.
    low.forEach((d) => add(d, String(Math.max(1, d.reorder_level * 2 - d.on_hand))));
    toast.success(`${low.length} low drug${low.length === 1 ? "" : "s"} added`);
  };
  const update = (key: string, patch: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const total = lines.reduce((t, l) => t + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0), 0);

  return (
    <form
      noValidate
      className="flex h-full min-h-0 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        if (!supplier) return setError("Choose a supplier, or add one first.");
        if (!lines.length) return setError("Add at least one drug.");
        if (lines.some((l) => !(Number(l.quantity) > 0))) return setError("Enter a quantity for every drug.");
        start(async () => {
          const r = await createPurchaseOrder({
            supplierId: Number(supplier),
            items: lines.map((l) => ({
              drugId: l.drug.id,
              quantity: Number(l.quantity),
              unitCost: l.unitCost ? Number(l.unitCost) : null,
            })),
            notes,
            expectedOn: expected,
          }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success(`${r.data.number} saved as a draft`);
          onDone();
          router.push(`/pharmacy/orders/${r.data.id}`);
        });
      }}
    >
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold">New purchase order</SheetTitle>
        <SheetDescription>
          Saved as a draft. Print or send it to the supplier, then receive deliveries against it.
        </SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <FormField id="po-supplier" label="Supplier">
              <Select value={supplier} onValueChange={setSupplier}>
                <SelectTrigger id="po-supplier" className="w-full">
                  <SelectValue placeholder={active.length ? "Choose" : "No suppliers yet"} />
                </SelectTrigger>
                <SelectContent>
                  {active.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>
          <Button type="button" variant="outline" onClick={onManageSuppliers}>
            Add supplier
          </Button>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="po-drug">Drugs</Label>
            <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-primary" onClick={addLow}>
              <Sparkles />
              Add everything that&apos;s low
            </Button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="po-drug"
              placeholder="Type a drug name"
              value={q}
              onChange={(e) => setQ(e.target.value)}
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
                    onClick={() => (add(d), setQ(""))}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-accent"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">{drugLabel(d)}</span>
                    <span className="tabular text-xs text-muted-foreground">
                      {d.on_hand} {d.unit} · reorder at {d.reorder_level}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {lines.length ? (
            <ul className="divide-y rounded-md border">
              {lines.map((l) => (
                <li key={l.key} className="grid grid-cols-[1fr_5rem_6.5rem_2rem] items-center gap-2 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{drugLabel(l.drug)}</span>
                    <span className="block tabular text-xs text-muted-foreground">
                      {l.drug.on_hand} {l.drug.unit} in stock
                    </span>
                  </span>
                  <Input
                    aria-label={`Quantity of ${drugLabel(l.drug)}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    placeholder="Qty"
                    value={l.quantity}
                    onChange={(e) => update(l.key, { quantity: e.target.value })}
                    className="text-right tabular"
                  />
                  <Input
                    aria-label={`Unit cost of ${drugLabel(l.drug)}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    placeholder="₦ each"
                    value={l.unitCost}
                    onChange={(e) => update(l.key, { unitCost: e.target.value })}
                    className="text-right tabular"
                  />
                  <button
                    type="button"
                    onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                    className="flex size-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-destructive"
                    aria-label={`Remove ${drugLabel(l.drug)}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
              {total ? (
                <li className="flex justify-between px-3 py-2.5">
                  <span className="font-medium">Estimated total</span>
                  <span className="tabular font-semibold">{formatNaira(total)}</span>
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-[11rem_1fr]">
          <FormField id="po-expected" label="Expected" optional>
            <Input id="po-expected" type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
          </FormField>
          <FormField id="po-notes" label="Notes for the supplier" optional>
            <Textarea id="po-notes" rows={1} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FormField>
        </div>
        <FormError>{error}</FormError>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-5">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Save order
        </Button>
      </SheetFooter>
    </form>
  );
}

function SuppliersManager({ suppliers }: { suppliers: Supplier[] }) {
  const [editing, setEditing] = React.useState<Supplier | "new" | null>(suppliers.length ? null : "new");
  if (editing) return <SupplierForm supplier={editing === "new" ? null : editing} onDone={() => setEditing(null)} />;
  return (
    <>
      <DialogHeader>
        <DialogTitle>Suppliers</DialogTitle>
      </DialogHeader>
      <ul className="max-h-80 divide-y overflow-y-auto rounded-md border">
        {suppliers.map((s) => (
          <li key={s.id} className={cn("flex items-center gap-3 px-3 py-2", !s.active && "text-muted-foreground")}>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{s.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {[s.phone, s.email].filter(Boolean).join(" · ") || "No contact details"}
              </span>
            </span>
            {!s.active ? <StatusChip>Not used</StatusChip> : null}
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={`Edit ${s.name}`}
              onClick={() => setEditing(s)}
            >
              <Pencil />
            </Button>
          </li>
        ))}
      </ul>
      <DialogFooter>
        <Button onClick={() => setEditing("new")} className="gap-1.5">
          <Plus />
          Add supplier
        </Button>
      </DialogFooter>
    </>
  );
}

function SupplierForm({ supplier, onDone }: { supplier: Supplier | null; onDone: () => void }) {
  const [v, setV] = React.useState({
    name: supplier?.name ?? "",
    phone: supplier?.phone ?? "",
    email: supplier?.email ?? "",
    address: supplier?.address ?? "",
    active: supplier?.active ?? true,
  });
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const set = (k: "name" | "phone" | "email" | "address") => (e: React.ChangeEvent<HTMLInputElement>) =>
    setV((x) => ({ ...x, [k]: e.target.value }));
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveSupplier({ id: supplier?.id, ...v }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success(supplier ? "Supplier updated" : "Supplier added");
          onDone();
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>{supplier ? `Edit ${supplier.name}` : "Add supplier"}</DialogTitle>
      </DialogHeader>
      <FormField id="s-name" label="Name">
        <Input id="s-name" value={v.name} onChange={set("name")} autoFocus />
      </FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="s-phone" label="Phone" optional>
          <Input id="s-phone" type="tel" value={v.phone} onChange={set("phone")} />
        </FormField>
        <FormField id="s-email" label="Email" optional>
          <Input id="s-email" type="email" value={v.email} onChange={set("email")} />
        </FormField>
      </div>
      <FormField id="s-address" label="Address" optional>
        <Input id="s-address" value={v.address} onChange={set("address")} />
      </FormField>
      {supplier ? (
        <div className="flex items-center gap-2">
          <Checkbox
            id="s-active"
            checked={v.active}
            onCheckedChange={(c) => setV((x) => ({ ...x, active: c === true }))}
          />
          <Label htmlFor="s-active" className="font-normal">
            Still a supplier
          </Label>
        </div>
      ) : null}
      <FormError>{error}</FormError>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Back
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}
