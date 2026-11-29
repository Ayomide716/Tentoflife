"use client";

import * as React from "react";
import { PackagePlus, Pill, Plus, Search } from "lucide-react";
import type { PickedPatient } from "@/components/patient-picker";
import { StatusChip, type Tone } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, formatNaira } from "@/lib/format";
import type { DrugStock } from "@/lib/pharmacy";
import { cn } from "@/lib/utils";
import { DispenseSheet } from "./dispense-sheet";
import { daysBetween, drugLabel } from "./drug-label";
import { DrugFormDialog, DrugSheet, ReceiveDialog } from "./drug-dialogs";

export function stockState(d: DrugStock, today: string): { label: string; tone: Tone; key: string } {
  if (!d.active) return { label: "Not stocked", tone: "neutral", key: "inactive" };
  if (d.on_hand === 0) return { label: "Out of stock", tone: "danger", key: "out" };
  if (d.next_expiry && daysBetween(today, d.next_expiry) <= 90)
    return { label: `Expires in ${daysBetween(today, d.next_expiry)} days`, tone: "warning", key: "expiring" };
  if (d.on_hand <= d.reorder_level) return { label: "Low", tone: "warning", key: "low" };
  return { label: "In stock", tone: "success", key: "ok" };
}

const FILTERS = [
  { id: "all", label: "All" },
  { id: "low", label: "Low or out" },
  { id: "expiring", label: "Expiring soon" },
];

export function StockView({
  stock,
  today,
  canManage,
  openDispense,
  initialPatient,
  initialFilter,
}: {
  stock: DrugStock[];
  today: string;
  canManage: boolean;
  openDispense: boolean;
  initialPatient: PickedPatient | null;
  initialFilter: string;
}) {
  const [q, setQ] = React.useState("");
  const [filter, setFilter] = React.useState(initialFilter);
  const [dispensing, setDispensing] = React.useState(openDispense && canManage);
  const [receiving, setReceiving] = React.useState<DrugStock | "pick" | null>(null);
  const [editing, setEditing] = React.useState<DrugStock | "new" | null>(null);
  const [viewing, setViewing] = React.useState<DrugStock | null>(null);

  const query = q.trim().toLowerCase();
  const rows = stock.filter((d) => {
    const s = stockState(d, today).key;
    if (filter === "low" && !(s === "low" || s === "out")) return false;
    if (filter === "expiring" && !(d.expired_on_hand > 0 || s === "expiring")) return false;
    return !query || drugLabel(d).toLowerCase().includes(query);
  });
  const lowCount = stock.filter((d) => ["low", "out"].includes(stockState(d, today).key)).length;
  const expiringCount = stock.filter((d) => d.expired_on_hand > 0 || stockState(d, today).key === "expiring").length;

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a drug"
            aria-label="Find a drug"
            className="h-9 pl-9"
          />
        </div>
        <div role="radiogroup" aria-label="Show" className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-3 text-[0.8125rem] font-medium transition-colors",
                filter === f.id
                  ? "border-primary/30 bg-accent text-accent-foreground"
                  : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {f.label}
              {f.id === "low" && lowCount ? <span className="tabular text-xs text-warning-ink">{lowCount}</span> : null}
              {f.id === "expiring" && expiringCount ? (
                <span className="tabular text-xs text-warning-ink">{expiringCount}</span>
              ) : null}
            </button>
          ))}
        </div>
        {canManage ? (
          <div className="flex gap-2 lg:ml-auto">
            <Button variant="outline" className="h-9 gap-1.5" onClick={() => setEditing("new")}>
              <Plus />
              <span className="hidden sm:inline">Add drug</span>
            </Button>
            <Button variant="outline" className="h-9 gap-1.5" onClick={() => setReceiving("pick")}>
              <PackagePlus />
              Receive stock
            </Button>
            <Button className="h-9 gap-1.5" onClick={() => setDispensing(true)}>
              <Pill />
              Dispense
            </Button>
          </div>
        ) : null}
      </div>

      <div className="overflow-clip rounded-lg border bg-card">
        {rows.length === 0 ? (
          <p className="px-6 py-14 text-center text-muted-foreground">
            {query
              ? `No drug matches “${q}”.`
              : filter === "all"
                ? "No drugs in the catalogue yet."
                : "Nothing needs attention here."}
          </p>
        ) : (
          <table className="w-full table-fixed text-left">
            <caption className="sr-only">Drug stock</caption>
            <thead className="sticky top-14 z-10 bg-card text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="py-2.5 pr-3 pl-4 font-medium sm:pl-5">Drug</th>
                <th className="w-[7.5rem] px-3 py-2.5 text-right font-medium">On hand</th>
                <th className="hidden w-[8.5rem] px-3 py-2.5 font-medium md:table-cell">Next expiry</th>
                <th className="hidden w-[7rem] px-3 py-2.5 text-right font-medium sm:table-cell">Price</th>
                <th className="w-[9.5rem] py-2.5 pr-4 pl-3 font-medium sm:pr-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((d) => {
                const s = stockState(d, today);
                return (
                  <tr
                    key={d.id}
                    className="cursor-pointer transition-colors hover:bg-muted/50"
                    onClick={() => setViewing(d)}
                  >
                    <td className="py-2.5 pr-3 pl-4 sm:pl-5">
                      <button
                        type="button"
                        className="block w-full min-w-0 text-left"
                        onClick={(e) => (e.stopPropagation(), setViewing(d))}
                      >
                        <span className="block truncate font-medium">{drugLabel(d)}</span>
                        <span className="block text-xs text-muted-foreground capitalize">
                          {d.form} · reorder at {d.reorder_level}
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular">
                      <span className={cn("font-medium", d.on_hand === 0 && "text-destructive")}>
                        {d.on_hand.toLocaleString("en-NG")}
                      </span>{" "}
                      <span className="text-xs text-muted-foreground">{d.unit}</span>
                      {d.expired_on_hand > 0 ? (
                        <span className="block text-xs text-destructive">+{d.expired_on_hand} expired</span>
                      ) : null}
                    </td>
                    <td className="hidden px-3 py-2.5 tabular text-muted-foreground md:table-cell">
                      {d.next_expiry ? formatDate(d.next_expiry) : "—"}
                    </td>
                    <td className="hidden px-3 py-2.5 text-right tabular sm:table-cell">
                      {formatNaira(d.selling_price)}
                    </td>
                    <td className="py-2.5 pr-4 pl-3 sm:pr-5">
                      <StatusChip tone={s.tone}>{s.label}</StatusChip>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <DispenseSheet open={dispensing} onOpenChange={setDispensing} stock={stock} initialPatient={initialPatient} />
      <ReceiveDialog
        drug={receiving === "pick" ? null : receiving}
        open={!!receiving}
        stock={stock}
        today={today}
        onOpenChange={(o) => !o && setReceiving(null)}
      />
      <DrugFormDialog
        drug={editing === "new" ? null : editing}
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
      />
      <DrugSheet
        drug={viewing}
        today={today}
        canManage={canManage}
        onOpenChange={(o) => !o && setViewing(null)}
        onReceive={(d) => setReceiving(d)}
        onEdit={(d) => setEditing(d)}
      />
    </>
  );
}
