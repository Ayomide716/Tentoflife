import { Suspense } from "react";
import Link from "next/link";
import { TableSkeleton } from "@/components/table-skeleton";
import { formatDateTime } from "@/lib/format";
import { listDispensations } from "@/lib/pharmacy";

export const metadata = { title: "Dispensed" };

async function History() {
  const rows = await listDispensations({ limit: 150 });
  if (!rows.length)
    return (
      <div className="rounded-lg border bg-card px-6 py-14 text-center">
        <p className="font-medium">Nothing dispensed yet</p>
        <p className="mt-1 text-muted-foreground">Every dispensing is listed here with its directions and bill.</p>
      </div>
    );
  return (
    <ul className="divide-y overflow-hidden rounded-lg border bg-card">
      {rows.map((d) => (
        <li key={d.id} className="px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="font-mono text-[0.8125rem] font-medium">{d.number}</span>
            {d.mrn ? (
              <Link href={`/patients/${d.mrn}`} className="font-medium hover:underline">
                {d.customer}
              </Link>
            ) : (
              <span className="font-medium">{d.customer} (walk-in)</span>
            )}
            <span className="text-xs text-muted-foreground">
              {formatDateTime(d.dispensedAt)}
              {d.pharmacist ? ` · ${d.pharmacist}` : ""}
              {d.prescriber ? ` · Prescribed by ${d.prescriber}` : ""}
            </span>
            <Link
              href={`/billing/${d.invoiceId}`}
              className="ml-auto text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground"
            >
              Bill
            </Link>
          </div>
          <ul className="mt-1.5 space-y-0.5 text-[0.8125rem]">
            {d.lines.map((l) => (
              <li key={l.drug}>
                <span className="tabular">
                  {l.quantity} {l.unit}
                </span>{" "}
                {l.drug}
                {l.instructions ? <span className="text-muted-foreground"> · {l.instructions}</span> : null}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

export default function DispensedPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <History />
    </Suspense>
  );
}
