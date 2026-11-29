"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import type { PickedPatient } from "@/components/patient-picker";
import { Button } from "@/components/ui/button";
import { daysSince, formatNaira } from "@/lib/format";
import type { BoardWard } from "@/lib/wards";
import { cn } from "@/lib/utils";
import { AdmitSheet } from "./admit-sheet";

export function BoardView({
  wards,
  now,
  canAdmit,
  openAdmit,
  initialPatient,
}: {
  wards: BoardWard[];
  now: string;
  canAdmit: boolean;
  openAdmit: boolean;
  initialPatient: PickedPatient | null;
}) {
  const [admitting, setAdmitting] = React.useState<{ bedId: number | null } | null>(
    openAdmit && canAdmit ? { bedId: null } : null,
  );
  const nowDate = new Date(now);
  const beds = wards.flatMap((w) => w.beds);
  const occupied = beds.filter((b) => b.admission).length;

  return (
    <>
      <PageHeader
        title="Wards"
        description={
          <span className="tabular">
            {occupied} of {beds.length} beds filled · {beds.length - occupied} free
          </span>
        }
        actions={
          canAdmit ? (
            <Button className="h-9 gap-1.5" onClick={() => setAdmitting({ bedId: null })}>
              <Plus />
              Admit patient
            </Button>
          ) : null
        }
      />
      <div className="space-y-8">
        {wards.map((w) => {
          const used = w.beds.filter((b) => b.admission).length;
          const free = w.beds.length - used;
          return (
            <section key={w.id} aria-labelledby={`ward-${w.id}`}>
              <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
                <h2 id={`ward-${w.id}`} className="text-[0.9375rem] font-semibold">
                  {w.name}
                </h2>
                <span
                  className={cn(
                    "tabular text-[0.8125rem]",
                    free <= 1 ? "font-medium text-warning-ink" : "text-muted-foreground",
                  )}
                >
                  {free === 0 ? "Full" : `${free} free`} · {used}/{w.beds.length}
                </span>
                <span className="text-[0.8125rem] text-muted-foreground">{formatNaira(w.dailyRate)} a day</span>
              </div>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                {w.beds.map((b) =>
                  b.admission ? (
                    <li key={b.id}>
                      <Link
                        href={`/wards/${b.admission.id}`}
                        className="flex h-full min-h-24 flex-col rounded-lg border border-primary/25 bg-info-soft p-3 transition-colors hover:border-primary/50"
                      >
                        <span className="flex items-center justify-between text-xs font-medium text-primary">
                          {b.label}
                          <span className="tabular">Day {daysSince(b.admission.admittedAt, nowDate)}</span>
                        </span>
                        <span className="mt-1 line-clamp-2 font-medium text-foreground">{b.admission.patient}</span>
                        <span className="mt-auto truncate pt-1 text-xs text-muted-foreground">
                          {b.admission.reason}
                        </span>
                      </Link>
                    </li>
                  ) : (
                    <li key={b.id}>
                      <button
                        type="button"
                        disabled={!canAdmit}
                        onClick={() => setAdmitting({ bedId: b.id })}
                        className="flex h-full min-h-24 w-full flex-col rounded-lg border border-dashed p-3 text-left transition-colors enabled:hover:border-primary/40 enabled:hover:bg-accent disabled:cursor-default"
                      >
                        <span className="text-xs font-medium text-muted-foreground">{b.label}</span>
                        <span className="mt-1 text-muted-foreground">Free</span>
                        {canAdmit ? (
                          <span className="mt-auto pt-1 text-xs font-medium text-primary">Admit here</span>
                        ) : null}
                      </button>
                    </li>
                  ),
                )}
              </ul>
            </section>
          );
        })}
      </div>
      <AdmitSheet
        open={!!admitting}
        onOpenChange={(o) => !o && setAdmitting(null)}
        wards={wards}
        bedId={admitting?.bedId ?? null}
        initialPatient={initialPatient}
      />
    </>
  );
}
