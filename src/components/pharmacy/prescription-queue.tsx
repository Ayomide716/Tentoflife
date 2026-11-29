"use client";

import * as React from "react";
import Link from "next/link";
import { Pill, X } from "lucide-react";
import { ReasonDialog } from "@/components/billing/invoice-view";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { cancelPrescription } from "@/lib/actions/consultations";
import type { PendingPrescription } from "@/lib/consultations";
import { formatDateTime } from "@/lib/format";
import type { DrugStock } from "@/lib/pharmacy";
import { DispenseSheet } from "./dispense-sheet";
import { drugLabel } from "./drug-label";

export function PrescriptionQueue({
  prescriptions,
  stock,
  canDispense,
}: {
  prescriptions: PendingPrescription[];
  stock: DrugStock[];
  canDispense: boolean;
}) {
  const [active, setActive] = React.useState<PendingPrescription | null>(null);
  const [cancelling, setCancelling] = React.useState<string | null>(null);
  const byId = new Map(stock.map((d) => [d.id, d]));

  if (prescriptions.length === 0)
    return (
      <div className="rounded-lg border bg-card px-6 py-14 text-center">
        <p className="font-medium">No prescriptions waiting</p>
        <p className="mt-1 text-muted-foreground">
          When a doctor prescribes in a consultation, it appears here to dispense.
        </p>
      </div>
    );

  return (
    <>
      <ul className="space-y-3">
        {prescriptions.map((r) => {
          return (
            <li key={r.id} className="rounded-lg border bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <Link href={`/patients/${r.patient.mrn}`} className="font-medium hover:underline">
                      {r.patient.name}
                    </Link>
                    <span className="font-mono text-xs text-muted-foreground">{r.patient.mrn}</span>
                    {r.patient.hmo ? <StatusChip tone="info">{r.patient.hmo}</StatusChip> : null}
                    {r.patient.allergies.length ? (
                      <StatusChip tone="danger">Allergy: {r.patient.allergies.join(", ")}</StatusChip>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                    {r.doctor ?? "Doctor"}
                    {r.diagnosis ? ` · ${r.diagnosis}` : ""} · {formatDateTime(r.createdAt)}
                  </p>
                </div>
                {canDispense ? (
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1 text-muted-foreground"
                      onClick={() => setCancelling(r.id)}
                    >
                      <X className="size-3.5" />
                      Cancel
                    </Button>
                    <Button size="sm" className="gap-1.5" onClick={() => setActive(r)}>
                      <Pill />
                      Dispense
                    </Button>
                  </div>
                ) : null}
              </div>
              <ul className="mt-3 space-y-1.5 text-[0.8125rem]">
                {r.items.map((i) => {
                  const d = byId.get(i.drugId);
                  const low = (d?.on_hand ?? 0) < i.quantity;
                  return (
                    <li key={i.drugId} className="flex flex-wrap gap-x-2">
                      <span className="font-medium">{d ? drugLabel(d) : "Unknown drug"}</span>
                      <span className="tabular">
                        × {i.quantity} {d?.unit}
                      </span>
                      {i.instructions ? <span className="text-muted-foreground">· {i.instructions}</span> : null}
                      {low ? <span className="text-warning-ink">· only {d?.on_hand ?? 0} in stock</span> : null}
                    </li>
                  );
                })}
              </ul>
              {r.notes ? <p className="mt-2 text-[0.8125rem] text-muted-foreground">Note: {r.notes}</p> : null}
            </li>
          );
        })}
      </ul>
      <DispenseSheet
        open={!!active}
        onOpenChange={(o) => !o && setActive(null)}
        stock={stock}
        initialPatient={null}
        prescription={active}
      />
      <ReasonDialog
        open={!!cancelling}
        onOpenChange={(o) => !o && setCancelling(null)}
        title="Cancel this prescription?"
        description="Tell the doctor why, e.g. drug unavailable. It's recorded in the audit log."
        confirm="Cancel prescription"
        action={(reason) => cancelPrescription(cancelling!, reason)}
        success="Prescription cancelled"
      />
    </>
  );
}
