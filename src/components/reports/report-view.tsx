"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, Printer } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, formatNaira } from "@/lib/format";
import type { Report } from "@/lib/reports";
import { cn } from "@/lib/utils";

const METHOD: Record<string, string> = {
  cash: "Cash",
  transfer: "Transfer",
  pos: "POS",
  paystack: "Paystack",
  hmo: "HMO",
};
const SOURCE: Record<string, string> = {
  billing: "Services and consultations",
  pharmacy: "Pharmacy",
  laboratory: "Laboratory",
  ward: "Wards",
};
const OUTCOME: Record<string, string> = {
  recovered: "Recovered",
  improved: "Improved",
  referred: "Referred",
  against_advice: "Left against advice",
  died: "Died",
};

function shift(ymd: string, days: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function monthStart(ymd: string) {
  return `${ymd.slice(0, 7)}-01`;
}
function prevMonth(ymd: string) {
  const d = new Date(`${monthStart(ymd)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1);
  const start = d.toISOString().slice(0, 10);
  return { from: start, to: shift(monthStart(ymd), -1) };
}

export function ReportView({
  report,
  error,
  from,
  to,
  today,
}: {
  report: Report | null;
  error: string | null;
  from: string;
  to: string;
  today: string;
}) {
  return (
    <>
      <PageHeader
        title="Reports"
        description={`${formatDate(from)} to ${formatDate(to)}`}
        actions={
          report ? (
            <>
              <Button variant="outline" className="h-9 gap-1.5 print:hidden" onClick={() => exportCsv(report)}>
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

      {error || !report ? (
        <p className="rounded-lg border bg-card px-6 py-10 text-center text-muted-foreground">
          {error ?? "No report."}
        </p>
      ) : (
        <ReportBody r={report} />
      )}
    </>
  );
}

/** Period presets and a from/to range, kept in the URL as ?from=&to=. */
export function PeriodPicker({ from, to, today }: { from: string; to: string; today: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const go = (f: string, t: string) => {
    const next = new URLSearchParams(params.toString());
    next.set("from", f);
    next.set("to", t);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const presets = [
    { label: "Today", from: today, to: today },
    { label: "Last 7 days", from: shift(today, -6), to: today },
    { label: "This month", from: monthStart(today), to: today },
    { label: "Last month", ...prevMonth(today) },
    { label: "This year", from: `${today.slice(0, 4)}-01-01`, to: today },
  ];
  return (
    <div className="mb-6 flex flex-wrap items-end gap-2 print:hidden">
      {presets.map((p) => (
        <button
          key={p.label}
          type="button"
          aria-pressed={p.from === from && p.to === to}
          onClick={() => go(p.from, p.to)}
          className={cn(
            "h-9 rounded-md border px-3 text-[0.8125rem] font-medium transition-colors",
            p.from === from && p.to === to
              ? "border-primary/30 bg-accent text-accent-foreground"
              : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {p.label}
        </button>
      ))}
      <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
        <Input
          type="date"
          aria-label="From"
          value={from}
          max={to}
          onChange={(e) => e.target.value && go(e.target.value, to)}
          className="min-w-0 flex-1 sm:w-40 sm:flex-none"
        />
        <span className="text-muted-foreground">to</span>
        <Input
          type="date"
          aria-label="To"
          value={to}
          min={from}
          max={today}
          onChange={(e) => e.target.value && go(from, e.target.value)}
          className="min-w-0 flex-1 sm:w-40 sm:flex-none"
        />
      </div>
    </div>
  );
}

function ReportBody({ r }: { r: Report }) {
  const occupancy = r.wards.bed_days_available ? (r.wards.bed_days_used / r.wards.bed_days_available) * 100 : 0;
  return (
    <div className="space-y-10">
      <Section title="Money">
        <Stats
          items={[
            { label: "Received", value: formatNaira(r.revenue.total), note: `${r.revenue.count} payments` },
            {
              label: "Billed",
              value: formatNaira(r.billed.total),
              note: `${formatNaira(r.billed.patient)} to patients`,
            },
            {
              label: "Billed to HMOs",
              value: formatNaira(r.billed.total - r.billed.patient),
              note: `${r.billed.by_hmo.reduce((t, h) => t + h.bills, 0)} bills`,
            },
            {
              label: "Owed by patients now",
              value: formatNaira(r.billed.outstanding_now),
              note: "All unpaid bills, any date",
            },
          ]}
        />
        <Panel title="Money received" className="mt-4">
          <DailyBars days={r.revenue.by_day} from={r.period.from} to={r.period.to} />
        </Panel>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Panel title="By payment method">
            <BarList
              rows={Object.entries(r.revenue.by_method).map(([k, v]) => ({
                name: METHOD[k] ?? k,
                value: v,
                label: formatNaira(v),
              }))}
              empty="No payments."
            />
          </Panel>
          <Panel title="By department">
            <BarList
              rows={Object.entries(r.revenue.by_source).map(([k, v]) => ({
                name: SOURCE[k] ?? k,
                value: v,
                label: formatNaira(v),
              }))}
              empty="No payments."
            />
          </Panel>
          <Panel title="Billed to each HMO">
            <BarList
              rows={r.billed.by_hmo.map((h) => ({
                name: `${h.hmo} (${h.bills})`,
                value: h.amount,
                label: formatNaira(h.amount),
              }))}
              empty="No HMO bills."
            />
          </Panel>
          <Panel title="Top services and items">
            <BarList
              rows={r.top_items.map((i) => ({
                name: `${i.name} × ${i.quantity}`,
                value: i.amount ?? 0,
                label: formatNaira(i.amount ?? 0),
              }))}
              empty="Nothing billed."
            />
          </Panel>
        </div>
      </Section>

      <Section title="Patients and consultations">
        <Stats
          items={[
            {
              label: "New patients",
              value: String(r.patients.registered),
              note: `${r.patients.total} registered in total`,
            },
            { label: "Patients billed", value: String(r.patients.seen), note: "At least one bill in the period" },
            { label: "Consultations", value: String(r.consultations.count), note: "" },
          ]}
        />
        <Panel title="Most common diagnoses" className="mt-4">
          <BarList
            rows={r.consultations.top_diagnoses.map((d) => ({
              name: d.diagnosis,
              value: d.count,
              label: String(d.count),
            }))}
            empty="No diagnoses recorded."
          />
        </Panel>
      </Section>

      <Section title="Laboratory">
        <Stats
          items={[
            { label: "Orders", value: String(r.lab.orders), note: `${r.lab.tests} tests` },
            { label: "Critical results", value: String(r.lab.critical), note: "" },
          ]}
        />
        <Panel title="Most requested tests" className="mt-4">
          <BarList
            rows={r.lab.top_tests.map((t) => ({ name: t.name, value: t.count ?? 0, label: String(t.count ?? 0) }))}
            empty="No tests."
          />
        </Panel>
      </Section>

      <Section title="Pharmacy">
        <Stats
          items={[
            { label: "Dispensings", value: String(r.pharmacy.dispensings), note: "" },
            {
              label: "Stock value (cost)",
              value: formatNaira(r.pharmacy.stock_value_cost),
              note: "In-date stock with a recorded cost",
            },
            {
              label: "Stock value (selling)",
              value: formatNaira(r.pharmacy.stock_value_selling),
              note: "In-date stock",
            },
            {
              label: "Expired stock",
              value: formatNaira(r.pharmacy.expired_value),
              note: "Still on the shelf; remove it",
            },
          ]}
        />
        <Panel title="Most dispensed drugs" className="mt-4">
          <BarList
            rows={r.pharmacy.top_drugs.map((d) => ({
              name: d.name,
              value: d.quantity ?? 0,
              label: `${d.quantity} ${d.unit ?? ""} · ${formatNaira(d.amount ?? 0)}`,
            }))}
            empty="Nothing dispensed."
          />
        </Panel>
      </Section>

      <Section title="Wards">
        <Stats
          items={[
            { label: "Admissions", value: String(r.wards.admissions), note: `${r.wards.discharges} discharges` },
            {
              label: "Average stay",
              value: r.wards.average_stay_days !== null ? `${r.wards.average_stay_days} days` : "—",
              note: "Of patients discharged in the period",
            },
            {
              label: "Bed occupancy",
              value: `${occupancy.toFixed(0)}%`,
              note: `${Math.round(r.wards.bed_days_used)} of ${r.wards.bed_days_available} bed-days`,
            },
          ]}
        />
        <Panel title="Discharge outcomes" className="mt-4">
          <BarList
            rows={Object.entries(r.wards.outcomes).map(([k, v]) => ({
              name: OUTCOME[k] ?? k,
              value: v,
              label: String(v),
            }))}
            empty="No discharges."
          />
        </Panel>
      </Section>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid-page">
      <h2 className="mb-3 text-base font-semibold tracking-[-0.01em]">{title}</h2>
      {children}
    </section>
  );
}

export function Stats({ items }: { items: { label: string; value: string; note: string }[] }) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 overflow-hidden rounded-lg border bg-card",
        items.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3",
      )}
    >
      {items.map((s, i) => (
        <div
          key={s.label}
          className={cn("p-4", i % 2 === 1 && "border-l", i >= 2 && "border-t lg:border-t-0", i >= 2 && "lg:border-l")}
        >
          <dt className="text-[0.8125rem] text-muted-foreground">{s.label}</dt>
          <dd className="mt-1 tabular text-xl font-semibold tracking-[-0.01em]">{s.value}</dd>
          {s.note ? <dd className="text-xs text-muted-foreground">{s.note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

export function Panel({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg border bg-card p-4", className)}>
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      {children}
    </div>
  );
}

/** Ranked horizontal bars: one hue, value text in the text colour. */
export function BarList({ rows, empty }: { rows: { name: string; value: number; label: string }[]; empty: string }) {
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const max = Math.max(1, ...sorted.map((r) => r.value));
  if (!sorted.length) return <p className="py-4 text-center text-[0.8125rem] text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {sorted.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
            <span className="min-w-0 truncate">{r.name}</span>
            <span className="shrink-0 tabular font-medium">{r.label}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary/80"
              style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Money received per day (or per month for long periods). Single series, hover for exact values, table view for access. */
function DailyBars({ days, from, to }: { days: { day: string; amount: number }[]; from: string; to: string }) {
  const [table, setTable] = React.useState(false);
  const [hover, setHover] = React.useState<number | null>(null);
  const byDay = new Map(days.map((d) => [d.day, Number(d.amount)]));
  const span = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  const monthly = span > 62;
  const buckets: { key: string; label: string; amount: number }[] = [];
  if (monthly) {
    const m = new Map<string, number>();
    for (const [d, a] of byDay) m.set(d.slice(0, 7), (m.get(d.slice(0, 7)) ?? 0) + a);
    for (
      let d = new Date(`${from.slice(0, 7)}-01T00:00:00Z`);
      d.toISOString().slice(0, 7) <= to.slice(0, 7);
      d.setUTCMonth(d.getUTCMonth() + 1)
    ) {
      const k = d.toISOString().slice(0, 7);
      buckets.push({
        key: k,
        label: new Intl.DateTimeFormat("en-NG", { month: "short", year: "numeric", timeZone: "UTC" }).format(d),
        amount: m.get(k) ?? 0,
      });
    }
  } else {
    for (let i = 0; i < span; i++) {
      const d = new Date(`${from}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + i);
      const k = d.toISOString().slice(0, 10);
      buckets.push({ key: k, label: formatDate(k), amount: byDay.get(k) ?? 0 });
    }
  }
  const max = Math.max(1, ...buckets.map((b) => b.amount));
  const shown = hover !== null ? buckets[hover] : null;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-[0.8125rem]">
        <span className="tabular text-muted-foreground">
          {shown ? (
            <>
              {shown.label}: <span className="font-medium text-foreground">{formatNaira(shown.amount)}</span>
            </>
          ) : (
            `Per ${monthly ? "month" : "day"} · tap or hover a bar for the amount`
          )}
        </span>
        <button
          type="button"
          className="font-medium text-primary hover:underline print:hidden"
          onClick={() => setTable((t) => !t)}
        >
          {table ? "Show chart" : "Show as table"}
        </button>
      </div>
      {table ? (
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-[0.8125rem]">
            <tbody className="divide-y">
              {buckets.map((b) => (
                <tr key={b.key}>
                  <td className="py-1.5 text-muted-foreground">{b.label}</td>
                  <td className="py-1.5 text-right tabular">{formatNaira(b.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <div
            className="flex h-40 items-end gap-[2px] border-b"
            role="img"
            aria-label={`Money received per ${monthly ? "month" : "day"}`}
            onMouseLeave={() => setHover(null)}
          >
            {buckets.map((b, i) => (
              <div
                key={b.key}
                className="group flex h-full min-w-0 flex-1 cursor-default items-end"
                onMouseEnter={() => setHover(i)}
                onTouchStart={() => setHover(i)}
                title={`${b.label}: ${formatNaira(b.amount)}`}
              >
                <div
                  className={cn(
                    "w-full rounded-t-[4px] transition-colors",
                    b.amount ? (hover === i ? "bg-primary" : "bg-primary/70") : "bg-transparent",
                  )}
                  style={{ height: b.amount ? `${Math.max(2, (b.amount / max) * 100)}%` : 0 }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex justify-between tabular text-xs text-muted-foreground">
            <span>{buckets[0]?.label}</span>
            <span>Highest {formatNaira(max === 1 && !buckets.some((b) => b.amount) ? 0 : max)}</span>
            <span>{buckets[buckets.length - 1]?.label}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function exportCsv(r: Report) {
  const rows: (string | number)[][] = [];
  const add = (section: string, pairs: [string, string | number][]) => {
    rows.push([section]);
    pairs.forEach(([k, v]) => rows.push([k, v]));
    rows.push([]);
  };
  rows.push(["Tent of Life report", `${r.period.from} to ${r.period.to}`]);
  rows.push([]);
  add("Money", [
    ["Received", r.revenue.total],
    ["Payments", r.revenue.count],
    ["Billed", r.billed.total],
    ["Billed to patients", r.billed.patient],
    ["Owed by patients now", r.billed.outstanding_now],
    ...Object.entries(r.revenue.by_method).map(([k, v]) => [`Received by ${METHOD[k] ?? k}`, v] as [string, number]),
    ...Object.entries(r.revenue.by_source).map(([k, v]) => [`Received for ${SOURCE[k] ?? k}`, v] as [string, number]),
    ...r.billed.by_hmo.map((h) => [`Billed to ${h.hmo}`, h.amount] as [string, number]),
  ]);
  add(
    "Money received per day",
    r.revenue.by_day.map((d) => [d.day, d.amount]),
  );
  add(
    "Top services and items (amount)",
    r.top_items.map((i) => [`${i.name} × ${i.quantity}`, i.amount ?? 0]),
  );
  add("Patients", [
    ["New patients", r.patients.registered],
    ["Patients billed", r.patients.seen],
    ["Consultations", r.consultations.count],
    ...r.consultations.top_diagnoses.map((d) => [`Diagnosis: ${d.diagnosis}`, d.count] as [string, number]),
  ]);
  add("Laboratory", [
    ["Orders", r.lab.orders],
    ["Tests", r.lab.tests],
    ["Critical results", r.lab.critical],
    ...r.lab.top_tests.map((t) => [t.name, t.count ?? 0] as [string, number]),
  ]);
  add("Pharmacy", [
    ["Dispensings", r.pharmacy.dispensings],
    ["Stock value at cost", r.pharmacy.stock_value_cost],
    ["Stock value at selling price", r.pharmacy.stock_value_selling],
    ["Expired stock value", r.pharmacy.expired_value],
    ...r.pharmacy.top_drugs.map((d) => [`${d.name} (${d.unit ?? ""})`, d.quantity ?? 0] as [string, number]),
  ]);
  add("Wards", [
    ["Admissions", r.wards.admissions],
    ["Discharges", r.wards.discharges],
    ["Average stay (days)", r.wards.average_stay_days ?? ""],
    ["Bed-days used", r.wards.bed_days_used],
    ["Bed-days available", r.wards.bed_days_available],
    ...Object.entries(r.wards.outcomes).map(([k, v]) => [`Outcome: ${OUTCOME[k] ?? k}`, v] as [string, number]),
  ]);
  const csv = rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `tent-of-life-report-${r.period.from}-to-${r.period.to}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
