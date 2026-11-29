"use client";

import * as React from "react";
import { Loader2, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { searchPatients } from "@/lib/actions/patients";
import { cn } from "@/lib/utils";

export type PickedPatient = Awaited<ReturnType<typeof searchPatients>>[number];

/** Find a patient by name, MRN or phone. Results show inline so it works inside sheets. */
export function PatientPicker({
  value,
  onChange,
  invalid,
  autoFocus,
  id = "patient",
}: {
  value: PickedPatient | null;
  onChange: (p: PickedPatient | null) => void;
  invalid?: boolean;
  autoFocus?: boolean;
  id?: string;
}) {
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<PickedPatient[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const latest = React.useRef(0);

  React.useEffect(() => {
    const q = query.trim();
    const id = ++latest.current;
    const t = setTimeout(
      async () => {
        if (!q) {
          setResults([]);
          setSearching(false);
          return;
        }
        setSearching(true);
        const rows = await searchPatients(q).catch(() => []);
        if (id === latest.current) {
          setResults(rows);
          setActive(0);
          setSearching(false);
        }
      },
      q ? 150 : 0,
    );
    return () => clearTimeout(t);
  }, [query]);

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-md border bg-muted/40 px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{value.name}</div>
          <div className="truncate text-xs text-muted-foreground">
            <span className="font-mono">{value.mrn}</span>
            {value.age !== null ? ` · ${value.sex === "F" ? "F" : "M"}, ${value.age} yrs` : ""}
            {value.hmo ? ` · ${value.hmo}` : " · Self-pay"}
          </div>
          {value.allergies.length ? (
            <div className="mt-0.5 text-xs font-medium text-destructive">Allergy: {value.allergies.join(", ")}</div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="flex size-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Choose a different patient"
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          autoFocus={autoFocus}
          autoComplete="off"
          placeholder="Name, MRN or phone number"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && results[active]) {
              e.preventDefault();
              onChange(results[active]);
            }
          }}
          aria-invalid={invalid}
          className="pl-9"
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={`${id}-results`}
        />
        {searching ? (
          <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        ) : null}
      </div>
      {query.trim() && !searching && results.length === 0 ? (
        <p className="mt-2 text-[0.8125rem] text-muted-foreground">
          No patient matches. Check the spelling, or register them in Patients first.
        </p>
      ) : null}
      {results.length > 0 ? (
        <ul id={`${id}-results`} role="listbox" className="mt-1.5 divide-y overflow-hidden rounded-md border">
          {results.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => onChange(p)}
                className={cn("flex w-full items-center gap-3 px-3 py-2 text-left", i === active && "bg-accent")}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {p.sex === "F" ? "Female" : "Male"}
                    {p.age !== null ? `, ${p.age} yrs` : ""}
                    {p.phone ? ` · ${p.phone}` : ""}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">{p.mrn}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
