"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus, Search } from "lucide-react";
import type { PickedPatient } from "@/components/patient-picker";
import { INVOICE_STATUS, StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Invoice, Service } from "@/lib/billing";
import { formatDate, formatNaira } from "@/lib/format";
import { cn } from "@/lib/utils";
import { NewBillSheet } from "./new-bill-sheet";

const SHOW = [
  { id: "owing", label: "Owing" },
  { id: "paid", label: "Paid" },
  { id: "hmo", label: "HMO" },
  { id: "void", label: "Void" },
  { id: "all", label: "All" },
];

const SOURCE: Record<string, string> = { billing: "", pharmacy: "Pharmacy", laboratory: "Lab", ward: "Ward" };

export function BillsView({
  invoices,
  services,
  show,
  canCreate,
  openNew,
  initialPatient,
}: {
  invoices: Invoice[];
  services: Service[];
  show: string;
  canCreate: boolean;
  openNew: boolean;
  initialPatient: PickedPatient | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = React.useState("");
  const [creating, setCreating] = React.useState(openNew && canCreate);

  const setShow = (id: string) => {
    const next = new URLSearchParams(params.toString());
    next.set("show", id);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const query = q.trim().toLowerCase();
  const rows = query
    ? invoices.filter(
        (i) =>
          i.number.toLowerCase().includes(query) ||
          i.customer.toLowerCase().includes(query) ||
          (i.patient_mrn ?? "").toLowerCase().includes(query),
      )
    : invoices;
  const owing = rows.reduce((t, i) => t + (i.status === "void" ? 0 : i.balance), 0);

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative w-full md:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Bill number, patient or MRN"
            aria-label="Filter bills"
            className="h-9 pl-9"
          />
        </div>
        <div role="radiogroup" aria-label="Show" className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {SHOW.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={show === s.id}
              onClick={() => setShow(s.id)}
              className={cn(
                "h-8 shrink-0 rounded-md border px-3 text-[0.8125rem] font-medium transition-colors",
                show === s.id
                  ? "border-primary/30 bg-accent text-accent-foreground"
                  : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        {canCreate ? (
          <Button onClick={() => setCreating(true)} className="h-9 gap-1.5 md:ml-auto">
            <Plus />
            New bill
          </Button>
        ) : null}
      </div>

      <div className="overflow-clip rounded-lg border bg-card">
        {rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-medium">{query ? `No bill matches “${q}”` : "No bills here"}</p>
            <p className="mx-auto mt-1 max-w-sm text-muted-foreground">
              {show === "owing"
                ? "Nobody owes anything right now. Bills from the pharmacy, lab and wards appear here automatically."
                : "Try another filter, or search by bill number, patient name or MRN."}
            </p>
          </div>
        ) : (
          <table className="w-full table-fixed text-left">
            <caption className="sr-only">Bills</caption>
            <thead className="sticky top-14 z-10 bg-card text-xs text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="w-[8.5rem] py-2.5 pr-3 pl-4 font-medium sm:pl-5">
                  Bill
                </th>
                <th scope="col" className="px-3 py-2.5 font-medium">
                  Patient
                </th>
                <th scope="col" className="hidden w-[7.5rem] px-3 py-2.5 font-medium lg:table-cell">
                  Date
                </th>
                <th scope="col" className="hidden w-[9rem] px-3 py-2.5 font-medium xl:table-cell">
                  Payer
                </th>
                <th scope="col" className="hidden w-[7.5rem] px-3 py-2.5 text-right font-medium md:table-cell">
                  Total
                </th>
                <th scope="col" className="w-[7.5rem] px-3 py-2.5 text-right font-medium">
                  Balance
                </th>
                <th scope="col" className="hidden w-[7.5rem] py-2.5 pr-4 pl-3 font-medium sm:table-cell sm:pr-5">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((i) => (
                <tr
                  key={i.id}
                  className="cursor-pointer transition-colors hover:bg-muted/50"
                  onClick={() => router.push(`/billing/${i.id}`)}
                >
                  <td className="py-2.5 pr-3 pl-4 sm:pl-5">
                    <Link
                      href={`/billing/${i.id}`}
                      className="font-mono text-[0.8125rem] font-medium hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {i.number}
                    </Link>
                    {SOURCE[i.source] ? <div className="text-xs text-muted-foreground">{SOURCE[i.source]}</div> : null}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="truncate font-medium">{i.customer}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {i.patient_mrn ? <span className="font-mono">{i.patient_mrn}</span> : "Walk-in"}
                    </div>
                  </td>
                  <td className="hidden px-3 py-2.5 tabular text-muted-foreground lg:table-cell">
                    {formatDate(i.created_at)}
                  </td>
                  <td className="hidden truncate px-3 py-2.5 text-muted-foreground xl:table-cell">
                    {i.payer === "hmo" ? i.hmo_name : "Patient"}
                  </td>
                  <td className="hidden px-3 py-2.5 text-right tabular md:table-cell">{formatNaira(i.total)}</td>
                  <td
                    className={cn(
                      "px-3 py-2.5 text-right tabular",
                      i.balance > 0 && i.status !== "void" ? "font-medium text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {i.status === "void" ? "—" : formatNaira(i.balance)}
                  </td>
                  <td className="hidden py-2.5 pr-4 pl-3 sm:table-cell sm:pr-5">
                    <StatusChip tone={INVOICE_STATUS[i.status].tone}>{INVOICE_STATUS[i.status].label}</StatusChip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="mt-3 tabular text-xs text-muted-foreground">
        {rows.length} bills
        {show !== "paid" && show !== "void" ? ` · ${formatNaira(owing)} outstanding` : ""}
      </p>

      <NewBillSheet open={creating} onOpenChange={setCreating} services={services} initialPatient={initialPatient} />
    </>
  );
}
