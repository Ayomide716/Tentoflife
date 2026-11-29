"use client";

import { usePathname, useRouter } from "next/navigation";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatNaira, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type DayPayment = {
  id: string;
  receiptNo: string;
  amount: number;
  method: "cash" | "transfer" | "pos" | "paystack" | "hmo";
  reference: string | null;
  receivedAt: string;
  refunded: boolean;
  cashier: string;
  invoiceNumber: string;
  customer: string;
};

const METHODS = [
  ["cash", "Cash"],
  ["transfer", "Transfer"],
  ["pos", "POS"],
  ["paystack", "Paystack"],
  ["hmo", "HMO"],
] as const;

export function DayView({ date, payments }: { date: string; payments: DayPayment[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const live = payments.filter((p) => !p.refunded);
  const total = live.reduce((t, p) => t + p.amount, 0);
  const byMethod = METHODS.map(([m, label]) => ({
    label,
    amount: live.filter((p) => p.method === m).reduce((t, p) => t + p.amount, 0),
    count: live.filter((p) => p.method === m).length,
  }));
  const cashiers = [...new Set(live.map((p) => p.cashier))].map((c) => ({
    name: c,
    amount: live.filter((p) => p.cashier === c).reduce((t, p) => t + p.amount, 0),
    cash: live.filter((p) => p.cashier === c && p.method === "cash").reduce((t, p) => t + p.amount, 0),
    count: live.filter((p) => p.cashier === c).length,
  }));

  return (
    <div className="print:text-black">
      <div className="mb-6 flex flex-wrap items-end gap-3 print:hidden">
        <label className="space-y-1.5">
          <span className="block text-sm font-medium">Day</span>
          <Input
            type="date"
            value={date}
            onChange={(e) => router.replace(`${pathname}?date=${e.target.value}`)}
            className="h-9 w-44"
          />
        </label>
        <Button variant="outline" className="h-9 gap-1.5 sm:ml-auto" onClick={() => window.print()}>
          <Printer />
          Print report
        </Button>
      </div>

      <div className="mb-6 rounded-lg border bg-card p-4 sm:p-5">
        <div className="text-[0.8125rem] text-muted-foreground">Taken on {date}</div>
        <div className="mt-1 tabular text-2xl font-semibold tracking-[-0.02em]">{formatNaira(total)}</div>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-5">
          {byMethod.map((m) => (
            <div key={m.label}>
              <dt className="text-xs text-muted-foreground">{m.label}</dt>
              <dd className="tabular font-medium">
                {formatNaira(m.amount)} <span className="text-xs font-normal text-muted-foreground">({m.count})</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <h2 className="mb-3 text-[0.9375rem] font-semibold">By cashier</h2>
      <div className="mb-8 overflow-hidden rounded-lg border bg-card">
        {cashiers.length === 0 ? (
          <p className="px-5 py-8 text-center text-muted-foreground">No payments on this day.</p>
        ) : (
          <table className="w-full text-left">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="py-2.5 pr-3 pl-4 font-medium sm:pl-5">Cashier</th>
                <th className="px-3 py-2.5 text-right font-medium">Payments</th>
                <th className="px-3 py-2.5 text-right font-medium">Cash to hand in</th>
                <th className="py-2.5 pr-4 pl-3 text-right font-medium sm:pr-5">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {cashiers.map((c) => (
                <tr key={c.name}>
                  <td className="py-2.5 pr-3 pl-4 font-medium sm:pl-5">{c.name}</td>
                  <td className="px-3 py-2.5 text-right tabular">{c.count}</td>
                  <td className="px-3 py-2.5 text-right tabular">{formatNaira(c.cash)}</td>
                  <td className="py-2.5 pr-4 pl-3 text-right tabular font-medium sm:pr-5">{formatNaira(c.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <h2 className="mb-3 text-[0.9375rem] font-semibold">Every payment</h2>
      <div className="overflow-hidden rounded-lg border bg-card">
        {payments.length === 0 ? (
          <p className="px-5 py-8 text-center text-muted-foreground">Nothing taken yet.</p>
        ) : (
          <table className="w-full text-left text-[0.8125rem]">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="py-2 pr-3 pl-4 font-medium sm:pl-5">Time</th>
                <th className="px-3 py-2 font-medium">Receipt</th>
                <th className="px-3 py-2 font-medium">Patient</th>
                <th className="hidden px-3 py-2 font-medium md:table-cell">Method</th>
                <th className="hidden px-3 py-2 font-medium lg:table-cell">Cashier</th>
                <th className="py-2 pr-4 pl-3 text-right font-medium sm:pr-5">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {payments.map((p) => (
                <tr key={p.id} className={cn(p.refunded && "text-muted-foreground line-through")}>
                  <td className="py-2 pr-3 pl-4 tabular sm:pl-5">{formatTime(p.receivedAt)}</td>
                  <td className="px-3 py-2 font-mono">{p.receiptNo}</td>
                  <td className="px-3 py-2">{p.customer}</td>
                  <td className="hidden px-3 py-2 md:table-cell">
                    {METHODS.find(([m]) => m === p.method)?.[1]}
                    {p.reference ? ` · ${p.reference}` : ""}
                  </td>
                  <td className="hidden px-3 py-2 lg:table-cell">{p.cashier}</td>
                  <td className="py-2 pr-4 pl-3 text-right tabular sm:pr-5">{formatNaira(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
