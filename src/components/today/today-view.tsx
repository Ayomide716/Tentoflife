import Link from "next/link";
import { AlertTriangle, ArrowRight, CircleAlert, CircleCheck, Info } from "lucide-react";
import { PageHeader, SectionHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { formatLongDate, formatNaira, formatTime, greeting } from "@/lib/format";
import type { Attention, TodayData } from "@/lib/today";
import { cn } from "@/lib/utils";

const METHOD = [
  ["cash", "Cash", "bg-chart-1"],
  ["transfer", "Transfer", "bg-chart-2"],
  ["pos", "POS", "bg-chart-3"],
  ["paystack", "Paystack", "bg-chart-4"],
  ["hmo", "HMO", "bg-chart-5"],
] as const;

export function TodayView({ now, firstName, data }: { now: Date; firstName: string; data: TodayData }) {
  const tiles = [
    { label: "Registered today", value: data.registeredToday, note: "New patients", href: "/patients" },
    {
      label: "Samples to collect",
      value: data.lab.toCollect,
      note: `${data.lab.inProgress} in progress`,
      href: "/laboratory?status=ordered",
      warn: data.lab.toCollect > 5,
    },
    {
      label: "Results to release",
      value: data.lab.toRelease,
      note: "Waiting for the lab to sign off",
      href: "/laboratory?status=resulted",
      warn: data.lab.toRelease > 0,
    },
    {
      label: "Bills owing today",
      value: data.owingToday.count,
      note: `${formatNaira(data.owingToday.amount)} unpaid`,
      href: "/billing?show=owing",
      warn: data.owingToday.count > 0,
    },
  ];
  const live = data.payments.filter((p) => !p.refunded);
  const total = live.reduce((t, p) => t + p.amount, 0);
  const byMethod = METHOD.map(([m, label, color]) => ({
    label,
    color,
    amount: live.filter((p) => p.method === m).reduce((t, p) => t + p.amount, 0),
  })).filter((m) => m.amount > 0);
  const beds = data.wards.reduce((t, w) => t + w.beds, 0);
  const occupied = data.wards.reduce((t, w) => t + w.occupied, 0);

  return (
    <>
      <PageHeader title={`${greeting(now)}, ${firstName}`} description={formatLongDate(now)} />

      <section aria-labelledby="now" className="mb-8">
        <SectionHeader id="now" title="Right now" />
        <div className="grid grid-cols-2 overflow-hidden rounded-lg border bg-card lg:grid-cols-4">
          {tiles.map((t, i) => (
            <Link
              key={t.label}
              href={t.href}
              className={cn(
                "group flex flex-col gap-1 p-4 transition-colors hover:bg-muted/60 focus-visible:-outline-offset-2 sm:p-5",
                i % 2 === 1 && "border-l",
                i >= 2 && "border-t lg:border-t-0",
                i === 2 && "lg:border-l",
              )}
            >
              <span className="flex items-center justify-between font-medium text-muted-foreground">
                {t.label}
                <ArrowRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
              </span>
              <span className="tabular text-3xl font-semibold tracking-[-0.02em]">{t.value}</span>
              <span
                className={cn(
                  "tabular text-[0.8125rem]",
                  t.warn ? "font-medium text-warning-ink" : "text-muted-foreground",
                )}
              >
                {t.note}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="attention" className="mb-8">
        <SectionHeader id="attention" title="Needs attention" meta={data.attention.length || undefined} />
        {data.attention.length === 0 ? (
          <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-4 text-muted-foreground">
            <CircleCheck className="size-5 text-success" />
            Nothing needs attention. Critical results, low stock, expiring drugs and unclaimed HMO bills show up here.
          </div>
        ) : (
          <ul className="divide-y overflow-hidden rounded-lg border bg-card">
            {data.attention.map((a) => (
              <AttentionRow key={a.id} item={a} />
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-5">
        <section aria-labelledby="payments" className="min-w-0 lg:col-span-3">
          <SectionHeader
            id="payments"
            title="Payments today"
            action={
              <Link
                href="/billing/day"
                className="text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground"
              >
                End of day
              </Link>
            }
          />
          <div className="rounded-lg border bg-card">
            <div className="p-4 sm:p-5">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="tabular text-2xl font-semibold tracking-[-0.02em]">{formatNaira(total)}</span>
                <span className="tabular text-muted-foreground">
                  from {live.length} payment{live.length === 1 ? "" : "s"} · {formatNaira(data.outstanding)} owed by
                  patients overall
                </span>
              </div>
              {byMethod.length ? (
                <>
                  <div
                    className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full"
                    role="img"
                    aria-label="Payments by method"
                  >
                    {byMethod.map((m) => (
                      <span key={m.label} className={m.color} style={{ flexGrow: m.amount }} />
                    ))}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[0.8125rem] sm:grid-cols-3">
                    {byMethod.map((m) => (
                      <div key={m.label} className="flex items-center gap-2">
                        <span className={cn("size-2 rounded-full", m.color)} />
                        <dt className="text-muted-foreground">{m.label}</dt>
                        <dd className="ml-auto tabular font-medium sm:ml-0">{formatNaira(m.amount)}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : null}
            </div>
            {live.length ? (
              <table className="w-full table-fixed border-t text-left">
                <caption className="sr-only">Latest payments</caption>
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="w-[5.5rem] py-2 pr-3 pl-4 font-medium sm:w-24 sm:pl-5">Time</th>
                    <th className="px-3 py-2 font-medium">Patient</th>
                    <th className="hidden w-28 px-3 py-2 font-medium sm:table-cell">Receipt</th>
                    <th className="w-[6.5rem] py-2 pr-4 pl-3 text-right font-medium sm:w-28 sm:pr-5">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {[...live]
                    .reverse()
                    .slice(0, 6)
                    .map((p) => (
                      <tr key={p.id} className="h-10">
                        <td className="py-2 pr-3 pl-4 tabular whitespace-nowrap text-muted-foreground sm:pl-5">
                          {formatTime(p.receivedAt)}
                        </td>
                        <td className="truncate px-3 py-2 font-medium">{p.customer}</td>
                        <td className="hidden px-3 py-2 font-mono text-[0.8125rem] text-muted-foreground sm:table-cell">
                          {p.receiptNo}
                        </td>
                        <td className="py-2 pr-4 pl-3 text-right tabular font-medium whitespace-nowrap sm:pr-5">
                          {formatNaira(p.amount)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            ) : (
              <p className="border-t px-5 py-6 text-center text-[0.8125rem] text-muted-foreground">
                No payments yet today.
              </p>
            )}
          </div>
        </section>

        <section aria-labelledby="beds" className="min-w-0 lg:col-span-2">
          <SectionHeader
            id="beds"
            title="Beds"
            meta={`${occupied} of ${beds} filled`}
            action={
              <Link href="/wards" className="text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground">
                Ward board
              </Link>
            }
          />
          <ul className="divide-y rounded-lg border bg-card">
            {data.wards.map((w) => {
              const free = w.beds - w.occupied;
              const tight = free <= 1;
              return (
                <li key={w.name} className="px-4 py-3 sm:px-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{w.name}</span>
                    <span
                      className={cn(
                        "tabular text-[0.8125rem]",
                        tight ? "font-medium text-warning-ink" : "text-muted-foreground",
                      )}
                    >
                      {free === 0 ? "Full" : `${free} free`} · {w.occupied}/{w.beds}
                    </span>
                  </div>
                  <div
                    className="mt-2 flex gap-[3px]"
                    role="meter"
                    aria-label={`${w.name} occupancy`}
                    aria-valuemin={0}
                    aria-valuemax={w.beds}
                    aria-valuenow={w.occupied}
                  >
                    {Array.from({ length: w.beds }, (_, i) => (
                      <span
                        key={i}
                        className={cn(
                          "h-1.5 flex-1 rounded-[2px]",
                          i < w.occupied ? (tight ? "bg-brand-yellow" : "bg-primary/80") : "bg-muted",
                        )}
                      />
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}

const TONE = {
  critical: { icon: CircleAlert, className: "bg-danger-soft text-destructive", label: "Critical" },
  warning: { icon: AlertTriangle, className: "bg-warning-soft text-warning-ink", label: "Warning" },
  info: { icon: Info, className: "bg-info-soft text-primary", label: "For information" },
} as const;

function AttentionRow({ item }: { item: Attention }) {
  const tone = TONE[item.tone];
  return (
    <li>
      <Link
        href={item.href}
        className="group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:-outline-offset-2 sm:items-center"
      >
        <span
          className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md sm:mt-0", tone.className)}
        >
          <tone.icon className="size-4" aria-hidden />
          <span className="sr-only">{tone.label}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{item.title}</span>
          <span className="block text-[0.8125rem] text-muted-foreground sm:truncate">{item.detail}</span>
        </span>
        <span className="hidden shrink-0 items-center gap-1 text-[0.8125rem] font-medium text-muted-foreground group-hover:text-foreground sm:flex">
          {item.module}
          <ArrowRight className="size-3.5" />
        </span>
      </Link>
    </li>
  );
}

export function TodaySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading today">
      <Skeleton className="h-8 w-72" />
      <Skeleton className="mt-2 h-4 w-96 max-w-full" />
      <Skeleton className="mt-10 h-36 w-full" />
      <Skeleton className="mt-8 h-64 w-full" />
    </div>
  );
}
