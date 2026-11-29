"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Ban, Loader2, Plus, Printer, Undo2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { INVOICE_STATUS, StatusChip } from "@/components/status-chip";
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
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { addBillItems, refundPayment, takePayment, voidBill } from "@/lib/actions/billing";
import type { Invoice, InvoiceItem, Payment, Service } from "@/lib/billing";
import { formatDate, formatDateTime, formatNaira } from "@/lib/format";
import type { Permission } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { ItemEditor, toBillItems, type EditorItem } from "./item-editor";

const METHOD_LABEL: Record<Payment["method"], string> = {
  cash: "Cash",
  transfer: "Transfer",
  pos: "POS",
  paystack: "Paystack",
  hmo: "HMO",
};
const SOURCE: Record<Invoice["source"], string> = {
  billing: "Billing",
  pharmacy: "Pharmacy",
  laboratory: "Laboratory",
  ward: "Ward admission",
};

export function InvoiceView({
  invoice,
  items,
  payments,
  services,
  can,
}: {
  invoice: Invoice;
  items: InvoiceItem[];
  payments: Payment[];
  services: Service[];
  can: Record<Permission, boolean>;
}) {
  const [paying, setPaying] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const [voiding, setVoiding] = React.useState(false);
  const [refunding, setRefunding] = React.useState<Payment | null>(null);
  const isVoid = invoice.status === "void";
  const status = INVOICE_STATUS[invoice.status];

  return (
    <>
      <Link
        href="/billing"
        className="mb-4 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        All bills
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-lg font-semibold">{invoice.number}</h2>
            <StatusChip tone={status.tone}>{status.label}</StatusChip>
            {invoice.payer === "hmo" && invoice.claim_status ? (
              <StatusChip tone={invoice.claim_status === "paid" ? "success" : "info"}>
                HMO claim: {invoice.claim_status}
              </StatusChip>
            ) : null}
          </div>
          <p className="mt-1 text-muted-foreground">
            {invoice.patient_mrn ? (
              <Link href={`/patients/${invoice.patient_mrn}`} className="font-medium text-foreground hover:underline">
                {invoice.customer}
              </Link>
            ) : (
              <span className="font-medium text-foreground">{invoice.customer} (walk-in)</span>
            )}
            {invoice.patient_mrn ? <span className="font-mono"> · {invoice.patient_mrn}</span> : null} ·{" "}
            {SOURCE[invoice.source]} · {formatDate(invoice.created_at)}
          </p>
          {invoice.payer === "hmo" ? (
            <p className="mt-0.5 text-muted-foreground">
              Billed to <span className="text-foreground">{invoice.hmo_name}</span>
              {invoice.hmo_auth_code ? (
                <>
                  {" "}
                  · Auth <span className="font-mono text-foreground">{invoice.hmo_auth_code}</span>
                </>
              ) : null}
            </p>
          ) : null}
          {isVoid ? <p className="mt-1 text-destructive">Voided: {invoice.void_reason}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="h-9 gap-1.5">
            <a href={`/print/invoice/${invoice.id}`} target="_blank" rel="noreferrer">
              <Printer />
              Print
            </a>
          </Button>
          {can.createBills && !isVoid && invoice.source !== "pharmacy" ? (
            <Button variant="outline" className="h-9 gap-1.5" onClick={() => setAdding(true)}>
              <Plus />
              Add items
            </Button>
          ) : null}
          {can.takePayments && !isVoid && invoice.balance > 0 ? (
            <Button className="h-9 gap-1.5" onClick={() => setPaying(true)}>
              <Wallet />
              Take payment
            </Button>
          ) : null}
        </div>
      </div>

      <dl className="mb-8 grid grid-cols-3 overflow-hidden rounded-lg border bg-card">
        {[
          { label: "Total", value: invoice.total },
          { label: "Paid", value: invoice.paid },
          { label: "Balance", value: invoice.balance, strong: true },
        ].map((x, i) => (
          <div key={x.label} className={cn("p-4 sm:p-5", i > 0 && "border-l")}>
            <dt className="text-[0.8125rem] text-muted-foreground">{x.label}</dt>
            <dd
              className={cn(
                "mt-1 tabular text-lg font-semibold tracking-[-0.01em] sm:text-2xl",
                x.strong && x.value > 0 && !isVoid && "text-destructive",
              )}
            >
              {formatNaira(x.value)}
            </dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="items" className="mb-8">
        <h3 id="items" className="mb-3 text-[0.9375rem] font-semibold">
          Items
        </h3>
        <div className="overflow-hidden rounded-lg border bg-card">
          {items.length === 0 ? (
            <p className="px-5 py-8 text-center text-muted-foreground">
              No items yet. {invoice.source === "ward" ? "Bed charges are added when the patient is discharged." : ""}
            </p>
          ) : (
            <table className="w-full text-left">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="py-2.5 pr-3 pl-4 font-medium sm:pl-5">Description</th>
                  <th className="w-20 px-3 py-2.5 text-right font-medium">Qty</th>
                  <th className="hidden w-28 px-3 py-2.5 text-right font-medium sm:table-cell">Price</th>
                  <th className="w-28 py-2.5 pr-4 pl-3 text-right font-medium sm:pr-5">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="py-2.5 pr-3 pl-4 sm:pl-5">{i.description}</td>
                    <td className="px-3 py-2.5 text-right tabular">{i.quantity}</td>
                    <td className="hidden px-3 py-2.5 text-right tabular text-muted-foreground sm:table-cell">
                      {formatNaira(i.unit_price)}
                    </td>
                    <td className="py-2.5 pr-4 pl-3 text-right tabular sm:pr-5">{formatNaira(i.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section aria-labelledby="payments">
        <h3 id="payments" className="mb-3 text-[0.9375rem] font-semibold">
          Payments
        </h3>
        <div className="overflow-hidden rounded-lg border bg-card">
          {payments.length === 0 ? (
            <p className="px-5 py-8 text-center text-muted-foreground">No payments yet.</p>
          ) : (
            <ul className="divide-y">
              {payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[0.8125rem] font-medium">{p.receipt_no}</span>
                      {p.refunded_at ? <StatusChip tone="neutral">Refunded</StatusChip> : null}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {METHOD_LABEL[p.method]}
                      {p.reference ? ` · ${p.reference}` : ""} · {formatDateTime(p.received_at)}
                      {p.received_by_name ? ` · ${p.received_by_name}` : ""}
                      {p.refund_reason ? ` · Refund: ${p.refund_reason}` : ""}
                    </div>
                  </div>
                  <span className={cn("tabular font-medium", p.refunded_at && "text-muted-foreground line-through")}>
                    {formatNaira(p.amount)}
                  </span>
                  <div className="flex gap-1">
                    <Button asChild variant="ghost" size="sm" className="h-8 gap-1.5 text-muted-foreground">
                      <a href={`/print/invoice/${invoice.id}?receipt=${p.receipt_no}`} target="_blank" rel="noreferrer">
                        <Printer />
                        Receipt
                      </a>
                    </Button>
                    {can.voidAndRefund && !p.refunded_at ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1.5 text-muted-foreground"
                        onClick={() => setRefunding(p)}
                      >
                        <Undo2 />
                        Refund
                      </Button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {can.voidAndRefund && !isVoid && invoice.paid === 0 ? (
          <Button
            variant="ghost"
            className="mt-4 h-9 gap-1.5 text-muted-foreground hover:text-destructive"
            onClick={() => setVoiding(true)}
          >
            <Ban />
            Void this bill
          </Button>
        ) : null}
      </section>

      <PaymentDialog invoice={invoice} open={paying} onOpenChange={setPaying} />
      <Sheet open={adding} onOpenChange={setAdding}>
        <SheetContent className="w-full gap-0 sm:max-w-lg">
          {adding ? <AddItemsForm invoice={invoice} services={services} onDone={() => setAdding(false)} /> : null}
        </SheetContent>
      </Sheet>
      <ReasonDialog
        open={voiding}
        onOpenChange={setVoiding}
        title={`Void ${invoice.number}?`}
        description="The bill stays on record but no longer counts as owed. Use this for bills raised by mistake."
        confirm="Void bill"
        action={(reason) => voidBill(invoice.id, reason)}
        success="Bill voided"
      />
      <ReasonDialog
        open={!!refunding}
        onOpenChange={(o) => !o && setRefunding(null)}
        title={`Refund ${refunding ? formatNaira(refunding.amount) : ""}?`}
        description={`Receipt ${refunding?.receipt_no ?? ""} will be marked refunded and the amount goes back on the bill as owed. Hand the money back before confirming.`}
        confirm="Mark refunded"
        action={(reason) => refundPayment(refunding!.id, reason)}
        success="Payment refunded"
      />
    </>
  );
}

function PaymentDialog({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: Invoice;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open ? <PaymentForm invoice={invoice} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function PaymentForm({ invoice, onDone }: { invoice: Invoice; onDone: () => void }) {
  const onOpenChange = (o: boolean) => !o && onDone();
  const [amount, setAmount] = React.useState(String(invoice.balance));
  const [method, setMethod] = React.useState<Payment["method"]>(invoice.payer === "hmo" ? "hmo" : "cash");
  const [reference, setReference] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const methods: Payment["method"][] = [
    "cash",
    "transfer",
    "pos",
    "paystack",
    ...(invoice.payer === "hmo" ? (["hmo"] as const) : []),
  ];
  const needsRef = method === "transfer" || method === "pos" || method === "paystack";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await takePayment({ invoiceId: invoice.id, amount: Number(amount), method, reference }).catch(
        () => null,
      );
      if (!r) return setError("Couldn't reach the server. Try again.");
      if (!r.ok) return setError(r.error);
      onOpenChange(false);
      toast.success(`Payment recorded: ${r.data.receiptNo}`, {
        action: {
          label: "Print receipt",
          onClick: () => window.open(`/print/invoice/${invoice.id}?receipt=${r.data.receiptNo}`, "_blank"),
        },
      });
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>Take payment</DialogTitle>
        <DialogDescription>
          {invoice.customer} owes{" "}
          <span className="tabular font-medium text-foreground">{formatNaira(invoice.balance)}</span> on{" "}
          {invoice.number}.
        </DialogDescription>
      </DialogHeader>
      <FormField id="amount" label="Amount (₦)" hint="Part-payments are fine">
        <Input
          id="amount"
          type="number"
          inputMode="decimal"
          min={1}
          max={invoice.balance}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="h-10 tabular text-lg"
          autoFocus
        />
      </FormField>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Method</legend>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
          {methods.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={method === m}
              onClick={() => setMethod(m)}
              className={cn(
                "h-9 rounded-md border text-[0.8125rem] font-medium transition-colors",
                method === m ? "border-primary/40 bg-accent text-accent-foreground" : "hover:bg-muted",
              )}
            >
              {METHOD_LABEL[m]}
            </button>
          ))}
        </div>
      </fieldset>
      {needsRef || method === "hmo" ? (
        <FormField
          id="reference"
          label={method === "hmo" ? "HMO payment reference" : "Transaction reference"}
          hint={method === "hmo" ? "Optional" : "Required"}
        >
          <Input
            id="reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className="font-mono"
          />
        </FormField>
      ) : null}
      <FormError>{error}</FormError>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Record {amount ? formatNaira(Number(amount) || 0) : "payment"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function AddItemsForm({ invoice, services, onDone }: { invoice: Invoice; services: Service[]; onDone: () => void }) {
  const [items, setItems] = React.useState<EditorItem[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return setError("Add at least one item.");
    start(async () => {
      const r = await addBillItems(invoice.id, toBillItems(items)).catch(() => null);
      if (!r) return setError("Couldn't reach the server. Try again.");
      if (!r.ok) return setError(r.error);
      toast.success("Items added");
      onDone();
    });
  };
  return (
    <form onSubmit={submit} noValidate className="flex h-full min-h-0 flex-col">
      <SheetHeader className="border-b p-5">
        <SheetTitle className="text-lg font-semibold">Add to {invoice.number}</SheetTitle>
        <SheetDescription>{invoice.customer}</SheetDescription>
      </SheetHeader>
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        <ItemEditor services={services} items={items} onChange={setItems} hmoNote={invoice.payer === "hmo"} />
        <FormError>{error}</FormError>
      </div>
      <SheetFooter className="flex-row justify-end gap-2 border-t p-5">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Add items
        </Button>
      </SheetFooter>
    </form>
  );
}

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  confirm,
  action,
  success,
  destructive = true,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  confirm: string;
  action: (reason: string) => Promise<{ ok: boolean; error?: string }>;
  success: string;
  destructive?: boolean;
}) {
  const [reason, setReason] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) {
          setReason("");
          setError(null);
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!reason.trim()) return setError("Give a reason. It's kept in the audit log.");
            start(async () => {
              const r = await action(reason).catch(() => null);
              if (!r) return setError("Couldn't reach the server. Try again.");
              if (!r.ok) return setError(r.error ?? "Something went wrong.");
              toast.success(success);
              onOpenChange(false);
              setReason("");
            });
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <FormField id="reason" label="Reason">
            <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} autoFocus />
          </FormField>
          <FormError>{error}</FormError>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              {confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
