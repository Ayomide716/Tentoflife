/** Same rules as enter_lab_results() in the database, for a live preview while typing. */
export type FlagTest = {
  result_type: "numeric" | "choice" | "text";
  ref_low: number | null;
  ref_high: number | null;
  critical_low: number | null;
  critical_high: number | null;
  abnormal_choices: string[] | null;
};

export function previewFlag(t: FlagTest, value: string, textAbnormal = false) {
  const v = value.trim();
  if (!v) return null;
  if (t.result_type === "numeric") {
    const n = Number(v.replace(/,/g, ""));
    if (Number.isNaN(n)) return "invalid";
    if ((t.critical_low !== null && n < t.critical_low) || (t.critical_high !== null && n > t.critical_high))
      return "critical";
    if (t.ref_low !== null && n < t.ref_low) return "low";
    if (t.ref_high !== null && n > t.ref_high) return "high";
    return "normal";
  }
  if (t.result_type === "choice") return (t.abnormal_choices ?? []).includes(v) ? "abnormal" : "normal";
  return textAbnormal ? "abnormal" : "normal";
}
