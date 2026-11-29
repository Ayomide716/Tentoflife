"use client";

import * as React from "react";
import { Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { FormError, FormField } from "@/components/form-field";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveTest } from "@/lib/actions/lab";
import { formatNaira } from "@/lib/format";
import type { LabTest } from "@/lib/lab";

function range(t: LabTest) {
  if (t.result_type === "numeric" && (t.ref_low !== null || t.ref_high !== null))
    return `${t.ref_low ?? ""}–${t.ref_high ?? ""} ${t.unit ?? ""}`.trim();
  if (t.result_type === "choice") return (t.choices ?? []).join(" / ");
  return t.ref_text ?? "Free text";
}

export function TestsView({ tests, canEdit }: { tests: LabTest[]; canEdit: boolean }) {
  const [editing, setEditing] = React.useState<LabTest | null>(null);
  return (
    <>
      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-left">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="py-2.5 pr-3 pl-4 font-medium sm:pl-5">Test</th>
              <th className="hidden px-3 py-2.5 font-medium md:table-cell">Normal range / results</th>
              <th className="hidden px-3 py-2.5 font-medium lg:table-cell">Critical</th>
              <th className="px-3 py-2.5 text-right font-medium">Price</th>
              {canEdit ? <th className="w-12" /> : null}
            </tr>
          </thead>
          <tbody className="divide-y">
            {tests.map((t) => (
              <tr key={t.id} className={t.active ? "" : "text-muted-foreground"}>
                <td className="py-2.5 pr-3 pl-4 sm:pl-5">
                  <span className="font-medium">{t.name}</span> {t.active ? null : <StatusChip>Not offered</StatusChip>}
                  <div className="text-xs text-muted-foreground">
                    {t.code} · {t.sample_type}
                  </div>
                </td>
                <td className="hidden px-3 py-2.5 text-[0.8125rem] text-muted-foreground md:table-cell">{range(t)}</td>
                <td className="hidden px-3 py-2.5 tabular text-[0.8125rem] text-muted-foreground lg:table-cell">
                  {t.critical_low !== null || t.critical_high !== null
                    ? [
                        t.critical_low !== null ? `< ${t.critical_low}` : null,
                        t.critical_high !== null ? `> ${t.critical_high}` : null,
                      ]
                        .filter(Boolean)
                        .join(" or ")
                    : t.abnormal_choices?.length
                      ? `Flag: ${t.abnormal_choices.join(", ")}`
                      : "—"}
                </td>
                <td className="px-3 py-2.5 text-right tabular">{formatNaira(t.price)}</td>
                {canEdit ? (
                  <td className="pr-3 text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label={`Edit ${t.name}`}
                      onClick={() => setEditing(t)}
                    >
                      <Pencil />
                    </Button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          {editing ? <TestForm test={editing} onDone={() => setEditing(null)} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function TestForm({ test, onDone }: { test: LabTest; onDone: () => void }) {
  const s = (n: number | null) => (n === null ? "" : String(n));
  const [v, setV] = React.useState({
    price: String(test.price),
    refLow: s(test.ref_low),
    refHigh: s(test.ref_high),
    criticalLow: s(test.critical_low),
    criticalHigh: s(test.critical_high),
    active: test.active,
  });
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  const numeric = test.result_type === "numeric";
  const field = (k: keyof typeof v, label: string) => (
    <FormField id={`t-${k}`} label={label}>
      <Input
        id={`t-${k}`}
        inputMode="decimal"
        value={v[k] as string}
        onChange={(e) => setV((x) => ({ ...x, [k]: e.target.value }))}
        className="tabular"
      />
    </FormField>
  );
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveTest({ id: test.id, ...v }).catch(() => null);
          if (!r) return setError("Couldn't reach the server. Try again.");
          if (!r.ok) return setError(r.error);
          toast.success(`${test.name} updated`);
          onDone();
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>{test.name}</DialogTitle>
        <DialogDescription>
          Changes apply to new results only; results already entered keep their flags.
        </DialogDescription>
      </DialogHeader>
      {field("price", "Price (₦)")}
      {numeric ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            {field("refLow", `Normal from${test.unit ? ` (${test.unit})` : ""}`)}
            {field("refHigh", "Normal to")}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field("criticalLow", "Critical below")}
            {field("criticalHigh", "Critical above")}
          </div>
        </>
      ) : null}
      <div className="flex items-center gap-2">
        <Checkbox
          id="t-active"
          checked={v.active}
          onCheckedChange={(c) => setV((x) => ({ ...x, active: c === true }))}
        />
        <Label htmlFor="t-active" className="font-normal">
          Offered (can be ordered)
        </Label>
      </div>
      <FormError>{error}</FormError>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}
