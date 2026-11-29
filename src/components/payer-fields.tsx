"use client";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Who pays: the patient, or their HMO (with an optional authorisation code). */
export function PayerFields({
  hmo,
  payer,
  onPayer,
  authCode,
  onAuthCode,
}: {
  hmo: string | null;
  payer: "patient" | "hmo";
  onPayer: (p: "patient" | "hmo") => void;
  authCode: string;
  onAuthCode: (v: string) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium">Who pays</legend>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            { v: "patient", label: "Patient", sub: "Pays at the cashier" },
            { v: "hmo", label: hmo ?? "HMO", sub: hmo ? "Billed to the HMO" : "No HMO on record" },
          ] as const
        ).map((o) => {
          const disabled = o.v === "hmo" && !hmo;
          const checked = payer === o.v;
          return (
            <label
              key={o.v}
              className={cn(
                "flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 transition-colors",
                checked ? "border-primary/40 bg-accent" : "hover:bg-muted/60",
                disabled && "cursor-not-allowed opacity-60",
              )}
            >
              <input
                type="radio"
                name="payer"
                className="mt-1 size-4 accent-[var(--brand-blue)]"
                checked={checked}
                disabled={disabled}
                onChange={() => onPayer(o.v)}
              />
              <span className="min-w-0">
                <span className="block truncate font-medium">{o.label}</span>
                <span className="block text-xs text-muted-foreground">{o.sub}</span>
              </span>
            </label>
          );
        })}
      </div>
      {payer === "hmo" ? (
        <Input
          aria-label="HMO authorisation code"
          placeholder="Authorisation code (if the HMO gave one)"
          value={authCode}
          onChange={(e) => onAuthCode(e.target.value)}
          className="font-mono"
        />
      ) : null}
    </fieldset>
  );
}
