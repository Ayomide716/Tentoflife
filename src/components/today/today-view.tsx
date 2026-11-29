import Link from "next/link";
import { AlertTriangle, ArrowRight, CircleAlert, Info } from "lucide-react";
import { PageHeader, SectionHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  HMO_BILLED_TODAY,
  getAttention,
  getPayments,
  getQueues,
  getWards,
  type Attention,
  type Payment,
} from "@/lib/demo-data";
import { formatLongDate, formatNaira, formatTime, greeting } from "@/lib/format";
import { cn } from "@/lib/utils";

const METHOD_STYLE: Record<Payment["method"], string> = {
  Cash: "bg-chart-1",
  Transfer: "bg-chart-2",
  POS: "bg-chart-3",
  Paystack: "bg-chart-4",
};

export function TodayView({ now, firstName }: { now: Date; firstName: string }) {
  const queues = getQueues();
  const waiting = queues.reduce((n, q) => n + q.waiting, 0);
  const attention = getAttention();

  return (
    <>
      <PageHeader
        title={`${greeting(now)}, ${firstName}`}
        description={
          <>
            {formatLongDate(now)} · <span className="tabular">{waiting}</span> patients waiting across {queues.length}{" "}
            desks
          </>
        }
        actions={
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                tabIndex={0}
                className="rounded-full border border-dashed border-brand-yellow bg-brand-yellow-soft px-2.5 py-0.5 text-xs font-medium text-brand-yellow-ink"
              >
                Example figures
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-64">
              Queues, payments, beds and alerts here are examples until Billing, Pharmacy, Laboratory and Wards are
              built.
            </TooltipContent>
          </Tooltip>
        }
      />

      <section aria-labelledby="queues" className="mb-8">
        <SectionHeader id="queues" title="Waiting now" />
        <div className="grid grid-cols-2 overflow-hidden rounded-lg border bg-card lg:grid-cols-4">
          {queues.map((q, i) => {
            const slow = q.longestWaitMin >= 15;
            return (
              <Link
                key={q.name}
                href={q.href}
                className={cn(
                  "group flex flex-col gap-1 p-4 transition-colors hover:bg-muted/60 focus-visible:-outline-offset-2 sm:p-5",
                  i % 2 === 1 && "border-l",
                  i >= 2 && "border-t lg:border-t-0",
                  i === 2 && "lg:border-l",
                )}
              >
                <span className="flex items-center justify-between font-medium text-muted-foreground">
                  {q.name}
                  <ArrowRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                </span>
                <span className="tabular text-3xl font-semibold tracking-[-0.02em]">{q.waiting}</span>
                <span
                  className={cn(
                    "tabular text-[0.8125rem]",
                    slow ? "font-medium text-warning-ink" : "text-muted-foreground",
                  )}
                >
                  Longest wait {q.longestWaitMin} min
                </span>
                <span className="text-[0.8125rem] text-muted-foreground">{q.note}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="attention" className="mb-8">
        <SectionHeader id="attention" title="Needs attention" meta={attention.length} />
        <ul className="divide-y overflow-hidden rounded-lg border bg-card">
          {attention.map((a) => (
            <AttentionRow key={a.id} item={a} />
          ))}
        </ul>
      </section>

      <div className="grid gap-8 lg:grid-cols-5">
        <Payments now={now} />
        <Wards />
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

function Payments({ now }: { now: Date }) {
  const payments = getPayments(now);
  const total = payments.reduce((n, p) => n + p.amount, 0);
  const byMethod = (["Cash", "Transfer", "POS", "Paystack"] as const).map((m) => ({
    method: m,
    amount: payments.filter((p) => p.method === m).reduce((n, p) => n + p.amount, 0),
  }));

  return (
    <section aria-labelledby="payments" className="min-w-0 lg:col-span-3">
      <SectionHeader
        id="payments"
        title="Payments today"
        action={
          <Link href="/billing" className="text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground">
            All receipts
          </Link>
        }
      />
      <div className="rounded-lg border bg-card">
        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="tabular text-2xl font-semibold tracking-[-0.02em]">{formatNaira(total)}</span>
            <span className="tabular text-muted-foreground">
              received · {formatNaira(HMO_BILLED_TODAY)} billed to HMOs
            </span>
          </div>
          <div
            className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full"
            role="img"
            aria-label="Payments by method"
          >
            {byMethod.map((m) => (
              <span key={m.method} className={METHOD_STYLE[m.method]} style={{ flexGrow: m.amount }} />
            ))}
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[0.8125rem] sm:grid-cols-4">
            {byMethod.map((m) => (
              <div key={m.method} className="flex items-center gap-2">
                <span className={cn("size-2 rounded-full", METHOD_STYLE[m.method])} />
                <dt className="text-muted-foreground">{m.method}</dt>
                <dd className="ml-auto tabular font-medium sm:ml-0">{formatNaira(m.amount)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <table className="w-full table-fixed border-t text-left">
          <caption className="sr-only">Latest receipts</caption>
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="w-[5.5rem] py-2 pr-3 pl-4 font-medium sm:w-24 sm:pl-5">
                Time
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Patient
              </th>
              <th scope="col" className="hidden w-[38%] px-3 py-2 font-medium md:table-cell">
                For
              </th>
              <th scope="col" className="hidden w-24 px-3 py-2 font-medium sm:table-cell">
                Method
              </th>
              <th scope="col" className="w-[6.5rem] py-2 pr-4 pl-3 text-right font-medium sm:w-28 sm:pr-5">
                Amount
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {payments.slice(0, 6).map((p) => (
              <tr key={p.id} className="h-10">
                <td className="py-2 pr-3 pl-4 tabular whitespace-nowrap text-muted-foreground sm:pl-5">
                  {formatTime(p.at)}
                </td>
                <td className="px-3 py-2">
                  <span className="block truncate font-medium">{p.patientName}</span>
                </td>
                <td className="hidden truncate px-3 py-2 text-muted-foreground md:table-cell">{p.for}</td>
                <td className="hidden px-3 py-2 text-muted-foreground sm:table-cell">{p.method}</td>
                <td className="py-2 pr-4 pl-3 text-right tabular font-medium whitespace-nowrap sm:pr-5">
                  {formatNaira(p.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Wards() {
  const wards = getWards();
  const occupied = wards.reduce((n, w) => n + w.occupied, 0);
  const beds = wards.reduce((n, w) => n + w.beds, 0);
  return (
    <section aria-labelledby="wards" className="min-w-0 lg:col-span-2">
      <SectionHeader
        id="wards"
        title="Beds"
        meta={`${occupied} of ${beds} filled`}
        action={
          <Link href="/wards" className="text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground">
            Ward board
          </Link>
        }
      />
      <ul className="divide-y rounded-lg border bg-card">
        {wards.map((w) => {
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
