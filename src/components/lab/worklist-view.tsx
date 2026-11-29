"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CircleAlert, Plus } from "lucide-react";
import type { PickedPatient } from "@/components/patient-picker";
import { LAB_STATUS, StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import type { LabOrderRow, LabTest } from "@/lib/lab";
import { cn } from "@/lib/utils";
import { OrderSheet } from "./order-sheet";

const TABS = [
  { id: "ordered", label: "To collect" },
  { id: "collected", label: "In progress" },
  { id: "resulted", label: "Awaiting release" },
  { id: "released", label: "Released" },
  { id: "all", label: "All" },
];

export function WorklistView({
  orders,
  status,
  tests,
  criticalAwaiting,
  canOrder,
  openNew,
  initialPatient,
}: {
  orders: LabOrderRow[];
  status: string;
  tests: LabTest[];
  criticalAwaiting: number;
  canOrder: boolean;
  openNew: boolean;
  initialPatient: PickedPatient | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [ordering, setOrdering] = React.useState(openNew && canOrder);

  return (
    <>
      {criticalAwaiting > 0 ? (
        <Link
          href="/laboratory?status=resulted"
          className="mb-4 flex items-center gap-3 rounded-lg border border-destructive/25 bg-danger-soft px-4 py-3 text-destructive"
        >
          <CircleAlert className="size-5 shrink-0" />
          <span className="font-medium">
            {criticalAwaiting} order{criticalAwaiting === 1 ? " has" : "s have"} a critical result waiting to be
            released. Tell the requesting doctor now.
          </span>
        </Link>
      ) : null}
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div role="radiogroup" aria-label="Show" className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={status === t.id}
              onClick={() => router.replace(`${pathname}?status=${t.id}`, { scroll: false })}
              className={cn(
                "h-8 shrink-0 rounded-md border px-3 text-[0.8125rem] font-medium transition-colors",
                status === t.id
                  ? "border-primary/30 bg-accent text-accent-foreground"
                  : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {canOrder ? (
          <Button className="h-9 gap-1.5 md:ml-auto" onClick={() => setOrdering(true)}>
            <Plus />
            Order tests
          </Button>
        ) : null}
      </div>

      <div className="overflow-clip rounded-lg border bg-card">
        {orders.length === 0 ? (
          <p className="px-6 py-14 text-center text-muted-foreground">
            {status === "ordered" ? "No samples waiting to be collected." : "Nothing here right now."}
          </p>
        ) : (
          <ul className="divide-y">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/laboratory/${o.id}`}
                  className="flex items-start gap-4 px-4 py-3 transition-colors hover:bg-muted/50 sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-mono text-[0.8125rem] font-medium">{o.number}</span>
                      <span className="font-medium">{o.patient}</span>
                      <span className="font-mono text-xs text-muted-foreground">{o.mrn}</span>
                      {o.critical ? <StatusChip tone="danger">{o.critical} critical</StatusChip> : null}
                      {o.abnormal ? <StatusChip tone="warning">{o.abnormal} abnormal</StatusChip> : null}
                    </div>
                    <div className="mt-0.5 truncate text-[0.8125rem] text-muted-foreground">
                      {o.tests.join(", ")}
                      {o.requestedBy ? ` · ${o.requestedBy}` : ""} · {formatDateTime(o.createdAt)}
                    </div>
                  </div>
                  <StatusChip tone={LAB_STATUS[o.status].tone} className="shrink-0">
                    {LAB_STATUS[o.status].label}
                  </StatusChip>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <OrderSheet open={ordering} onOpenChange={setOrdering} tests={tests} initialPatient={initialPatient} />
    </>
  );
}
