"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, FileImage, Loader2, Paperclip, Plus, Tags, X } from "lucide-react";
import { toast } from "sonner";
import { ReasonDialog } from "@/components/billing/invoice-view";
import { FormError, FormField } from "@/components/form-field";
import { PageHeader } from "@/components/page-header";
import { PeriodPicker } from "@/components/reports/report-view";
import { StatusChip, type Tone } from "@/components/status-chip";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { attachReceipt, decideExpense, receiptUrl, recordExpense, saveCategory } from "@/lib/actions/finances";
import type { Account, Category, Expense } from "@/lib/finances";
import { formatDate, formatDateTime, formatNaira } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const STATUS: Record<Expense["status"], { label: string; tone: Tone }> = {
  pending: { label: "Awaiting approval", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "neutral" },
};
const FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Awaiting approval" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export function ExpensesView({
  expenses,
  accounts,
  categories,
  status,
  from,
  to,
  today,
  me,
  canApprove,
  isAdmin,
  canManageCategories,
}: {
  expenses: Expense[];
  accounts: Account[];
  categories: Category[];
  status: string;
  from: string;
  to: string;
  today: string;
  me: string;
  canApprove: boolean;
  isAdmin: boolean;
  canManageCategories: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [newOpen, setNewOpen] = React.useState(false);
  const [catsOpen, setCatsOpen] = React.useState(false);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const open = expenses.find((e) => e.id === openId) ?? null;
  const total = expenses.filter((e) => e.status !== "rejected").reduce((t, e) => t + e.amount, 0);
  const setStatus = (s: string) => {
    const next = new URLSearchParams(params.toString());
    if (s === "all") next.delete("status");
    else next.set("status", s);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  return (
    <>
      <PageHeader
        title="Expenses"
        description={`${formatDate(from)} to ${formatDate(to)}. Each expense counts once an accountant approves it.`}
        actions={
          <>
            {canManageCategories ? (
              <Button variant="outline" className="h-9 gap-1.5" onClick={() => setCatsOpen(true)}>
                <Tags />
                Categories
              </Button>
            ) : null}
            <Button className="h-9 gap-1.5" onClick={() => setNewOpen(true)}>
              <Plus />
              New expense
            </Button>
          </>
        }
      />
      <PeriodPicker from={from} to={to} today={today} />

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={status === f.value}
            onClick={() => setStatus(f.value)}
            className={cn(
              "h-8 rounded-md px-3 text-[0.8125rem] font-medium transition-colors",
              status === f.value
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {f.label}
          </button>
        ))}
        <p className="ml-auto text-[0.8125rem] text-muted-foreground">
          {expenses.length} {expenses.length === 1 ? "expense" : "expenses"} ·{" "}
          <span className="tabular font-medium text-foreground">{formatNaira(total)}</span>
          {status === "all" ? " excluding rejected" : ""}
        </p>
      </div>

      {expenses.length === 0 ? (
        <div className="rounded-lg border bg-card px-6 py-12 text-center">
          <p className="font-medium">No expenses in this period</p>
          <p className="mt-1 text-[0.8125rem] text-muted-foreground">
            Record money spent with <span className="font-medium">New expense</span>, or choose another period.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <ul className="divide-y md:hidden">
            {expenses.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(e.id)}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{e.description}</p>
                    <p className="text-[0.8125rem] text-muted-foreground">
                      {formatDate(e.spentOn)} · {e.category}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular font-medium">{formatNaira(e.amount)}</p>
                    <StatusChip tone={STATUS[e.status].tone} className="mt-1">
                      {STATUS[e.status].label}
                    </StatusChip>
                  </div>
                </button>
              </li>
            ))}
          </ul>
          <table className="hidden w-full text-[0.8125rem] md:table">
            <thead className="sticky top-0 bg-card">
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-3 py-2.5 font-medium">Date</th>
                <th className="px-3 py-2.5 font-medium">Expense</th>
                <th className="px-3 py-2.5 font-medium">Category</th>
                <th className="px-3 py-2.5 font-medium">Paid from</th>
                <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr
                  key={e.id}
                  onClick={() => setOpenId(e.id)}
                  className="h-10 cursor-pointer border-b last:border-0 hover:bg-muted/50"
                >
                  <td className="px-3 tabular whitespace-nowrap">{formatDate(e.spentOn)}</td>
                  <td className="max-w-[22rem] px-3">
                    <button
                      type="button"
                      className="flex max-w-full items-center gap-1.5 text-left font-medium hover:underline focus-visible:underline"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setOpenId(e.id);
                      }}
                    >
                      <span className="truncate">{e.description}</span>
                      {e.hasReceipt ? (
                        <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-label="Receipt attached" />
                      ) : null}
                    </button>
                    <span className="font-mono text-xs text-muted-foreground">{e.number}</span>
                  </td>
                  <td className="px-3 text-muted-foreground">{e.category}</td>
                  <td className="px-3 text-muted-foreground">{e.account}</td>
                  <td className="px-3 text-right tabular font-medium">{formatNaira(e.amount)}</td>
                  <td className="px-3">
                    <StatusChip tone={STATUS[e.status].tone}>{STATUS[e.status].label}</StatusChip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Sheet open={newOpen} onOpenChange={setNewOpen}>
        <SheetContent className="overflow-y-auto sm:max-w-md">
          {newOpen ? (
            <NewExpenseForm
              accounts={accounts}
              categories={categories.filter((c) => c.active)}
              today={today}
              onDone={() => setNewOpen(false)}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="overflow-y-auto sm:max-w-md">
          {open ? (
            <ExpenseDetail
              e={open}
              canDecide={canApprove && open.status === "pending" && (isAdmin || open.createdById !== me)}
              ownPending={canApprove && !isAdmin && open.status === "pending" && open.createdById === me}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      {canManageCategories ? (
        <CategoriesDialog open={catsOpen} onOpenChange={setCatsOpen} categories={categories} />
      ) : null}
    </>
  );
}

const MAX_RECEIPT = 10 * 1024 * 1024;

function NewExpenseForm({
  accounts,
  categories,
  today,
  onDone,
}: {
  accounts: Account[];
  categories: Category[];
  today: string;
  onDone: () => void;
}) {
  const [spentOn, setSpentOn] = React.useState(today);
  const [categoryId, setCategoryId] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [accountId, setAccountId] = React.useState(() => {
    const cash = accounts.find((a) => a.kind === "petty_cash") ?? accounts.find((a) => a.kind === "cash");
    return cash ? String(cash.id) : "";
  });
  const [payee, setPayee] = React.useState("");
  const [reference, setReference] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();

  return (
    <form
      noValidate
      className="flex flex-col gap-4 p-4 sm:p-6"
      onSubmit={(ev) => {
        ev.preventDefault();
        setError(null);
        if (file && file.size > MAX_RECEIPT) return setError("The receipt is larger than 10 MB. Take a smaller photo.");
        start(async () => {
          const r = await recordExpense({
            spentOn,
            categoryId: Number(categoryId),
            description,
            amount: Number(amount),
            accountId: Number(accountId),
            payee,
            reference,
          }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          if (file) {
            const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
            const path = `${r.data.id}/receipt-${Date.now()}.${ext}`;
            const up = await createClient()
              .storage.from("expense-receipts")
              .upload(path, file, { contentType: file.type || undefined });
            const attached = up.error ? null : await attachReceipt(r.data.id, path).catch(() => null);
            if (!attached?.ok) {
              toast.warning(`${r.data.number} saved, but the receipt didn't upload. Open it and try again.`);
              return onDone();
            }
          }
          toast.success(`${r.data.number} recorded. It counts once approved.`);
          onDone();
        });
      }}
    >
      <SheetHeader className="p-0">
        <SheetTitle>New expense</SheetTitle>
        <SheetDescription>Record money that left one of the hospital&apos;s accounts.</SheetDescription>
      </SheetHeader>
      <FormField id="ex-desc" label="What was it for?">
        <Input
          id="ex-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Diesel for the generator, 200 litres"
          autoFocus
        />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="ex-amount" label="Amount (₦)">
          <Input
            id="ex-amount"
            type="number"
            inputMode="decimal"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="tabular"
          />
        </FormField>
        <FormField id="ex-date" label="Date spent">
          <Input id="ex-date" type="date" max={today} value={spentOn} onChange={(e) => setSpentOn(e.target.value)} />
        </FormField>
      </div>
      <FormField id="ex-cat" label="Category">
        <Select value={categoryId} onValueChange={setCategoryId}>
          <SelectTrigger id="ex-cat" className="w-full">
            <SelectValue placeholder="Choose a category" />
          </SelectTrigger>
          <SelectContent className="max-h-80">
            {categories.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <FormField id="ex-acc" label="Paid from">
        <Select value={accountId} onValueChange={setAccountId}>
          <SelectTrigger id="ex-acc" className="w-full">
            <SelectValue placeholder="Choose an account" />
          </SelectTrigger>
          <SelectContent>
            {accounts.map((a) => (
              <SelectItem key={a.id} value={String(a.id)}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="ex-payee" label="Paid to" optional>
          <Input id="ex-payee" value={payee} onChange={(e) => setPayee(e.target.value)} />
        </FormField>
        <FormField id="ex-ref" label="Reference" optional>
          <Input id="ex-ref" value={reference} onChange={(e) => setReference(e.target.value)} className="font-mono" />
        </FormField>
      </div>
      <FormField id="ex-file" label="Receipt" optional hint="A photo or PDF, up to 10 MB.">
        <label
          htmlFor="ex-file"
          className="flex h-10 cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 text-[0.8125rem] text-muted-foreground focus-within:ring-2 focus-within:ring-ring hover:bg-muted/50 sm:h-9"
        >
          <FileImage className="size-4 shrink-0" />
          <span className="truncate">{file ? file.name : "Take a photo or choose a file"}</span>
          {file ? (
            <button
              type="button"
              className="ml-auto rounded p-0.5 hover:bg-muted"
              aria-label="Remove receipt"
              onClick={(e) => {
                e.preventDefault();
                setFile(null);
              }}
            >
              <X className="size-3.5" />
            </button>
          ) : null}
          <input
            id="ex-file"
            type="file"
            accept="image/*,application/pdf"
            capture="environment"
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
      </FormField>
      <FormError>{error}</FormError>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Record expense
        </Button>
      </div>
    </form>
  );
}

function ExpenseDetail({ e, canDecide, ownPending }: { e: Expense; canDecide: boolean; ownPending: boolean }) {
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [pending, start] = React.useTransition();
  const [opening, startOpen] = React.useTransition();
  const rows: [string, React.ReactNode][] = [
    [
      "Amount",
      <span key="a" className="tabular font-semibold">
        {formatNaira(e.amount)}
      </span>,
    ],
    ["Date spent", formatDate(e.spentOn)],
    ["Category", e.category],
    ["Paid from", e.account],
    ["Paid to", e.payee || "—"],
    [
      "Reference",
      e.reference ? (
        <span key="r" className="font-mono">
          {e.reference}
        </span>
      ) : (
        "—"
      ),
    ],
    ["Recorded by", `${e.createdBy ?? "—"}, ${formatDateTime(e.createdAt)}`],
  ];
  if (e.decidedBy) rows.push([e.status === "approved" ? "Approved by" : "Rejected by", e.decidedBy]);
  if (e.rejectReason) rows.push(["Reason", e.rejectReason]);

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6">
      <SheetHeader className="p-0">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground">{e.number}</span>
          <StatusChip tone={STATUS[e.status].tone}>{STATUS[e.status].label}</StatusChip>
        </div>
        <SheetTitle className="text-left">{e.description}</SheetTitle>
        <SheetDescription className="sr-only">Expense details</SheetDescription>
      </SheetHeader>
      <dl className="divide-y rounded-lg border text-[0.8125rem]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex gap-4 px-3 py-2.5">
            <dt className="w-28 shrink-0 text-muted-foreground">{k}</dt>
            <dd className="min-w-0 break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {e.hasReceipt ? (
        <Button
          variant="outline"
          className="gap-1.5 self-start"
          disabled={opening}
          onClick={() =>
            startOpen(async () => {
              const r = await receiptUrl(e.id).catch(() => null);
              if (!r?.ok) return void toast.error(r?.error ?? "Couldn't open the receipt.");
              window.open(r.data, "_blank", "noopener");
            })
          }
        >
          {opening ? <Loader2 className="animate-spin" /> : <Paperclip />}
          View receipt
        </Button>
      ) : (
        <p className="text-[0.8125rem] text-muted-foreground">No receipt attached.</p>
      )}
      {ownPending ? (
        <p className="rounded-md bg-muted px-3 py-2 text-[0.8125rem] text-muted-foreground">
          You recorded this expense, so another accountant or an administrator approves it.
        </p>
      ) : null}
      {canDecide ? (
        <div className="flex gap-2 border-t pt-4">
          <Button
            className="gap-1.5"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await decideExpense(e.id, true).catch(() => null);
                if (!r) return void toast.error("Couldn't reach the server. Try again.");
                if (!r.ok) return void toast.error(r.error);
                toast.success(`${e.number} approved`);
              })
            }
          >
            {pending ? <Loader2 className="animate-spin" /> : <Check />}
            Approve
          </Button>
          <Button variant="outline" onClick={() => setRejectOpen(true)} disabled={pending}>
            Reject
          </Button>
        </div>
      ) : null}
      <ReasonDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title={`Reject ${e.number}?`}
        description="It won't count as spending. The person who recorded it sees your reason."
        confirm="Reject expense"
        success={`${e.number} rejected`}
        action={(reason) => decideExpense(e.id, false, reason)}
      />
    </div>
  );
}

function CategoriesDialog({
  open,
  onOpenChange,
  categories,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  categories: Category[];
}) {
  const [name, setName] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const run = (input: { id?: number; name: string; active: boolean }, after?: () => void) =>
    start(async () => {
      const r = await saveCategory(input).catch(() => null);
      if (!r) return setError("Couldn't reach the server. Try again.");
      if (!r.ok) return setError(r.error);
      setError(null);
      after?.();
    });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Expense categories</DialogTitle>
          <DialogDescription>
            Turn off a category to hide it from new expenses. Past expenses keep it.
          </DialogDescription>
        </DialogHeader>
        <ul className="-mx-1 max-h-72 divide-y overflow-y-auto">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-1 py-2">
              <Checkbox
                id={`cat-${c.id}`}
                checked={c.active}
                disabled={pending}
                onCheckedChange={(v) => run({ id: c.id, name: c.name, active: v === true })}
              />
              <label htmlFor={`cat-${c.id}`} className={cn("text-sm", !c.active && "text-muted-foreground")}>
                {c.name}
              </label>
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run({ name, active: true }, () => setName(""));
          }}
        >
          <Input
            aria-label="New category"
            placeholder="New category"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" variant="outline" disabled={pending || !name.trim()}>
            Add
          </Button>
        </form>
        <FormError>{error}</FormError>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
