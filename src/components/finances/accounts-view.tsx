"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeftRight, Download, HandCoins, Loader2, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { PageHeader } from "@/components/page-header";
import { PeriodPicker } from "@/components/reports/report-view";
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
import { recordOtherIncome, recordTransfer, saveAccount } from "@/lib/actions/finances";
import { ACCOUNT_KIND } from "@/lib/finance-kinds";
import type { Account, Movement } from "@/lib/finances";
import { formatDate, formatNaira } from "@/lib/format";
import { cn } from "@/lib/utils";

const KIND: Record<string, string> = {
  payment: "Payment received",
  refund: "Refund",
  expense: "Expense",
  transfer_out: "Transfer out",
  transfer_in: "Transfer in",
  other_income: "Other income",
};

function withBalances(book: { broughtForward: number; movements: Movement[] } | null) {
  const out: (Movement & { balance: number })[] = [];
  let balance = book?.broughtForward ?? 0;
  for (const m of book?.movements ?? []) {
    balance += m.amount;
    out.push({ ...m, balance });
  }
  return out;
}

function signed(n: number) {
  return n < 0 ? `−${formatNaira(-n)}` : formatNaira(n);
}

export function AccountsView({
  accounts,
  selected,
  book,
  from,
  to,
  today,
}: {
  accounts: Account[];
  selected: Account | null;
  book: { broughtForward: number; movements: Movement[] } | null;
  from: string;
  to: string;
  today: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [dialog, setDialog] = React.useState<null | "transfer" | "income" | "account">(null);
  const [editing, setEditing] = React.useState<Account | null>(null);
  const active = accounts.filter((a) => a.active);
  const total = active.reduce((t, a) => t + a.balance, 0);
  const select = (id: number) => {
    const next = new URLSearchParams(params.toString());
    next.set("account", String(id));
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const rows = withBalances(book);
  const running = rows.length ? rows[rows.length - 1].balance : (book?.broughtForward ?? 0);
  const moneyIn = rows.filter((r) => r.amount > 0).reduce((t, r) => t + r.amount, 0);
  const moneyOut = rows.filter((r) => r.amount < 0).reduce((t, r) => t - r.amount, 0);

  return (
    <>
      <PageHeader
        title="Cash & bank"
        description={`${formatNaira(total)} across ${active.length} accounts today. Payments, expenses and transfers post here automatically.`}
        actions={
          <>
            <Button
              variant="ghost"
              className="h-9 gap-1.5"
              onClick={() => {
                setEditing(null);
                setDialog("account");
              }}
            >
              <Plus />
              Add account
            </Button>
            <Button variant="outline" className="h-9 gap-1.5" onClick={() => setDialog("income")}>
              <HandCoins />
              Other income
            </Button>
            <Button className="h-9 gap-1.5" onClick={() => setDialog("transfer")}>
              <ArrowLeftRight />
              Transfer
            </Button>
          </>
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-5">
        {accounts.map((a) => (
          <div
            key={a.id}
            className={cn(
              "group relative rounded-lg border bg-card transition-colors",
              selected?.id === a.id ? "border-primary/40 bg-accent/40" : "hover:bg-muted/40",
              !a.active && "opacity-60",
            )}
          >
            <button
              type="button"
              onClick={() => select(a.id)}
              aria-pressed={selected?.id === a.id}
              className="block w-full rounded-lg p-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:p-4"
            >
              <p className="pr-7 text-[0.8125rem] font-medium">{a.name}</p>
              <p className="text-xs text-muted-foreground">
                {ACCOUNT_KIND[a.kind]}
                {a.active ? "" : " · closed"}
              </p>
              <p
                className={cn(
                  "mt-2 tabular text-lg font-semibold tracking-[-0.01em]",
                  a.balance < 0 && "text-destructive",
                )}
              >
                {signed(a.balance)}
              </p>
            </button>
            <button
              type="button"
              aria-label={`Edit ${a.name}`}
              onClick={() => {
                setEditing(a);
                setDialog("account");
              }}
              className="absolute top-3 right-3 rounded-md p-1.5 text-muted-foreground opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
            >
              <Pencil className="size-3.5" />
            </button>
          </div>
        ))}
      </div>

      {selected && book ? (
        <section>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold tracking-[-0.01em]">{selected.name} book</h2>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => exportBook(selected, from, to, book.broughtForward, rows)}
            >
              <Download />
              Export CSV
            </Button>
          </div>
          <PeriodPicker from={from} to={to} today={today} />
          <dl className="mb-4 grid grid-cols-2 overflow-hidden rounded-lg border bg-card lg:grid-cols-4">
            {[
              ["Brought forward", signed(book.broughtForward)],
              ["Money in", formatNaira(moneyIn)],
              ["Money out", formatNaira(moneyOut)],
              ["Closing balance", signed(running)],
            ].map(([k, v], i) => (
              <div
                key={k}
                className={cn("p-4", i % 2 === 1 && "border-l", i >= 2 && "border-t lg:border-t-0 lg:border-l")}
              >
                <dt className="text-[0.8125rem] text-muted-foreground">{k}</dt>
                <dd className="mt-1 tabular text-lg font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          {rows.length === 0 ? (
            <p className="rounded-lg border bg-card px-6 py-10 text-center text-muted-foreground">
              No money moved through {selected.name} in this period.
            </p>
          ) : (
            <>
              <ul className="divide-y rounded-lg border bg-card md:hidden">
                {rows.map((r, i) => (
                  <li key={i} className="flex items-start gap-3 px-4 py-3 text-[0.8125rem]">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{r.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(r.onDate)} · {KIND[r.kind] ?? r.kind}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular font-medium">
                        {r.amount > 0 ? `+${formatNaira(r.amount)}` : signed(r.amount)}
                      </p>
                      <p className={cn("tabular text-xs text-muted-foreground", r.balance < 0 && "text-destructive")}>
                        {signed(r.balance)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="relative hidden overflow-x-auto rounded-lg border bg-card md:block">
                <table className="w-full min-w-[40rem] text-[0.8125rem]">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="px-3 py-2.5 font-medium">Date</th>
                      <th className="px-3 py-2.5 font-medium">Details</th>
                      <th className="px-3 py-2.5 text-right font-medium">In</th>
                      <th className="px-3 py-2.5 text-right font-medium">Out</th>
                      <th className="px-3 py-2.5 text-right font-medium">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i} className="h-10 border-b last:border-0">
                        <td className="px-3 tabular whitespace-nowrap">{formatDate(r.onDate)}</td>
                        <td className="max-w-[24rem] px-3 py-1.5">
                          <p className="truncate">{r.description}</p>
                          <p className="text-xs text-muted-foreground">{KIND[r.kind] ?? r.kind}</p>
                        </td>
                        <td className="px-3 text-right tabular">{r.amount > 0 ? formatNaira(r.amount) : ""}</td>
                        <td className="px-3 text-right tabular">{r.amount < 0 ? formatNaira(-r.amount) : ""}</td>
                        <td className={cn("px-3 text-right tabular font-medium", r.balance < 0 && "text-destructive")}>
                          {signed(r.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      ) : null}

      <Dialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent className="sm:max-w-md">
          {dialog === "transfer" ? (
            <TransferForm accounts={active} today={today} onDone={() => setDialog(null)} />
          ) : dialog === "income" ? (
            <IncomeForm accounts={active} today={today} onDone={() => setDialog(null)} />
          ) : dialog === "account" ? (
            <AccountForm account={editing} today={today} onDone={() => setDialog(null)} />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function AccountSelect({
  id,
  value,
  onChange,
  accounts,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  accounts: Account[];
  placeholder: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {accounts.map((a) => (
          <SelectItem key={a.id} value={String(a.id)}>
            {a.name} <span className="tabular text-muted-foreground">({signed(a.balance)})</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function useSubmit(onDone: () => void) {
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const submit = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, success: string) =>
    start(async () => {
      const r = await fn().catch(() => null);
      if (!r) return setError("Couldn't reach the server. Try again.");
      if (!r.ok) return setError(r.error);
      toast.success(success);
      onDone();
    });
  return { error, setError, pending, submit };
}

function Footer({ pending, label, onCancel }: { pending: boolean; label: string; onCancel: () => void }) {
  return (
    <DialogFooter>
      <Button type="button" variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : null}
        {label}
      </Button>
    </DialogFooter>
  );
}

function TransferForm({ accounts, today, onDone }: { accounts: Account[]; today: string; onDone: () => void }) {
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [on, setOn] = React.useState(today);
  const [note, setNote] = React.useState("");
  const { error, setError, pending, submit } = useSubmit(onDone);
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!from || !to) return setError("Choose both accounts.");
        if (from === to) return setError("Choose two different accounts.");
        if (!(Number(amount) > 0)) return setError("Enter an amount above zero.");
        submit(
          () => recordTransfer({ from: Number(from), to: Number(to), amount: Number(amount), on, note }),
          `${formatNaira(Number(amount))} moved`,
        );
      }}
    >
      <DialogHeader>
        <DialogTitle>Transfer between accounts</DialogTitle>
        <DialogDescription>For example, banking the day&apos;s cash or topping up petty cash.</DialogDescription>
      </DialogHeader>
      <FormField id="tr-from" label="From">
        <AccountSelect id="tr-from" value={from} onChange={setFrom} accounts={accounts} placeholder="Money leaves" />
      </FormField>
      <FormField id="tr-to" label="To">
        <AccountSelect id="tr-to" value={to} onChange={setTo} accounts={accounts} placeholder="Money arrives" />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="tr-amt" label="Amount (₦)">
          <Input
            id="tr-amt"
            type="number"
            inputMode="decimal"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="tabular"
          />
        </FormField>
        <FormField id="tr-on" label="Date">
          <Input id="tr-on" type="date" max={today} value={on} onChange={(e) => setOn(e.target.value)} />
        </FormField>
      </div>
      <FormField id="tr-note" label="Note" optional>
        <Input id="tr-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Teller 004512" />
      </FormField>
      <FormError>{error}</FormError>
      <Footer pending={pending} label="Record transfer" onCancel={onDone} />
    </form>
  );
}

function IncomeForm({ accounts, today, onDone }: { accounts: Account[]; today: string; onDone: () => void }) {
  const [accountId, setAccountId] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [on, setOn] = React.useState(today);
  const [description, setDescription] = React.useState("");
  const { error, setError, pending, submit } = useSubmit(onDone);
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (description.trim().length < 2) return setError("Say where the money came from.");
        if (!accountId) return setError("Choose the account it went into.");
        if (!(Number(amount) > 0)) return setError("Enter an amount above zero.");
        submit(
          () => recordOtherIncome({ accountId: Number(accountId), amount: Number(amount), on, description }),
          "Income recorded",
        );
      }}
    >
      <DialogHeader>
        <DialogTitle>Other income</DialogTitle>
        <DialogDescription>
          Money that didn&apos;t come from a patient bill: grants, donations, rent, interest. Patient payments post on
          their own.
        </DialogDescription>
      </DialogHeader>
      <FormField id="oi-desc" label="Where from?">
        <Input
          id="oi-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Church donation"
          autoFocus
        />
      </FormField>
      <FormField id="oi-acc" label="Paid into">
        <AccountSelect
          id="oi-acc"
          value={accountId}
          onChange={setAccountId}
          accounts={accounts}
          placeholder="Choose an account"
        />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="oi-amt" label="Amount (₦)">
          <Input
            id="oi-amt"
            type="number"
            inputMode="decimal"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="tabular"
          />
        </FormField>
        <FormField id="oi-on" label="Date">
          <Input id="oi-on" type="date" max={today} value={on} onChange={(e) => setOn(e.target.value)} />
        </FormField>
      </div>
      <FormError>{error}</FormError>
      <Footer pending={pending} label="Record income" onCancel={onDone} />
    </form>
  );
}

function AccountForm({ account, today, onDone }: { account: Account | null; today: string; onDone: () => void }) {
  const [name, setName] = React.useState(account?.name ?? "");
  const [kind, setKind] = React.useState<Account["kind"]>(account?.kind ?? "bank");
  const [opening, setOpening] = React.useState(account ? String(account.openingBalance) : "0");
  const [openedOn, setOpenedOn] = React.useState(account?.openedOn ?? today);
  const [active, setActive] = React.useState(account?.active ?? true);
  const { error, pending, submit } = useSubmit(onDone);
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit(
          () => saveAccount({ id: account?.id, name, kind, openingBalance: Number(opening || 0), openedOn, active }),
          account ? "Account saved" : "Account added",
        );
      }}
    >
      <DialogHeader>
        <DialogTitle>{account ? `Edit ${account.name}` : "Add an account"}</DialogTitle>
        <DialogDescription>
          The opening balance is what was in the account on the start date. Count the cash or check the bank statement.
        </DialogDescription>
      </DialogHeader>
      <FormField id="ac-name" label="Name">
        <Input
          id="ac-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Zenith current account"
        />
      </FormField>
      <FormField id="ac-kind" label="Type">
        <Select value={kind} onValueChange={(v) => setKind(v as Account["kind"])}>
          <SelectTrigger id="ac-kind" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(ACCOUNT_KIND).map(([k, v]) => (
              <SelectItem key={k} value={k}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="ac-open" label="Opening balance (₦)">
          <Input
            id="ac-open"
            type="number"
            inputMode="decimal"
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
            className="tabular"
          />
        </FormField>
        <FormField id="ac-on" label="As of">
          <Input id="ac-on" type="date" max={today} value={openedOn} onChange={(e) => setOpenedOn(e.target.value)} />
        </FormField>
      </div>
      {account?.receivesMethod ? (
        <p className="text-[0.8125rem] text-muted-foreground">
          Patient payments by <StatusChip>{account.receivesMethod}</StatusChip> post to this account.
        </p>
      ) : null}
      {account ? (
        <div className="flex items-center gap-2">
          <Checkbox id="ac-active" checked={active} onCheckedChange={(v) => setActive(v === true)} />
          <Label htmlFor="ac-active" className="font-normal">
            In use (untick to close the account; its history stays)
          </Label>
        </div>
      ) : null}
      <FormError>{error}</FormError>
      <Footer pending={pending} label={account ? "Save" : "Add account"} onCancel={onDone} />
    </form>
  );
}

function exportBook(
  account: Account,
  from: string,
  to: string,
  broughtForward: number,
  rows: (Movement & { balance: number })[],
) {
  const esc = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
  const lines: (string | number)[][] = [
    [`${account.name} book`, `${from} to ${to}`],
    [],
    ["Date", "Details", "Type", "In", "Out", "Balance"],
    [from, "Brought forward", "", "", "", broughtForward],
    ...rows.map((r) => [
      r.onDate,
      r.description,
      KIND[r.kind] ?? r.kind,
      r.amount > 0 ? r.amount : "",
      r.amount < 0 ? -r.amount : "",
      r.balance,
    ]),
  ];
  const csv = lines.map((l) => l.map(esc).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${account.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${from}-to-${to}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
