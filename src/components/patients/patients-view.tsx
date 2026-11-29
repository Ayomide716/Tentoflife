"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Search, X } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Patient } from "@/lib/demo-data";
import { formatNaira } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PatientSheet } from "./patient-sheet";
import { RegisterSheet } from "./register-sheet";

export type PatientRow = Patient & { name: string; age: number; dobLabel: string; lastVisitLabel: string };

const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "admitted", label: "Admitted", test: (p: PatientRow) => !!p.admitted },
  { id: "hmo", label: "HMO", test: (p: PatientRow) => p.coverage.kind === "hmo" },
  { id: "self", label: "Self-pay", test: (p: PatientRow) => p.coverage.kind === "self" },
  { id: "owing", label: "Owing", test: (p: PatientRow) => p.balance > 0 },
] as const;

type SortKey = "name" | "lastVisit" | "balance";

export function PatientsView({ patients }: { patients: PatientRow[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]["id"]>("all");
  const [sort, setSort] = React.useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "lastVisit", dir: "desc" });
  const deferredQuery = React.useDeferredValue(query);

  const openMrn = params.get("open");
  const registering = params.get("register") === "1";
  const openPatient = openMrn ? (patients.find((p) => p.mrn === openMrn) ?? null) : null;

  const setParam = React.useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(params.toString());
      if (value === null) next.delete(key);
      else next.set(key, value);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  const counts = React.useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.id, patients.filter(f.test).length])),
    [patients],
  );

  const rows = React.useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    const test = FILTERS.find((f) => f.id === filter)!.test;
    const out = patients.filter(
      (p) =>
        test(p) &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.mrn.toLowerCase().includes(q) ||
          (digits.length >= 3 && p.phone.replace(/\D/g, "").includes(digits))),
    );
    const dir = sort.dir === "asc" ? 1 : -1;
    out.sort((a, b) => {
      if (sort.key === "name") return dir * a.name.localeCompare(b.name);
      if (sort.key === "balance") return dir * (a.balance - b.balance);
      return dir * a.lastVisit.localeCompare(b.lastVisit);
    });
    return out;
  }, [patients, deferredQuery, filter, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" },
    );

  return (
    <>
      <PageHeader
        title="Patients"
        description={<span className="tabular">{patients.length} registered</span>}
        actions={
          <Button onClick={() => setParam("register", "1")} className="h-9 gap-1.5">
            <Plus />
            Register patient
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, MRN or phone"
            aria-label="Filter patients"
            className="h-9 pr-9 pl-9"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Clear filter"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
        <div role="radiogroup" aria-label="Show" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-3 text-[0.8125rem] font-medium transition-colors",
                  active
                    ? "border-primary/30 bg-accent text-accent-foreground"
                    : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {f.label}
                <span className={cn("tabular text-xs", active ? "text-primary" : "text-muted-foreground/80")}>
                  {counts[f.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-clip rounded-lg border bg-card">
        {rows.length === 0 ? (
          <EmptyState
            query={query}
            onClear={() => {
              setQuery("");
              setFilter("all");
            }}
            onRegister={() => setParam("register", "1")}
          />
        ) : (
          <table className="w-full table-fixed text-left">
            <caption className="sr-only">Patients, {rows.length} shown</caption>
            <thead className="sticky top-14 z-10 bg-card text-xs text-muted-foreground">
              <tr className="border-b">
                <SortHeader
                  label="Patient"
                  active={sort.key === "name"}
                  dir={sort.dir}
                  onClick={() => toggleSort("name")}
                  className="pl-4 sm:pl-5"
                />
                <th scope="col" className="hidden w-[8.5rem] px-3 py-2.5 font-medium md:table-cell">
                  MRN
                </th>
                <th scope="col" className="hidden w-[9.5rem] px-3 py-2.5 font-medium lg:table-cell">
                  Phone
                </th>
                <th scope="col" className="hidden w-[10rem] px-3 py-2.5 font-medium xl:table-cell">
                  Coverage
                </th>
                <SortHeader
                  label="Last visit"
                  active={sort.key === "lastVisit"}
                  dir={sort.dir}
                  onClick={() => toggleSort("lastVisit")}
                  className="hidden w-[8rem] sm:table-cell"
                />
                <SortHeader
                  label="Balance"
                  active={sort.key === "balance"}
                  dir={sort.dir}
                  onClick={() => toggleSort("balance")}
                  className="w-[7.5rem] pr-4 sm:pr-5"
                  align="right"
                />
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((p) => (
                <tr
                  key={p.mrn}
                  onClick={() => setParam("open", p.mrn)}
                  className={cn(
                    "cursor-pointer transition-colors hover:bg-muted/50",
                    openMrn === p.mrn && "bg-accent/70 hover:bg-accent/70",
                  )}
                >
                  <td className="py-2 pr-3 pl-4 sm:pl-5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setParam("open", p.mrn);
                      }}
                      className="flex w-full min-w-0 flex-col items-start rounded text-left focus-visible:outline-offset-4"
                    >
                      <span className="flex w-full min-w-0 items-center gap-2">
                        <span className="truncate font-medium">{p.name}</span>
                        {p.admitted ? (
                          <span className="shrink-0 rounded bg-info-soft px-1.5 py-px text-[0.6875rem] font-medium text-primary">
                            {p.admitted.bed}
                          </span>
                        ) : null}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {p.sex === "F" ? "Female" : "Male"} · {p.age} yrs
                        <span className="md:hidden">
                          {" "}
                          · <span className="font-mono">{p.mrn}</span>
                        </span>
                      </span>
                    </button>
                  </td>
                  <td className="hidden px-3 py-2 font-mono text-[0.8125rem] text-muted-foreground md:table-cell">
                    {p.mrn}
                  </td>
                  <td className="hidden px-3 py-2 tabular whitespace-nowrap text-muted-foreground lg:table-cell">
                    {p.phone}
                  </td>
                  <td className="hidden truncate px-3 py-2 text-muted-foreground xl:table-cell">
                    {p.coverage.kind === "hmo" ? p.coverage.name : "Self-pay"}
                  </td>
                  <td className="hidden px-3 py-2 tabular whitespace-nowrap text-muted-foreground sm:table-cell">
                    {p.lastVisitLabel}
                  </td>
                  <td
                    className={cn(
                      "py-2 pr-4 pl-3 text-right tabular whitespace-nowrap sm:pr-5",
                      p.balance > 0 ? "font-medium text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {p.balance > 0 ? formatNaira(p.balance) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="mt-3 tabular text-xs text-muted-foreground">
        Showing {rows.length} of {patients.length}
      </p>

      <PatientSheet patient={openPatient} onOpenChange={(o) => !o && setParam("open", null)} />
      <RegisterSheet
        open={registering}
        onOpenChange={(o) => setParam("register", o ? "1" : null)}
        nextMrn={`TOL-${String(Number(patients[0].mrn.slice(4)) + 1).padStart(6, "0")}`}
      />
    </>
  );
}

function SortHeader({
  label,
  active,
  dir,
  onClick,
  className,
  align = "left",
}: {
  label: string;
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
  className?: string;
  align?: "left" | "right";
}) {
  const Icon = dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
      className={cn("px-3 py-1.5 font-medium", className)}
    >
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "-mx-1.5 inline-flex h-7 items-center gap-1 rounded px-1.5 hover:bg-muted hover:text-foreground",
          active && "text-foreground",
          align === "right" && "float-right",
        )}
      >
        {label}
        <Icon className={cn("size-3", active ? "opacity-100" : "opacity-0")} />
      </button>
    </th>
  );
}

function EmptyState({ query, onClear, onRegister }: { query: string; onClear: () => void; onRegister: () => void }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <p className="font-medium">{query ? `No patient matches “${query}”` : "No patients in this view"}</p>
      <p className="mt-1 max-w-sm text-muted-foreground">
        Check the spelling, or search by phone number or MRN. If this is their first visit, register them.
      </p>
      <div className="mt-5 flex gap-2">
        <Button variant="outline" size="sm" onClick={onClear}>
          Clear filters
        </Button>
        <Button size="sm" onClick={onRegister}>
          <Plus />
          Register patient
        </Button>
      </div>
    </div>
  );
}
