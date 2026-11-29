import { lagosDate } from "@/lib/format";

const ymd = /^\d{4}-\d{2}-\d{2}$/;

/** A from/to period from search params, defaulting to this month so far (Lagos time). */
export function periodFrom(sp: Record<string, string | string[] | undefined>) {
  const today = lagosDate();
  let from = typeof sp.from === "string" && ymd.test(sp.from) ? sp.from : `${today.slice(0, 7)}-01`;
  const to = typeof sp.to === "string" && ymd.test(sp.to) ? sp.to : today;
  if (from > to) from = to;
  return { from, to, today };
}
