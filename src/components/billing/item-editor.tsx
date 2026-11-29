"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { BillItemInput } from "@/lib/actions/billing";
import { formatNaira } from "@/lib/format";

export type Service = { id: number; name: string; category: string; price: number };
export type EditorItem = BillItemInput & { key: string; label: string; price: number };

const CATEGORY: Record<string, string> = {
  registration: "Registration",
  consultation: "Consultation",
  procedure: "Procedures",
  imaging: "Imaging",
  nursing: "Nursing",
  laboratory: "Laboratory",
  pharmacy: "Pharmacy",
  ward: "Ward",
  other: "Other",
};

export function ItemEditor({
  services,
  items,
  onChange,
  hmoNote,
}: {
  services: Service[];
  items: EditorItem[];
  onChange: (items: EditorItem[]) => void;
  hmoNote?: boolean;
}) {
  const [pick, setPick] = React.useState("");
  const grouped = React.useMemo(() => {
    const g = new Map<string, Service[]>();
    for (const s of services) g.set(s.category, [...(g.get(s.category) ?? []), s]);
    return [...g.entries()];
  }, [services]);

  const addService = (id: string) => {
    const s = services.find((x) => String(x.id) === id);
    if (!s) return;
    const existing = items.find((i) => i.serviceId === s.id);
    if (existing) {
      onChange(items.map((i) => (i === existing ? { ...i, quantity: i.quantity + 1 } : i)));
    } else {
      onChange([...items, { key: crypto.randomUUID(), serviceId: s.id, label: s.name, price: s.price, quantity: 1 }]);
    }
    setPick("");
  };
  const update = (key: string, patch: Partial<EditorItem>) =>
    onChange(items.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  const total = items.reduce(
    (t, i) => t + (Number(i.quantity) || 0) * (i.serviceId ? i.price : Number(i.unitPrice) || 0),
    0,
  );

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Select value={pick} onValueChange={addService}>
          <SelectTrigger className="w-full min-w-0" aria-label="Add a service">
            <SelectValue placeholder="Add a service from the price list" />
          </SelectTrigger>
          <SelectContent className="max-h-80">
            {grouped.map(([cat, list]) => (
              <SelectGroup key={cat}>
                <SelectLabel>{CATEGORY[cat] ?? cat}</SelectLabel>
                {list.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    <span className="flex w-full justify-between gap-4">
                      {s.name}
                      <span className="tabular text-muted-foreground">{formatNaira(s.price)}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="outline"
          className="shrink-0 gap-1.5"
          onClick={() =>
            onChange([
              ...items,
              { key: crypto.randomUUID(), label: "", description: "", price: 0, unitPrice: 0, quantity: 1 },
            ])
          }
        >
          <Plus />
          Other item
        </Button>
      </div>

      {items.length === 0 ? (
        <p className="rounded-md border border-dashed px-3 py-6 text-center text-[0.8125rem] text-muted-foreground">
          No items yet. Pick a service, or add another item with its own price.
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {items.map((i) => (
            <li key={i.key} className="grid grid-cols-[1fr_4.5rem_6.5rem_2rem] items-center gap-2 px-3 py-2">
              {i.serviceId ? (
                <span className="min-w-0 truncate">{i.label}</span>
              ) : (
                <Input
                  aria-label="Item description"
                  placeholder="Description"
                  value={i.description ?? ""}
                  onChange={(e) => update(i.key, { description: e.target.value })}
                  className="h-8"
                />
              )}
              <Input
                aria-label="Quantity"
                type="number"
                inputMode="decimal"
                min={1}
                value={i.quantity}
                onChange={(e) => update(i.key, { quantity: Number(e.target.value) })}
                className="h-8 text-right tabular"
              />
              {i.serviceId ? (
                <span className="text-right tabular">{formatNaira(i.price * (Number(i.quantity) || 0))}</span>
              ) : (
                <Input
                  aria-label="Unit price in naira"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={i.unitPrice ?? 0}
                  onChange={(e) => update(i.key, { unitPrice: Number(e.target.value) })}
                  className="h-8 text-right tabular"
                />
              )}
              <button
                type="button"
                onClick={() => onChange(items.filter((x) => x.key !== i.key))}
                className="flex size-8 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-destructive"
                aria-label={`Remove ${i.label || i.description || "item"}`}
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
          <li className="flex items-baseline justify-between px-3 py-2.5">
            <span className="font-medium">Total</span>
            <span className="tabular text-base font-semibold">{formatNaira(total)}</span>
          </li>
        </ul>
      )}
      {hmoNote ? (
        <p className="text-xs text-muted-foreground">
          HMO prices from the HMO&apos;s tariff are applied when the bill is saved.
        </p>
      ) : null}
    </div>
  );
}

export function toBillItems(items: EditorItem[]): BillItemInput[] {
  return items.map((i) =>
    i.serviceId
      ? { serviceId: i.serviceId, quantity: Number(i.quantity) }
      : { description: i.description?.trim(), quantity: Number(i.quantity), unitPrice: Number(i.unitPrice) },
  );
}
