"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Moon, Plus, Sun, UserRound } from "lucide-react";
import { useTheme } from "next-themes";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { searchPatients } from "@/lib/actions/patients";
import { NAV_MAIN, NAV_SECONDARY } from "./nav";

type Ctx = { open: boolean; setOpen: (open: boolean) => void };
const CommandMenuContext = React.createContext<Ctx | null>(null);

export function useCommandMenu() {
  const ctx = React.useContext(CommandMenuContext);
  if (!ctx) throw new Error("useCommandMenu must be used inside <CommandMenuProvider>");
  return ctx;
}

type Hit = Awaited<ReturnType<typeof searchPatients>>[number];

function isTypingTarget(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

export function CommandMenuProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  // ⌘K / Ctrl+K or "/" opens the menu; "G" then a letter jumps to a module.
  React.useEffect(() => {
    let pendingG = 0;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        setOpen(true);
        return;
      }
      const key = e.key.toUpperCase();
      if (key === "G") {
        pendingG = Date.now();
        return;
      }
      if (pendingG && Date.now() - pendingG < 1200) {
        const target = NAV_MAIN.find((n) => n.shortcut === `G ${key}`);
        pendingG = 0;
        if (target) router.push(target.href);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const go = React.useCallback(
    (href: string) => {
      setOpen(false);
      setQuery("");
      router.push(href);
    },
    [router],
  );

  const q = query.trim().toLowerCase();
  const { patients, searching } = usePatientSearch(query);

  return (
    <CommandMenuContext.Provider value={{ open, setOpen }}>
      {children}
      <CommandDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setQuery("");
        }}
        title="Search Tent of Life"
        description="Find a patient by name, MRN or phone number, or jump to a module."
        className="sm:max-w-xl"
      >
        {/* cmdk filtering is off: patients are matched above on name, MRN and phone digits. */}
        <Command shouldFilter={false}>
          <CommandInput value={query} onValueChange={setQuery} placeholder="Search patients by name, MRN or phone…" />
          <CommandList className="max-h-[min(420px,60vh)]">
            <CommandEmpty>
              {searching ? "Searching…" : `No patient matches “${query}”. Try the MRN or phone number.`}
            </CommandEmpty>
            {patients.length > 0 && (
              <CommandGroup heading="Patients">
                {patients.map((p) => (
                  <CommandItem key={p.mrn} value={p.mrn} onSelect={() => go(`/patients?open=${p.mrn}`)}>
                    <UserRound />
                    <span className="truncate">{p.name}</span>
                    <span className="ml-auto flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                      {p.phone ? <span className="hidden tabular sm:inline">{p.phone}</span> : null}
                      <span className="font-mono">{p.mrn}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {matchesAny(q, ["register", "new patient", "add"]) && (
              <>
                <CommandSeparator />
                <CommandGroup heading="Actions">
                  <CommandItem value="register" onSelect={() => go("/patients?register=1")}>
                    <Plus />
                    Register a new patient
                  </CommandItem>
                </CommandGroup>
              </>
            )}
            {[...NAV_MAIN, ...NAV_SECONDARY].some((n) => matchesAny(q, [n.title])) && (
              <>
                <CommandSeparator />
                <CommandGroup heading="Go to">
                  {[...NAV_MAIN, ...NAV_SECONDARY]
                    .filter((n) => matchesAny(q, [n.title]))
                    .map((n) => (
                      <CommandItem key={n.href} value={`go-${n.href}`} onSelect={() => go(n.href)}>
                        <n.icon />
                        {n.title}
                        {n.shortcut ? <CommandShortcut>{n.shortcut}</CommandShortcut> : null}
                      </CommandItem>
                    ))}
                </CommandGroup>
              </>
            )}
            {matchesAny(q, ["theme", "dark", "light"]) && (
              <CommandGroup heading="Preferences">
                <CommandItem
                  value="theme"
                  onSelect={() => {
                    setTheme(resolvedTheme === "dark" ? "light" : "dark");
                    setOpen(false);
                  }}
                >
                  {resolvedTheme === "dark" ? <Sun /> : <Moon />}
                  Switch to {resolvedTheme === "dark" ? "light" : "dark"} theme
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </CommandMenuContext.Provider>
  );
}

function matchesAny(q: string, words: string[]) {
  return !q || words.some((w) => w.toLowerCase().includes(q) || q.includes(w.toLowerCase()));
}

/** Debounced server search; stale responses are ignored. */
function usePatientSearch(query: string) {
  const [patients, setPatients] = React.useState<Hit[]>([]);
  const [searching, setSearching] = React.useState(false);
  const latest = React.useRef(0);

  React.useEffect(() => {
    const q = query.trim();
    const id = ++latest.current;
    if (!q) {
      const t = setTimeout(() => {
        setPatients([]);
        setSearching(false);
      }, 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(async () => {
      setSearching(true);
      const rows = await searchPatients(q).catch(() => [] as Hit[]);
      if (id === latest.current) {
        setPatients(rows);
        setSearching(false);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [query]);

  return { patients, searching };
}
