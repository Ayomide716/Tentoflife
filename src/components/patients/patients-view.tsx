"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowDown, ArrowUp, Plus, Search, Upload, X } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { PatientRow } from "@/lib/patients";
import { cn } from "@/lib/utils";
import { PatientSheet } from "./patient-sheet";
import { RegisterSheet } from "./register-sheet";

const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "hmo", label: "HMO", test: (p: PatientRow) => p.coverage.kind === "hmo" },
  { id: "self", label: "Self-pay", test: (p: PatientRow) => p.coverage.kind === "self" },
  { id: "allergy", label: "Allergies", test: (p: PatientRow) => p.allergies.length > 0 },
] as const;

type SortKey = "name" | "registered";

export function PatientsView({
  patients,
  hmos,
  canImport,
}: {
  patients: PatientRow[];
  hmos: { id: number; name: string }[];
  canImport: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]["id"]>("all");
  const [sort, setSort] = React.useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "registered", dir: "desc" });
  const deferredQuery = React.useDeferredValue(query);

  const openMrn = params.get("open");
  const registering = params.get("register") === "1";
  const openPatient = openMrn ? (patients.find((p) => p.mrn === openMrn) ?? null) : null;

  const setParams = React.useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(changes)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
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
          (digits.length >= 3 && (p.phoneDigits ?? "").includes(digits))),
    );
    const dir = sort.dir === "asc" ? 1 : -1;
    out.sort((a, b) =>
      sort.key === "name" ? dir * a.name.localeCompare(b.name) : dir * a.registeredAt.localeCompare(b.registeredAt),
    );
    return out;
  }, [patients, deferredQuery, filter, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" },
    );

  const register = () => setParams({ register: "1" });

  return (
    <>
      <PageHeader
        title="Patients"
        description={<span className="tabular">{patients.length} registered</span>}
        actions={
          <>
            {canImport ? (
              <Button asChild variant="outline" className="h-9 gap-1.5">
                <Link href="/patients/import">
                  <Upload />
                  Import CSV
                </Link>
              </Button>
            ) : null}
            <Button onClick={register} className="h-9 gap-1.5">
              <Plus />
              Register patient
            </Button>
          </>
        }
      />

      {patients.length === 0 ? (
        <FirstRun onRegister={register} canImport={canImport} />
      ) : (
        <>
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
              <NoMatch
                query={query}
                onClear={() => {
                  setQuery("");
                  setFilter("all");
                }}
                onRegister={register}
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
                      label="Registered"
                      active={sort.key === "registered"}
                      dir={sort.dir}
                      onClick={() => toggleSort("registered")}
                      className="w-[8.5rem] pr-4 sm:pr-5"
                      align="right"
                    />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => setParams({ open: p.mrn })}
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
                            setParams({ open: p.mrn });
                          }}
                          className="flex w-full min-w-0 flex-col items-start rounded text-left focus-visible:outline-offset-4"
                        >
                          <span className="flex w-full min-w-0 items-center gap-2">
                            <span className="truncate font-medium">{p.name}</span>
                            {p.allergies.length > 0 ? (
                              <span className="shrink-0 rounded bg-danger-soft px-1.5 py-px text-xs font-medium text-destructive">
                                Allergy
                              </span>
                            ) : null}
                          </span>
                          <span className="truncate text-xs text-muted-foreground">
                            {p.sex === "F" ? "Female" : "Male"}
                            {p.age !== null ? ` · ${p.age} yrs` : ""}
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
                        {p.phone ?? "—"}
                      </td>
                      <td className="hidden truncate px-3 py-2 text-muted-foreground xl:table-cell">
                        {p.coverage.kind === "hmo" ? p.coverage.name : "Self-pay"}
                      </td>
                      <td className="py-2 pr-4 pl-3 text-right tabular whitespace-nowrap text-muted-foreground sm:pr-5">
                        {p.registeredLabel}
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
        </>
      )}

      <PatientSheet patient={openPatient} onOpenChange={(o) => !o && setParams({ open: null })} />
      <RegisterSheet
        open={registering}
        hmos={hmos}
        onOpenChange={(o) => setParams({ register: o ? "1" : null })}
        onRegistered={(mrn) => setParams({ register: null, open: mrn })}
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
      className={cn("px-3 py-1.5 font-medium", align === "right" && "text-right", className)}
    >
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "-mx-1.5 inline-flex h-7 items-center gap-1 rounded px-1.5 hover:bg-muted hover:text-foreground",
          active && "text-foreground",
        )}
      >
        {label}
        <Icon className={cn("size-3", active ? "opacity-100" : "opacity-0")} />
      </button>
    </th>
  );
}

function FirstRun({ onRegister, canImport }: { onRegister: () => void; canImport: boolean }) {
  return (
    <div className="rounded-lg border bg-card px-6 py-14 text-center">
      <p className="font-medium">No patients yet</p>
      <p className="mx-auto mt-1 max-w-md text-muted-foreground">
        Register the first patient and they get an MRN straight away. You can find anyone later by name, MRN or phone
        number, here or with ⌘K.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button onClick={onRegister}>
          <Plus />
          Register the first patient
        </Button>
        {canImport ? (
          <Button asChild variant="outline">
            <Link href="/patients/import">
              <Upload />
              Import from a spreadsheet
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function NoMatch({ query, onClear, onRegister }: { query: string; onClear: () => void; onRegister: () => void }) {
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
