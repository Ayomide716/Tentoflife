"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Ban, CheckCheck, Loader2, PackageCheck, Printer, Send } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { receiveLine, setPurchaseOrderStatus } from "@/lib/actions/purchasing";
import { formatDate, formatNaira } from "@/lib/format";
import type { PODetail } from "@/lib/purchasing";
import { cn } from "@/lib/utils";
import { PO_STATUS } from "./orders-view";

type Item = PODetail["items"][number];

export function OrderDetailView({
  po,
  today,
  canManage,
  canReceive,
}: {
  po: PODetail;
  today: string;
  canManage: boolean;
  canReceive: boolean;
}) {
  const [receiving, setReceiving] = React.useState<Item | null>(null);
  const [pending, start] = React.useTransition();
  const status = PO_STATUS[po.status];
  const receivable = po.status === "ordered" || po.status === "partial";
  const total = po.items.reduce((t, i) => t + i.ordered * (i.unitCost ?? 0), 0);

  const setStatus = (s: "ordered" | "cancelled" | "received", msg: string) =>
    start(async () => {
      const r = await setPurchaseOrderStatus(po.id, s).catch(() => null);
      if (!r) return void toast.error("Couldn't reach the server. Try again.");
      if (!r.ok) return void toast.error(r.error);
      toast.success(msg);
    });

  return (
    <>
      <Link
        href="/pharmacy/orders"
        className="mb-4 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Purchase orders
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-lg font-semibold">{po.number}</h2>
            <StatusChip tone={status.tone}>{status.label}</StatusChip>
          </div>
          <p className="mt-1 text-muted-foreground">
            <span className="font-medium text-foreground">{po.supplier.name}</span>
            {po.supplier.phone ? ` · ${po.supplier.phone}` : ""} · raised {formatDate(po.createdAt)}
            {po.createdBy ? ` by ${po.createdBy}` : ""}
            {po.expectedOn ? ` · expected ${formatDate(po.expectedOn)}` : ""}
          </p>
          {po.notes ? <p className="mt-1 text-[0.8125rem]">Notes: {po.notes}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="h-9 gap-1.5">
            <a href={`/print/po/${po.id}`} target="_blank" rel="noreferrer">
              <Printer />
              Print
            </a>
          </Button>
          {canManage && po.status === "draft" ? (
            <Button
              className="h-9 gap-1.5"
              disabled={pending}
              onClick={() => setStatus("ordered", "Marked as sent to the supplier")}
            >
              <Send />
              Mark as sent
            </Button>
          ) : null}
          {canManage && po.status === "partial" ? (
            <Button
              variant="outline"
              className="h-9 gap-1.5"
              disabled={pending}
              onClick={() => setStatus("received", "Order closed")}
            >
              <CheckCheck />
              Close (rest won&apos;t come)
            </Button>
          ) : null}
          {canManage && (po.status === "draft" || po.status === "ordered") ? (
            <Button
              variant="ghost"
              className="h-9 gap-1.5 text-muted-foreground hover:text-destructive"
              disabled={pending}
              onClick={() => setStatus("cancelled", "Order cancelled")}
            >
              <Ban />
              Cancel order
            </Button>
          ) : null}
        </div>
      </div>

      {po.status === "draft" ? (
        <p className="mb-4 rounded-md border bg-info-soft px-4 py-3 text-[0.8125rem]">
          This is a draft. Print it or send it to the supplier, then press{" "}
          <span className="font-medium">Mark as sent</span>. Deliveries can be received after that.
        </p>
      ) : null}

      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-left">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="py-2.5 pr-3 pl-4 font-medium sm:pl-5">Drug</th>
              <th className="px-3 py-2.5 text-right font-medium">Ordered</th>
              <th className="px-3 py-2.5 text-right font-medium">Received</th>
              <th className="hidden px-3 py-2.5 text-right font-medium sm:table-cell">Unit cost</th>
              <th className="w-28 py-2.5 pr-4 pl-3 sm:pr-5" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {po.items.map((i) => {
              const left = i.ordered - i.received;
              return (
                <tr key={i.id}>
                  <td className="py-2.5 pr-3 pl-4 sm:pl-5">
                    <span className="font-medium">{i.drug}</span>
                    <span className="block text-xs text-muted-foreground">{i.unit}</span>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular">{i.ordered}</td>
                  <td
                    className={cn(
                      "px-3 py-2.5 text-right tabular",
                      i.received >= i.ordered
                        ? "text-success"
                        : left < i.ordered
                          ? "text-warning-ink"
                          : "text-muted-foreground",
                    )}
                  >
                    {i.received}
                  </td>
                  <td className="hidden px-3 py-2.5 text-right tabular text-muted-foreground sm:table-cell">
                    {i.unitCost !== null ? formatNaira(i.unitCost) : "—"}
                  </td>
                  <td className="py-2.5 pr-4 pl-3 text-right sm:pr-5">
                    {canReceive && receivable && left > 0 ? (
                      <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setReceiving(i)}>
                        <PackageCheck />
                        Receive
                      </Button>
                    ) : left <= 0 ? (
                      <span className="text-xs text-success">Complete</span>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {total ? (
          <div className="flex justify-between border-t px-4 py-3 sm:px-5">
            <span className="font-medium">Order value</span>
            <span className="tabular font-semibold">{formatNaira(total)}</span>
          </div>
        ) : null}
      </div>

      <Dialog open={!!receiving} onOpenChange={(o) => !o && setReceiving(null)}>
        <DialogContent className="sm:max-w-md">
          {receiving ? <ReceiveForm item={receiving} today={today} onDone={() => setReceiving(null)} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ReceiveForm({ item, today, onDone }: { item: Item; today: string; onDone: () => void }) {
  const left = item.ordered - item.received;
  const [batchNo, setBatchNo] = React.useState("");
  const [expiry, setExpiry] = React.useState("");
  const [qty, setQty] = React.useState(String(left));
  const [cost, setCost] = React.useState(item.unitCost !== null ? String(item.unitCost) : "");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await receiveLine({
            itemId: item.id,
            batchNo,
            expiry,
            quantity: Number(qty),
            unitCost: cost,
          }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success(`${qty} ${item.unit} of ${item.drug} added to stock`);
          onDone();
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>Receive {item.drug}</DialogTitle>
        <DialogDescription>
          {left} {item.unit} still to come. If the delivery has more than one batch, receive each batch separately.
        </DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="r-batch" label="Batch number">
          <Input
            id="r-batch"
            value={batchNo}
            onChange={(e) => setBatchNo(e.target.value)}
            className="font-mono"
            autoFocus
          />
        </FormField>
        <FormField id="r-exp" label="Expiry date">
          <Input id="r-exp" type="date" min={today} value={expiry} onChange={(e) => setExpiry(e.target.value)} />
        </FormField>
        <FormField id="r-qty" label={`Quantity (${item.unit})`}>
          <Input
            id="r-qty"
            type="number"
            inputMode="numeric"
            min={1}
            max={left}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="tabular"
          />
        </FormField>
        <FormField id="r-cost" label="Cost each (₦)" optional>
          <Input
            id="r-cost"
            type="number"
            inputMode="decimal"
            min={0}
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            className="tabular"
          />
        </FormField>
      </div>
      <FormError>{error}</FormError>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Add to stock
        </Button>
      </DialogFooter>
    </form>
  );
}
