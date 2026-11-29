"use client";

import * as React from "react";
import Link from "next/link";
import { Download, Printer } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { BarList, Panel, PeriodPicker, Section, Stats } from "@/components/reports/report-view";
import { Button } from "@/components/ui/button";
import type { FinanceSummary } from "@/lib/finances";
import { formatDate, formatNaira } from "@/lib/format";
import { cn } from "@/lib/utils";

const SOURCE: Record<string, string> = {
  billing: "Services and consultations",
  pharmacy: "Pharmacy",
  laboratory: "Laboratory",
  ward: "Wards",
};

function monthLabel(ym: string) {
  return new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-NG", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function FinanceOverview({
  summary,
  error,
  from,
  to,
  today,
}: {
  summary: FinanceSummary | null;
  error: string | null;
  from: string;
  to: string;
  today: string;
}) {
  return (
    <>
      <PageHeader
        title="Profit & loss"
        description={`${formatDate(from)} to ${formatDate(to)}. Income is money received; expenses are approved spending.`}
        actions={
          summary ? (
            <>
              <Button variant="outline" className="h-9 gap-1.5 print:hidden" onClick={() => exportCsv(summary)}>
                <Download />
                Export CSV
              </Button>
              <Button variant="outline" className="h-9 gap-1.5 print:hidden" onClick={() => window.print()}>
                <Printer />
                Print
              </Button>
            </>
          ) : null
        }
      />
      <PeriodPicker from={from} to={to} today={today} />
      {error || !summary ? (
        <p className="rounded-lg border bg-card px-6 py-10 text-center text-muted-foreground">
          {error ?? "No figures for this period."}
        </p>
      ) : (
        <Body s={summary} />
      )}
    </>
  );
}

function Body({ s }: { s: FinanceSummary }) {
  const income = Number(s.patient_income) + Number(s.other_income);
  const net = income - Number(s.expenses);
  const margin = income > 0 ? (net / income) * 100 : null;
  return (
    <div className="space-y-10">
      <Section title="Summary">
        <Stats
          items={[
            {
              label: "Income",
              value: formatNaira(income),
              note: `${formatNaira(s.other_income)} from outside patient bills`,
            },
            { label: "Expenses", value: formatNaira(s.expenses), note: "Approved only" },
            {
              label: net < 0 ? "Net loss" : "Net profit",
              value: formatNaira(Math.abs(net)),
              note: margin === null ? "No income yet" : `${margin.toFixed(1)}% of income`,
            },
            {
              label: "Awaiting approval",
              value: formatNaira(s.pending_expenses.amount),
              note: `${s.pending_expenses.count} expense${s.pending_expenses.count === 1 ? "" : "s"}, not counted yet`,
            },
          ]}
        />
        {s.pending_expenses.count > 0 ? (
          <p className="mt-2 text-[0.8125rem] text-muted-foreground print:hidden">
            <Link
              href="/finances/expenses?status=pending"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Review pending expenses
            </Link>{" "}
            to include them.
          </p>
        ) : null}
      </Section>

      <Section title="Month by month">
        <Panel title="Income, expenses and result">
          <Monthly rows={s.by_month} />
        </Panel>
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Income by source">
          <BarList
            rows={[
              ...Object.entries(s.income_by_source).map(([k, v]) => ({
                name: SOURCE[k] ?? k,
                value: Number(v),
                label: formatNaira(v),
              })),
              ...s.other_income_items.map((o) => ({
                name: `${o.name} (other income)`,
                value: Number(o.amount),
                label: formatNaira(o.amount),
              })),
            ]}
            empty="No income in this period."
          />
        </Panel>
        <Panel title="Expenses by category">
          <BarList
            rows={s.expenses_by_category.map((c) => ({
              name: c.name,
              value: Number(c.amount),
              label: formatNaira(c.amount),
            }))}
            empty="No approved expenses in this period."
          />
        </Panel>
      </div>
    </div>
  );
}

/** One row per month. The result bar is diverging around zero: blue for profit, red for a loss. */
function Monthly({ rows }: { rows: FinanceSummary["by_month"] }) {
  if (!rows.length)
    return <p className="py-4 text-center text-[0.8125rem] text-muted-foreground">Nothing in this period.</p>;
  const nets = rows.map((r) => Number(r.income) - Number(r.expenses));
  const max = Math.max(1, ...nets.map((n) => Math.abs(n)));
  return (
    <div className="relative -mx-4 overflow-x-auto">
      <table className="w-full min-w-[34rem] text-[0.8125rem]">
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th className="px-4 py-2 font-medium">Month</th>
            <th className="px-3 py-2 text-right font-medium">Income</th>
            <th className="px-3 py-2 text-right font-medium">Expenses</th>
            <th className="px-3 py-2 text-right font-medium">Result</th>
            <th className="w-[28%] px-4 py-2 font-medium">
              <span className="sr-only">Result chart</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const n = nets[i];
            const w = (Math.abs(n) / max) * 50;
            return (
              <tr key={r.month} className="border-b last:border-0">
                <td className="px-4 py-2 whitespace-nowrap">{monthLabel(r.month)}</td>
                <td className="px-3 py-2 text-right tabular">{formatNaira(r.income)}</td>
                <td className="px-3 py-2 text-right tabular">{formatNaira(r.expenses)}</td>
                <td className={cn("px-3 py-2 text-right tabular font-medium", n < 0 && "text-destructive")}>
                  {n < 0 ? `−${formatNaira(-n)}` : formatNaira(n)}
                </td>
                <td className="px-4 py-2" aria-hidden>
                  <div className="relative h-2 rounded-full bg-muted">
                    <div className="absolute inset-y-[-3px] left-1/2 w-px bg-border" />
                    {n !== 0 ? (
                      <div
                        className={cn(
                          "absolute inset-y-0 rounded-full",
                          n > 0 ? "left-1/2 bg-primary/80" : "right-1/2 bg-destructive/80",
                        )}
                        style={{ width: `${Math.max(1, w)}%` }}
                      />
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function exportCsv(s: FinanceSummary) {
  const esc = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
  const lines: (string | number)[][] = [
    ["Tent of Life profit and loss", `${s.period.from} to ${s.period.to}`],
    [],
    ["Income"],
    ...Object.entries(s.income_by_source).map(([k, v]) => [SOURCE[k] ?? k, v]),
    ...s.other_income_items.map((o) => [`${o.name} (other income)`, o.amount]),
    ["Total income", Number(s.patient_income) + Number(s.other_income)],
    [],
    ["Expenses"],
    ...s.expenses_by_category.map((c) => [c.name, c.amount]),
    ["Total expenses", s.expenses],
    [],
    ["Net result", Number(s.patient_income) + Number(s.other_income) - Number(s.expenses)],
    [],
    ["Month", "Income", "Expenses", "Result"],
    ...s.by_month.map((m) => [m.month, m.income, m.expenses, Number(m.income) - Number(m.expenses)]),
  ];
  const csv = lines.map((l) => l.map(esc).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `profit-and-loss-${s.period.from}-to-${s.period.to}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
