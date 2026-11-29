import "server-only";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Named = { name: string; count?: number; quantity?: number; amount?: number; unit?: string };
export type Report = {
  period: { from: string; to: string; days: number };
  revenue: {
    total: number;
    count: number;
    by_method: Record<string, number>;
    by_source: Record<string, number>;
    by_day: { day: string; amount: number }[];
  };
  billed: {
    total: number;
    patient: number;
    by_hmo: { hmo: string; amount: number; bills: number }[];
    outstanding_now: number;
  };
  top_items: Named[];
  patients: { registered: number; seen: number; total: number };
  consultations: { count: number; top_diagnoses: { diagnosis: string; count: number }[] };
  lab: { orders: number; tests: number; critical: number; top_tests: Named[] };
  pharmacy: {
    dispensings: number;
    top_drugs: Named[];
    stock_value_cost: number;
    stock_value_selling: number;
    expired_value: number;
  };
  wards: {
    admissions: number;
    discharges: number;
    average_stay_days: number | null;
    bed_days_used: number;
    bed_days_available: number;
    outcomes: Record<string, number>;
  };
};

export async function getReport(from: string, to: string): Promise<Report | { error: string }> {
  await requireStaff();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("report_summary", { p_from: from, p_to: to });
  if (error)
    return {
      error: error.code === "42501" || error.code === "P0001" ? error.message : "Couldn't build the report. Try again.",
    };
  return data as unknown as Report;
}
