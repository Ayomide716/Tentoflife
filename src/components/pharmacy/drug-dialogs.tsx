"use client";

import * as React from "react";
import { Loader2, PackagePlus, Pencil, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { adjustStock, loadDrugDetail, receiveStock, saveDrug } from "@/lib/actions/pharmacy";
import { formatDate, formatDateTime, formatNaira } from "@/lib/format";
import type { Batch, DrugStock, Movement } from "@/lib/pharmacy";
import { cn } from "@/lib/utils";
import { daysBetween, drugLabel } from "./drug-label";

const FORMS = [
  "tablet",
  "capsule",
  "syrup",
  "suspension",
  "injection",
  "infusion",
  "cream",
  "drops",
  "inhaler",
  "suppository",
  "other",
];
const REASON: Record<string, string> = {
  receive: "Received",
  dispense: "Dispensed",
  adjust: "Adjusted",
  expire: "Removed (expired)",
  return: "Returned to supplier",
};

export function ReceiveDialog({
  drug,
  stock,
  today,
  open,
  onOpenChange,
}: {
  drug: DrugStock | null;
  stock: DrugStock[];
  today: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open ? <ReceiveForm drug={drug} stock={stock} today={today} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ReceiveForm({
  drug,
  stock,
  today,
  onDone,
}: {
  drug: DrugStock | null;
  stock: DrugStock[];
  today: string;
  onDone: () => void;
}) {
  const [drugId, setDrugId] = React.useState(drug ? String(drug.id) : "");
  const [batchNo, setBatchNo] = React.useState("");
  const [expiry, setExpiry] = React.useState("");
  const [quantity, setQuantity] = React.useState("");
  const [cost, setCost] = React.useState("");
  const [supplier, setSupplier] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const chosen = stock.find((d) => String(d.id) === drugId);
  const shortExpiry = expiry && daysBetween(today, expiry) < 180;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!drugId) return setError("Choose the drug.");
        start(async () => {
          const r = await receiveStock({
            drugId: Number(drugId),
            batchNo,
            expiry,
            quantity: Number(quantity),
            costPrice: cost ? Number(cost) : undefined,
            supplier,
          }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success(`${quantity} ${chosen?.unit ?? ""} of ${chosen ? drugLabel(chosen) : "stock"} received`);
          onDone();
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>Receive stock</DialogTitle>
        <DialogDescription>Record a delivery. Each batch is tracked to its expiry date.</DialogDescription>
      </DialogHeader>
      <FormField id="rx-drug" label="Drug">
        <Select value={drugId} onValueChange={setDrugId}>
          <SelectTrigger id="rx-drug" className="w-full">
            <SelectValue placeholder="Choose a drug" />
          </SelectTrigger>
          <SelectContent className="max-h-80">
            {stock
              .filter((d) => d.active)
              .map((d) => (
                <SelectItem key={d.id} value={String(d.id)}>
                  {drugLabel(d)} <span className="text-muted-foreground capitalize">({d.form})</span>
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="rx-batch" label="Batch number">
          <Input id="rx-batch" value={batchNo} onChange={(e) => setBatchNo(e.target.value)} className="font-mono" />
        </FormField>
        <FormField id="rx-exp" label="Expiry date">
          <Input id="rx-exp" type="date" min={today} value={expiry} onChange={(e) => setExpiry(e.target.value)} />
        </FormField>
      </div>
      {shortExpiry ? (
        <p className="text-[0.8125rem] text-warning-ink">This batch expires in under six months.</p>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <FormField id="rx-qty" label={`Quantity${chosen ? ` (${chosen.unit})` : ""}`}>
          <Input
            id="rx-qty"
            type="number"
            inputMode="numeric"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="tabular"
          />
        </FormField>
        <FormField id="rx-cost" label="Cost per unit (₦)" hint="Optional">
          <Input
            id="rx-cost"
            type="number"
            inputMode="decimal"
            min={0}
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            className="tabular"
          />
        </FormField>
      </div>
      <FormField id="rx-sup" label="Supplier" hint="Optional">
        <Input id="rx-sup" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
      </FormField>
      <FormError>{error}</FormError>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Receive
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DrugFormDialog({
  drug,
  open,
  onOpenChange,
}: {
  drug: DrugStock | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open ? <DrugForm drug={drug} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function DrugForm({ drug, onDone }: { drug: DrugStock | null; onDone: () => void }) {
  const [v, setV] = React.useState({
    name: drug?.name ?? "",
    strength: drug?.strength ?? "",
    form: drug?.form ?? "tablet",
    unit: drug?.unit ?? "tab",
    sellingPrice: String(drug?.selling_price ?? ""),
    reorderLevel: String(drug?.reorder_level ?? "0"),
    active: drug?.active ?? true,
  });
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const set = (k: keyof typeof v, val: string | boolean) => setV((x) => ({ ...x, [k]: val }));
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveDrug({
            id: drug?.id,
            ...v,
            form: v.form as "tablet",
            sellingPrice: Number(v.sellingPrice),
            reorderLevel: Number(v.reorderLevel),
          }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success(drug ? "Drug updated" : "Drug added to the catalogue");
          onDone();
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>{drug ? `Edit ${drugLabel(drug)}` : "Add a drug"}</DialogTitle>
      </DialogHeader>
      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <FormField id="d-name" label="Name">
          <Input id="d-name" value={v.name} onChange={(e) => set("name", e.target.value)} autoFocus />
        </FormField>
        <FormField id="d-str" label="Strength">
          <Input id="d-str" placeholder="500 mg" value={v.strength} onChange={(e) => set("strength", e.target.value)} />
        </FormField>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="d-form" label="Form">
          <Select value={v.form} onValueChange={(x) => set("form", x)}>
            <SelectTrigger id="d-form" className="w-full capitalize">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FORMS.map((f) => (
                <SelectItem key={f} value={f} className="capitalize">
                  {f}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="d-unit" label="Sold per" hint="tab, bottle, vial…">
          <Input id="d-unit" value={v.unit} onChange={(e) => set("unit", e.target.value)} />
        </FormField>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="d-price" label="Selling price (₦)">
          <Input
            id="d-price"
            type="number"
            inputMode="decimal"
            min={0}
            value={v.sellingPrice}
            onChange={(e) => set("sellingPrice", e.target.value)}
            className="tabular"
          />
        </FormField>
        <FormField id="d-reorder" label="Reorder when below">
          <Input
            id="d-reorder"
            type="number"
            inputMode="numeric"
            min={0}
            value={v.reorderLevel}
            onChange={(e) => set("reorderLevel", e.target.value)}
            className="tabular"
          />
        </FormField>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="d-active" checked={v.active} onCheckedChange={(c) => set("active", c === true)} />
        <Label htmlFor="d-active" className="font-normal">
          Stocked (can be dispensed)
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

export function DrugSheet({
  drug,
  today,
  canManage,
  onOpenChange,
  onReceive,
  onEdit,
}: {
  drug: DrugStock | null;
  today: string;
  canManage: boolean;
  onOpenChange: (o: boolean) => void;
  onReceive: (d: DrugStock) => void;
  onEdit: (d: DrugStock) => void;
}) {
  return (
    <Sheet open={!!drug} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-md">
        {drug ? (
          <DrugDetail
            key={drug.id}
            drug={drug}
            today={today}
            canManage={canManage}
            onReceive={onReceive}
            onEdit={onEdit}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function DrugDetail({
  drug,
  today,
  canManage,
  onReceive,
  onEdit,
}: {
  drug: DrugStock;
  today: string;
  canManage: boolean;
  onReceive: (d: DrugStock) => void;
  onEdit: (d: DrugStock) => void;
}) {
  const [detail, setDetail] = React.useState<{ batches: Batch[]; movements: Movement[] } | null>(null);
  const [adjusting, setAdjusting] = React.useState<Batch | null>(null);
  const [version, setVersion] = React.useState(0);

  React.useEffect(() => {
    let alive = true;
    loadDrugDetail(drug.id)
      .then((d) => alive && setDetail(d))
      .catch(() => alive && toast.error("Couldn't load batches."));
    return () => {
      alive = false;
    };
  }, [drug.id, version]);

  return (
    <>
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold">{drugLabel(drug)}</SheetTitle>
        <SheetDescription className="capitalize">
          {drug.form} · {formatNaira(drug.selling_price)} per {drug.unit} · {drug.on_hand.toLocaleString("en-NG")}{" "}
          {drug.unit} in date
        </SheetDescription>
        {canManage ? (
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => onReceive(drug)}>
              <PackagePlus />
              Receive
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => onEdit(drug)}>
              <Pencil />
              Edit
            </Button>
          </div>
        ) : null}
      </SheetHeader>
      <div className="flex-1 overflow-y-auto p-5">
        <h3 className="mb-2 text-sm font-semibold">Batches</h3>
        {!detail ? (
          <Skeleton className="h-24 w-full" />
        ) : detail.batches.length === 0 ? (
          <p className="text-muted-foreground">No stock received yet.</p>
        ) : (
          <ul className="divide-y rounded-md border">
            {detail.batches.map((b) => {
              const days = daysBetween(today, b.expiry_date);
              return (
                <li key={b.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-[0.8125rem] font-medium">{b.batch_no}</div>
                    <div
                      className={cn(
                        "text-xs",
                        days <= 0 ? "text-destructive" : days <= 90 ? "text-warning-ink" : "text-muted-foreground",
                      )}
                    >
                      {days <= 0 ? "Expired" : "Expires"} {formatDate(b.expiry_date)}
                      {b.supplier ? ` · ${b.supplier}` : ""}
                    </div>
                  </div>
                  <span className="tabular">
                    {b.quantity_on_hand}/{b.quantity_received}
                  </span>
                  {canManage ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label={`Adjust batch ${b.batch_no}`}
                      onClick={() => setAdjusting(b)}
                    >
                      <SlidersHorizontal />
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <h3 className="mt-6 mb-2 text-sm font-semibold">Recent movements</h3>
        {!detail ? (
          <Skeleton className="h-32 w-full" />
        ) : detail.movements.length === 0 ? (
          <p className="text-muted-foreground">Nothing yet.</p>
        ) : (
          <ul className="space-y-2 text-[0.8125rem]">
            {detail.movements.map((m) => (
              <li key={m.id} className="flex gap-3">
                <span
                  className={cn(
                    "w-14 shrink-0 text-right tabular font-medium",
                    m.change > 0 ? "text-success" : "text-foreground",
                  )}
                >
                  {m.change > 0 ? "+" : ""}
                  {m.change}
                </span>
                <span className="min-w-0 text-muted-foreground">
                  <span className="text-foreground">{REASON[m.reason] ?? m.reason}</span>
                  {m.batch_no ? ` · ${m.batch_no}` : ""} · {formatDateTime(m.moved_at)}
                  {m.by ? ` · ${m.by}` : ""}
                  {m.note ? <span className="block">{m.note}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Dialog open={!!adjusting} onOpenChange={(o) => !o && setAdjusting(null)}>
        <DialogContent className="sm:max-w-md">
          {adjusting ? (
            <AdjustForm
              batch={adjusting}
              unit={drug.unit}
              onDone={(changed) => {
                setAdjusting(null);
                if (changed) setVersion((v) => v + 1);
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function AdjustForm({ batch, unit, onDone }: { batch: Batch; unit: string; onDone: (changed: boolean) => void }) {
  const [reason, setReason] = React.useState<"adjust" | "expire" | "return">("adjust");
  const [direction, setDirection] = React.useState<"remove" | "add">("remove");
  const [qty, setQty] = React.useState("");
  const [note, setNote] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const n = Number(qty);
        const change = reason === "adjust" && direction === "add" ? n : -n;
        start(async () => {
          const r = await adjustStock({ batchId: batch.id, change, reason, note }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success("Stock adjusted");
          onDone(true);
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>Adjust batch {batch.batch_no}</DialogTitle>
        <DialogDescription>
          {batch.quantity_on_hand} {unit} on hand. Every adjustment is recorded with your name.
        </DialogDescription>
      </DialogHeader>
      <FormField id="adj-reason" label="Reason">
        <Select value={reason} onValueChange={(v) => setReason(v as typeof reason)}>
          <SelectTrigger id="adj-reason" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="adjust">Stock count correction</SelectItem>
            <SelectItem value="expire">Remove expired or damaged</SelectItem>
            <SelectItem value="return">Return to supplier</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        {reason === "adjust" ? (
          <FormField id="adj-dir" label="Direction">
            <Select value={direction} onValueChange={(v) => setDirection(v as typeof direction)}>
              <SelectTrigger id="adj-dir" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="remove">Remove</SelectItem>
                <SelectItem value="add">Add</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        ) : null}
        <FormField id="adj-qty" label={`Quantity (${unit})`}>
          <Input
            id="adj-qty"
            type="number"
            inputMode="numeric"
            min={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="tabular"
          />
        </FormField>
      </div>
      <FormField id="adj-note" label="Note">
        <Input
          id="adj-note"
          placeholder="e.g. Count on 30 Nov found 12 fewer"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </FormField>
      <FormError>{error}</FormError>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={() => onDone(false)}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Save adjustment
        </Button>
      </DialogFooter>
    </form>
  );
}

export { StatusChip };
