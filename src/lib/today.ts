import "server-only";
import { requireStaff } from "@/lib/auth";
import { paymentsForDay } from "@/lib/billing";
import { lagosDate, lagosDayRange } from "@/lib/format";
import { listStock } from "@/lib/pharmacy";
import { createClient } from "@/lib/supabase/server";
import { getBoard } from "@/lib/wards";

export type Attention = {
  id: string;
  tone: "critical" | "warning" | "info";
  title: string;
  detail: string;
  module: string;
  href: string;
};

export async function getToday() {
  await requireStaff();
  const today = lagosDate();
  const { start } = lagosDayRange(today);
  const in30 = new Date(Date.parse(`${today}T00:00:00Z`) + 30 * 86_400_000).toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01T00:00:00+01:00`;
  const supabase = await createClient();

  const [registered, labs, critical, owingToday, outstanding, payments, board, stock, expiring, unclaimed, requests] =
    await Promise.all([
      supabase.from("patients").select("id", { count: "exact", head: true }).gte("created_at", start),
      supabase.from("lab_orders").select("status").in("status", ["ordered", "collected", "resulted"]),
      supabase
        .from("lab_orders")
        .select(
          "id, number, requested_by, patient:patient_id(full_name, mrn), results:lab_results(value_numeric, value_text, flag, test:test_id(name, unit))",
        )
        .eq("status", "resulted"),
      supabase
        .from("invoice_overview")
        .select("balance")
        .in("status", ["unpaid", "part_paid"])
        .gte("created_at", start),
      supabase.from("invoice_overview").select("balance").in("status", ["unpaid", "part_paid"]).eq("payer", "patient"),
      paymentsForDay(today),
      getBoard(),
      listStock(),
      supabase
        .from("drug_batches")
        .select("batch_no, expiry_date, quantity_on_hand, drug:drug_id(name, strength)")
        .gt("quantity_on_hand", 0)
        .lte("expiry_date", in30)
        .order("expiry_date"),
      supabase
        .from("invoice_overview")
        .select("total, hmo_name")
        .eq("payer", "hmo")
        .eq("claim_status", "unclaimed")
        .is("voided_at", null)
        .lt("created_at", monthStart),
      // Only administrators can read these; everyone else gets an empty list.
      supabase.from("access_requests").select("full_name").eq("status", "pending"),
    ]);

  const labCount = (s: string) => (labs.data ?? []).filter((o) => o.status === s).length;
  const attention: Attention[] = [];
  const waiting = requests.data ?? [];
  if (waiting.length) {
    attention.push({
      id: "access-requests",
      tone: "warning",
      title: `${waiting.length} new account${waiting.length === 1 ? "" : "s"} waiting for approval`,
      detail: waiting
        .map((r) => r.full_name)
        .slice(0, 4)
        .join(" · "),
      module: "Staff",
      href: "/settings/staff",
    });
  }

  for (const o of (critical.data ?? []) as unknown as {
    id: string;
    number: string;
    requested_by: string | null;
    patient: { full_name: string; mrn: string };
    results: {
      value_numeric: number | null;
      value_text: string | null;
      flag: string | null;
      test: { name: string; unit: string | null };
    }[];
  }[]) {
    for (const r of o.results.filter((x) => x.flag === "critical")) {
      attention.push({
        id: `crit-${o.id}-${r.test.name}`,
        tone: "critical",
        title: "Critical result awaiting release",
        detail: `${r.test.name} ${r.value_numeric ?? r.value_text ?? ""}${r.test.unit ? ` ${r.test.unit}` : ""} · ${o.patient.full_name}, ${o.patient.mrn}${o.requested_by ? ` · ${o.requested_by}` : ""}`,
        module: "Laboratory",
        href: `/laboratory/${o.id}`,
      });
    }
  }
  const low = stock.filter((d) => d.active && d.on_hand <= d.reorder_level);
  if (low.length) {
    const out = low.filter((d) => d.on_hand === 0).length;
    attention.push({
      id: "low-stock",
      tone: out ? "warning" : "info",
      title: `${low.length} drug${low.length === 1 ? "" : "s"} at or below reorder level${out ? ` (${out} out of stock)` : ""}`,
      detail:
        low
          .slice(0, 4)
          .map((d) => `${d.name}${d.strength ? ` ${d.strength}` : ""} (${d.on_hand} ${d.unit})`)
          .join(" · ") + (low.length > 4 ? ` · and ${low.length - 4} more` : ""),
      module: "Pharmacy",
      href: "/pharmacy?show=low",
    });
  }
  const exp = (expiring.data ?? []) as unknown as {
    batch_no: string;
    expiry_date: string;
    quantity_on_hand: number;
    drug: { name: string; strength: string | null };
  }[];
  if (exp.length) {
    attention.push({
      id: "expiring",
      tone: exp.some((b) => b.expiry_date <= today) ? "warning" : "info",
      title: `${exp.length} batch${exp.length === 1 ? "" : "es"} expired or expiring within 30 days`,
      detail: exp
        .slice(0, 3)
        .map(
          (b) =>
            `${b.drug.name}${b.drug.strength ? ` ${b.drug.strength}` : ""} (batch ${b.batch_no}, ${b.quantity_on_hand} left)`,
        )
        .join(" · "),
      module: "Pharmacy",
      href: "/pharmacy?show=expiring",
    });
  }
  const unclaimedRows = (unclaimed.data ?? []) as { total: number | null; hmo_name: string | null }[];
  if (unclaimedRows.length) {
    const sum = unclaimedRows.reduce((t, r) => t + Number(r.total ?? 0), 0);
    const hmos = new Set(unclaimedRows.map((r) => r.hmo_name)).size;
    attention.push({
      id: "claims",
      tone: "info",
      title: "HMO bills from earlier months not yet claimed",
      detail: `${unclaimedRows.length} bills across ${hmos} HMO${hmos === 1 ? "" : "s"}, worth ₦${sum.toLocaleString("en-NG")}`,
      module: "Billing",
      href: "/billing/claims",
    });
  }

  return {
    today,
    registeredToday: registered.count ?? 0,
    lab: { toCollect: labCount("ordered"), inProgress: labCount("collected"), toRelease: labCount("resulted") },
    owingToday: {
      count: owingToday.data?.length ?? 0,
      amount: (owingToday.data ?? []).reduce((t, r) => t + Number(r.balance ?? 0), 0),
    },
    outstanding: (outstanding.data ?? []).reduce((t, r) => t + Number(r.balance ?? 0), 0),
    payments,
    wards: board.map((w) => ({
      name: w.name,
      beds: w.beds.length,
      occupied: w.beds.filter((b) => b.admission).length,
    })),
    attention,
  };
}
export type TodayData = Awaited<ReturnType<typeof getToday>>;
