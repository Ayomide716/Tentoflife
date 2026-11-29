/** Normalise a Nigerian mobile number to 11 digits (08031234567), or null if it isn't one. */
export function normalisePhone(input: string): string | null {
  let d = input.replace(/\D/g, "");
  if (d.startsWith("234")) d = `0${d.slice(3)}`;
  return /^0[789][01]\d{8}$/.test(d) ? d : null;
}

/** 08031234567 → "0803 123 4567" */
export function formatPhone(d: string | null | undefined) {
  if (!d) return null;
  return d.length === 11 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : d;
}

/** 08031234567 → "2348031234567" for tel: and wa.me links. */
export function intlPhone(d: string) {
  return `234${d.replace(/^0/, "")}`;
}
