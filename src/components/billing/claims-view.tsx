"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { setClaimStatus } from "@/lib/actions/billing";
import type { Invoice } from "@/lib/billing";
import { formatDate, formatNaira } from "@/lib/format";

const CLAIM_TONE = { unclaimed: "warning", claimed: "info", paid: "success" } as const;

export function ClaimsView({
  hmos,
  invoices,
  month,
  hmoId,
  canManage,
}: {
  hmos: { id: number; name: string }[];
  invoices: Invoice[];
  month: string;
  hmoId: number | null;
  canManage: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [pending, start] = React.useTransition();

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    setSelected(new Set());
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const totals = { unclaimed: 0, claimed: 0, paid: 0 };
  for (const i of invoices) totals[i.claim_status ?? "unclaimed"] += i.total;

  const mark = (status: "claimed" | "paid" | "unclaimed") =>
    start(async () => {
      const r = await setClaimStatus([...selected], status).catch(() => null);
      if (!r) return void toast.error("Couldn't reach the server. Try again.");
      if (!r.ok) return void toast.error(r.error);
      toast.success(`${r.data} bill${r.data === 1 ? "" : "s"} marked ${status}`);
      setSelected(new Set());
    });

  const exportCsv = () => {
    const rows = [
      ["Bill", "Date", "Patient", "MRN", "HMO", "Auth code", "Amount", "Claim status"],
      ...invoices.map((i) => [
        i.number,
        formatDate(i.created_at),
        i.customer,
        i.patient_mrn ?? "",
        i.hmo_name ?? "",
        i.hmo_auth_code ?? "",
        i.total.toFixed(2),
        i.claim_status ?? "unclaimed",
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `hmo-claims-${month}${hmoId ? `-${hmos.find((h) => h.id === hmoId)?.name ?? hmoId}` : ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const allChecked = invoices.length > 0 && selected.size === invoices.length;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="space-y-1.5">
          <span className="block text-sm font-medium">Month</span>
          <Input type="month" value={month} onChange={(e) => setParam("month", e.target.value)} className="h-9 w-44" />
        </label>
        <label className="space-y-1.5">
          <span className="block text-sm font-medium">HMO</span>
          <Select value={hmoId ? String(hmoId) : "all"} onValueChange={(v) => setParam("hmo", v === "all" ? null : v)}>
            <SelectTrigger className="h-9 w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All HMOs</SelectItem>
              {hmos.map((h) => (
                <SelectItem key={h.id} value={String(h.id)}>
                  {h.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <Button variant="outline" className="h-9 gap-1.5 sm:ml-auto" onClick={exportCsv} disabled={!invoices.length}>
          <Download />
          Export for the HMO (CSV)
        </Button>
      </div>

      <dl className="mb-6 grid grid-cols-3 overflow-hidden rounded-lg border bg-card">
        {(["unclaimed", "claimed", "paid"] as const).map((k, i) => (
          <div key={k} className={i ? "border-l p-4" : "p-4"}>
            <dt className="text-[0.8125rem] text-muted-foreground capitalize">{k === "paid" ? "Paid by HMO" : k}</dt>
            <dd className="mt-1 tabular text-lg font-semibold">{formatNaira(totals[k])}</dd>
          </div>
        ))}
      </dl>

      {canManage && selected.size > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border bg-accent px-3 py-2">
          <span className="text-[0.8125rem] font-medium">{selected.size} selected</span>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => mark("claimed")}>
            Mark claimed
          </Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => mark("paid")}>
            Mark paid by HMO
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => mark("unclaimed")}>
            Mark unclaimed
          </Button>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
        </div>
      ) : null}

      <div className="overflow-clip rounded-lg border bg-card">
        {invoices.length === 0 ? (
          <p className="px-6 py-14 text-center text-muted-foreground">No HMO bills for this month.</p>
        ) : (
          <table className="w-full text-left">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                {canManage ? (
                  <th className="w-10 py-2.5 pl-4">
                    <Checkbox
                      aria-label="Select all"
                      checked={allChecked}
                      onCheckedChange={(c) => setSelected(c ? new Set(invoices.map((i) => i.id)) : new Set())}
                    />
                  </th>
                ) : null}
                <th className="px-3 py-2.5 font-medium">Bill</th>
                <th className="px-3 py-2.5 font-medium">Patient</th>
                <th className="hidden px-3 py-2.5 font-medium md:table-cell">HMO</th>
                <th className="hidden px-3 py-2.5 font-medium lg:table-cell">Auth code</th>
                <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                <th className="py-2.5 pr-4 pl-3 font-medium">Claim</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {invoices.map((i) => (
                <tr key={i.id}>
                  {canManage ? (
                    <td className="py-2.5 pl-4">
                      <Checkbox
                        aria-label={`Select ${i.number}`}
                        checked={selected.has(i.id)}
                        onCheckedChange={(c) =>
                          setSelected((s) => {
                            const n = new Set(s);
                            if (c) n.add(i.id);
                            else n.delete(i.id);
                            return n;
                          })
                        }
                      />
                    </td>
                  ) : null}
                  <td className="px-3 py-2.5">
                    <Link href={`/billing/${i.id}`} className="font-mono text-[0.8125rem] font-medium hover:underline">
                      {i.number}
                    </Link>
                    <div className="text-xs text-muted-foreground">{formatDate(i.created_at)}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-medium">{i.customer}</div>
                    <div className="font-mono text-xs text-muted-foreground">{i.patient_mrn}</div>
                  </td>
                  <td className="hidden px-3 py-2.5 text-muted-foreground md:table-cell">{i.hmo_name}</td>
                  <td className="hidden px-3 py-2.5 font-mono text-[0.8125rem] text-muted-foreground lg:table-cell">
                    {i.hmo_auth_code ?? "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular">{formatNaira(i.total)}</td>
                  <td className="py-2.5 pr-4 pl-3">
                    <StatusChip tone={CLAIM_TONE[i.claim_status ?? "unclaimed"]}>
                      {i.claim_status === "paid" ? "Paid" : i.claim_status === "claimed" ? "Claimed" : "Unclaimed"}
                    </StatusChip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
