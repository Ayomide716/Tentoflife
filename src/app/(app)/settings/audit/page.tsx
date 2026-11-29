import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { AdminOnly } from "@/components/settings/admin-only";
import { AuditFilters } from "@/components/settings/audit-filters";
import { StatusChip, type Tone } from "@/components/status-chip";
import { TableSkeleton } from "@/components/table-skeleton";
import { getAdmin } from "@/lib/auth";
import { formatDateTime, lagosDayRange } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Audit log" };

const TABLE_LABEL: Record<string, string> = {
  patients: "Patient record",
  staff: "Staff",
  "auth.users": "Login",
  invoices: "Bill",
  invoice_items: "Bill item",
  payments: "Payment",
  services: "Price list",
  drugs: "Drug",
  drug_batches: "Stock batch",
  dispensations: "Dispensing",
  lab_tests: "Lab test",
  lab_orders: "Lab order",
  lab_results: "Lab result",
  wards: "Ward",
  admissions: "Admission",
  ward_notes: "Ward note",
};
const ACTION: Record<string, { label: string; tone: Tone }> = {
  INSERT: { label: "Created", tone: "success" },
  UPDATE: { label: "Changed", tone: "info" },
  DELETE: { label: "Deleted", tone: "danger" },
  VIEW: { label: "Viewed", tone: "neutral" },
};
const HIDE = new Set([
  "id",
  "created_at",
  "updated_at",
  "full_name",
  "created_by",
  "amount",
  "recorded_by",
  "entered_by",
]);

function summarise(action: string, changes: Record<string, unknown> | null) {
  if (!changes) return "";
  if (typeof changes.event === "string") return changes.event + (changes.email ? ` (${changes.email})` : "");
  if (action === "UPDATE") {
    return Object.entries(changes)
      .filter(([k]) => !HIDE.has(k))
      .slice(0, 4)
      .map(([k, v]) => {
        const d = v as { from: unknown; to: unknown };
        return `${k.replace(/_/g, " ")}: ${JSON.stringify(d.from)} → ${JSON.stringify(d.to)}`;
      })
      .join("; ");
  }
  const pick = ["mrn", "number", "receipt_no", "description", "name", "batch_no", "reason", "status", "role"];
  return pick
    .filter((k) => changes[k] !== undefined && changes[k] !== null)
    .slice(0, 3)
    .map((k) => `${k.replace(/_/g, " ")}: ${String(changes[k])}`)
    .join(" · ");
}

async function Log({ searchParams }: { searchParams: PageProps<"/settings/audit">["searchParams"] }) {
  if (!(await getAdmin())) return <AdminOnly title="Audit log" what="read the audit log" />;
  const sp = await searchParams;
  const table = typeof sp.table === "string" ? sp.table : "";
  const action = typeof sp.action === "string" ? sp.action : "";
  const date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : "";
  const supabase = await createClient();
  let q = supabase.from("audit_log").select("*").order("at", { ascending: false }).limit(300);
  if (table) q = q.eq("table_name", table);
  if (action) q = q.eq("action", action);
  if (date) {
    const { start, end } = lagosDayRange(date);
    q = q.gte("at", start).lt("at", end);
  }
  const [{ data: rows, error }, { data: staff }] = await Promise.all([
    q,
    supabase.from("staff").select("id, full_name"),
  ]);
  if (error) throw new Error("Couldn't load the audit log.");
  const names = new Map((staff ?? []).map((s) => [s.id, s.full_name]));
  const patientIds = [...new Set(rows.filter((r) => r.table_name === "patients").map((r) => r.record_id))];
  const { data: patients } = patientIds.length
    ? await supabase.from("patients").select("id, mrn, full_name").in("id", patientIds)
    : { data: [] as { id: string; mrn: string; full_name: string | null }[] };
  const pmap = new Map((patients ?? []).map((p) => [p.id, p]));

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Who created, changed or opened which record, and when. Entries can't be edited or deleted."
      />
      <AuditFilters table={table} action={action} date={date} tables={Object.entries(TABLE_LABEL)} />
      <div className="overflow-hidden rounded-lg border bg-card">
        {rows.length === 0 ? (
          <p className="px-6 py-14 text-center text-muted-foreground">Nothing recorded for these filters.</p>
        ) : (
          <ul className="divide-y text-[0.8125rem]">
            {rows.map((r) => {
              const p = r.table_name === "patients" ? pmap.get(r.record_id) : null;
              const a = ACTION[r.action] ?? { label: r.action, tone: "neutral" as Tone };
              return (
                <li key={r.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-2.5 sm:px-5">
                  <span className="w-32 shrink-0 tabular text-muted-foreground">{formatDateTime(r.at)}</span>
                  <StatusChip tone={a.tone}>{a.label}</StatusChip>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{r.actor ? (names.get(r.actor) ?? "Unknown user") : "System"}</span>
                    <span className="text-muted-foreground"> · {TABLE_LABEL[r.table_name] ?? r.table_name}</span>
                    {p ? (
                      <>
                        {" "}
                        <Link href={`/patients/${p.mrn}`} className="font-medium hover:underline">
                          {p.full_name} ({p.mrn})
                        </Link>
                      </>
                    ) : null}
                    {summarise(r.action, r.changes as Record<string, unknown> | null) ? (
                      <span className="block break-words text-muted-foreground">
                        {summarise(r.action, r.changes as Record<string, unknown> | null)}
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Showing the latest {rows.length} entries for these filters.</p>
    </>
  );
}

export default function AuditPage(props: PageProps<"/settings/audit">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Log searchParams={props.searchParams} />
    </Suspense>
  );
}
