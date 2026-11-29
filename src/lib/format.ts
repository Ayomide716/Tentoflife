/** Tent of Life runs on West Africa Time. */
export const TZ = "Africa/Lagos";

const naira = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** ₦1,284,500 */
export function formatNaira(amount: number) {
  return naira.format(amount).replace("NGN", "₦").replace(/\s/g, "");
}

const dayFormat = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const longDay = new Intl.DateTimeFormat("en-NG", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: TZ,
});
const timeFormat = new Intl.DateTimeFormat("en-NG", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ });

export const formatDate = (iso: string) => dayFormat.format(new Date(iso));
export const formatLongDate = (d: Date) => longDay.format(d);
export const formatTime = (iso: string) => timeFormat.format(new Date(iso)).toLowerCase().replace(/\s/g, " ");

/** "Today", "Yesterday", "3 days ago", or a date. */
export function formatRelativeDay(iso: string, now: Date) {
  const a = new Date(iso);
  const days = Math.round(
    (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
      Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
      86_400_000,
  );
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return formatDate(iso);
}

export function ageFrom(dobIso: string, now: Date) {
  const dob = new Date(dobIso);
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return age;
}

export function greeting(now: Date) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: TZ }).format(now));
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const dateTimeFormat = new Intl.DateTimeFormat("en-NG", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: TZ,
});
/** "29 Nov, 2:15 pm" */
export const formatDateTime = (iso: string) =>
  dateTimeFormat.format(new Date(iso)).replace(/\s?(AM|PM)$/i, (m) => m.toLowerCase());

/** Today's date in Lagos as YYYY-MM-DD. */
export function lagosDate(d: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
}

/** Start and end of a Lagos calendar day, as ISO timestamps. */
export function lagosDayRange(ymd: string) {
  const start = new Date(`${ymd}T00:00:00+01:00`);
  const end = new Date(start.getTime() + 86_400_000);
  return { start: start.toISOString(), end: end.toISOString() };
}

/** Whole days since a timestamp, counting each started day (minimum 1). */
export function daysSince(iso: string, now: Date) {
  return Math.max(1, Math.ceil((now.getTime() - new Date(iso).getTime()) / 86_400_000));
}
