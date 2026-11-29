"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Check, CircleAlert, FlaskConical, Loader2, Printer, Send, X } from "lucide-react";
import { toast } from "sonner";
import { ReasonDialog } from "@/components/billing/invoice-view";
import { FLAG, LAB_STATUS, StatusChip } from "@/components/status-chip";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cancelOrder, collectSample, releaseResults, saveResults } from "@/lib/actions/lab";
import { formatDateTime } from "@/lib/format";
import type { LabOrderDetail } from "@/lib/lab";
import { previewFlag } from "@/lib/lab-flags";
import type { Permission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

function range(t: LabOrderDetail["results"][number]["test"]) {
  if (t.result_type === "numeric") {
    if (t.ref_low !== null && t.ref_high !== null) return `${t.ref_low}–${t.ref_high}`;
    if (t.ref_high !== null) return `< ${t.ref_high}`;
    if (t.ref_low !== null) return `> ${t.ref_low}`;
  }
  return t.ref_text ?? "";
}

export function OrderView({ order, can }: { order: LabOrderDetail; can: Record<Permission, boolean> }) {
  const [values, setValues] = React.useState<Record<number, string>>(
    Object.fromEntries(order.results.map((r) => [r.test.id, r.value])),
  );
  const [textAbnormal, setTextAbnormal] = React.useState<Record<number, boolean>>(
    Object.fromEntries(order.results.map((r) => [r.test.id, r.flag === "abnormal"])),
  );
  const [cancelling, setCancelling] = React.useState(false);
  const [pending, start] = React.useTransition();
  const status = LAB_STATUS[order.status];
  const editable = can.labResults && (order.status === "collected" || order.status === "resulted");
  const dirty = order.results.some((r) => (values[r.test.id] ?? "") !== r.value);
  const critical = order.results.filter((r) => r.flag === "critical");

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    start(async () => {
      const r = await fn().catch(() => null);
      if (!r) return void toast.error("Couldn't reach the server. Try again.");
      if (!r.ok) return void toast.error(r.error);
      toast.success(success);
    });

  return (
    <>
      <Link
        href="/laboratory"
        className="mb-4 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Worklist
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-lg font-semibold">{order.number}</h2>
            <StatusChip tone={status.tone}>{status.label}</StatusChip>
          </div>
          <p className="mt-1 text-muted-foreground">
            <Link href={`/patients/${order.patient.mrn}`} className="font-medium text-foreground hover:underline">
              {order.patient.full_name}
            </Link>{" "}
            · <span className="font-mono">{order.patient.mrn}</span>
            {order.requestedBy ? ` · Requested by ${order.requestedBy}` : ""} · {formatDateTime(order.createdAt)}
          </p>
          {order.clinicalNotes ? <p className="mt-1 text-[0.8125rem]">Clinical notes: {order.clinicalNotes}</p> : null}
          {order.status === "cancelled" ? (
            <p className="mt-1 text-destructive">Cancelled: {order.cancelReason}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          {order.invoiceId ? (
            <Button asChild variant="outline" className="h-9">
              <Link href={`/billing/${order.invoiceId}`}>Bill</Link>
            </Button>
          ) : null}
          {order.status === "released" || order.status === "resulted" ? (
            <Button asChild variant="outline" className="h-9 gap-1.5">
              <a href={`/print/lab/${order.id}`} target="_blank" rel="noreferrer">
                <Printer />
                {order.status === "released" ? "Print report" : "Preview report"}
              </a>
            </Button>
          ) : null}
          {order.status === "ordered" && can.collectSamples ? (
            <Button
              className="h-9 gap-1.5"
              disabled={pending}
              onClick={() => run(() => collectSample(order.id), "Sample collected")}
            >
              <FlaskConical />
              Sample collected
            </Button>
          ) : null}
          {order.status === "resulted" && can.labResults ? (
            <Button
              className="h-9 gap-1.5"
              disabled={pending || dirty}
              onClick={() => run(() => releaseResults(order.id), "Results released")}
            >
              <Send />
              Release results
            </Button>
          ) : null}
        </div>
      </div>

      {critical.length ? (
        <div className="mb-6 flex gap-3 rounded-lg border border-destructive/25 bg-danger-soft px-4 py-3 text-destructive">
          <CircleAlert className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-semibold">Critical result{critical.length > 1 ? "s" : ""}</p>
            <p>
              {critical.map((r) => `${r.test.name} ${r.value}${r.test.unit ? ` ${r.test.unit}` : ""}`).join(", ")}.
              Inform {order.requestedBy ?? "the requesting doctor"} straight away.
            </p>
          </div>
        </div>
      ) : null}

      <ol className="mb-6 grid grid-cols-2 gap-2 text-[0.8125rem] sm:grid-cols-4" aria-label="Progress">
        {[
          { label: "Ordered", at: order.createdAt, by: order.requestedBy },
          { label: "Sample collected", at: order.collectedAt, by: order.collectedBy },
          { label: "Results entered", at: order.resultedAt, by: null },
          { label: "Released", at: order.releasedAt, by: order.releasedBy },
        ].map((s) => (
          <li
            key={s.label}
            className={cn("rounded-md border px-3 py-2", s.at ? "bg-card" : "border-dashed text-muted-foreground")}
          >
            <span className="flex items-center gap-1.5 font-medium">
              {s.at ? <Check className="size-3.5 text-success" /> : null}
              {s.label}
            </span>
            <span className="block text-xs text-muted-foreground">
              {s.at ? formatDateTime(s.at) : "Not yet"}
              {s.at && s.by ? ` · ${s.by}` : ""}
            </span>
          </li>
        ))}
      </ol>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () =>
              saveResults(
                order.id,
                order.results.map((r) => ({
                  testId: r.test.id,
                  value: values[r.test.id] ?? "",
                  flag: r.test.result_type === "text" ? (textAbnormal[r.test.id] ? "abnormal" : "normal") : undefined,
                })),
              ),
            "Results saved",
          );
        }}
      >
        <div className="overflow-hidden rounded-lg border bg-card">
          <table className="w-full text-left">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="py-2.5 pr-3 pl-4 font-medium sm:pl-5">Test</th>
                <th className="px-3 py-2.5 font-medium">Result</th>
                <th className="hidden px-3 py-2.5 font-medium md:table-cell">Reference</th>
                <th className="w-28 py-2.5 pr-4 pl-3 font-medium sm:pr-5">Flag</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {order.results.map((r) => {
                const t = r.test;
                const value = values[t.id] ?? "";
                const flag = editable ? previewFlag(t, value, textAbnormal[t.id]) : r.flag;
                return (
                  <tr key={r.id} className="align-top">
                    <td className="py-3 pr-3 pl-4 sm:pl-5">
                      <div className="font-medium">{t.name}</div>
                      <div className="text-xs text-muted-foreground">{t.sample_type}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      {!editable ? (
                        <span className={cn("tabular font-medium", flag === "critical" && "text-destructive")}>
                          {r.value || <span className="font-normal text-muted-foreground">—</span>}{" "}
                          {r.value && t.unit ? t.unit : ""}
                        </span>
                      ) : t.result_type === "numeric" ? (
                        <div className="flex items-center gap-2">
                          <Input
                            aria-label={`${t.name} result`}
                            inputMode="decimal"
                            value={value}
                            onChange={(e) => setValues((v) => ({ ...v, [t.id]: e.target.value }))}
                            className={cn("h-9 w-28 text-right tabular", flag === "critical" && "border-destructive")}
                          />
                          <span className="text-[0.8125rem] text-muted-foreground">{t.unit}</span>
                        </div>
                      ) : t.result_type === "choice" ? (
                        <Select value={value} onValueChange={(x) => setValues((v) => ({ ...v, [t.id]: x }))}>
                          <SelectTrigger aria-label={`${t.name} result`} className="h-9 w-40">
                            <SelectValue placeholder="Choose" />
                          </SelectTrigger>
                          <SelectContent>
                            {(t.choices ?? []).map((c) => (
                              <SelectItem key={c} value={c}>
                                {c}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <div className="space-y-1.5">
                          <Textarea
                            aria-label={`${t.name} result`}
                            rows={2}
                            value={value}
                            onChange={(e) => setValues((v) => ({ ...v, [t.id]: e.target.value }))}
                            className="min-w-56"
                          />
                          <label className="flex items-center gap-2 text-[0.8125rem]">
                            <Checkbox
                              checked={!!textAbnormal[t.id]}
                              onCheckedChange={(c) => setTextAbnormal((a) => ({ ...a, [t.id]: c === true }))}
                            />
                            Abnormal
                          </label>
                        </div>
                      )}
                    </td>
                    <td className="hidden px-3 py-3 tabular text-[0.8125rem] text-muted-foreground md:table-cell">
                      {range(t)}
                    </td>
                    <td className="py-3 pr-4 pl-3 sm:pr-5">
                      {flag === "invalid" ? (
                        <span className="text-xs text-destructive">Not a number</span>
                      ) : flag ? (
                        <StatusChip tone={FLAG[flag].tone}>{FLAG[flag].label}</StatusChip>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {editable ? (
            <Button type="submit" disabled={pending || !dirty}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              Save results
            </Button>
          ) : null}
          {order.status === "ordered" && !can.collectSamples ? (
            <p className="text-[0.8125rem] text-muted-foreground">Waiting for the lab to collect the sample.</p>
          ) : null}
          {editable && dirty && order.status === "resulted" ? (
            <p className="text-[0.8125rem] text-muted-foreground">Save your changes before releasing.</p>
          ) : null}
          {can.cancelLab && order.status !== "released" && order.status !== "cancelled" ? (
            <Button
              type="button"
              variant="ghost"
              className="gap-1.5 text-muted-foreground hover:text-destructive sm:ml-auto"
              onClick={() => setCancelling(true)}
            >
              <X />
              Cancel order
            </Button>
          ) : null}
        </div>
      </form>

      <ReasonDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={`Cancel ${order.number}?`}
        description="If nothing has been paid, the bill is voided too. If it has, refund it from the bill."
        confirm="Cancel order"
        action={(reason) => cancelOrder(order.id, reason)}
        success="Order cancelled"
      />
    </>
  );
}
