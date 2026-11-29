/** Turns a Supabase/Postgres error into a message for staff. Our own database functions raise readable messages. */
export function friendlyError(error: { code?: string; message?: string } | null | undefined, fallback?: string) {
  if (!error) return fallback ?? "Something went wrong. Try again.";
  if (error.code === "P0001" || error.code === "P0002" || error.code === "42501") {
    return (error.message ?? "").replace(/^ERROR:\s*/, "");
  }
  if (error.code === "23505") return "That already exists.";
  if (error.code === "23514" || error.code === "22P02")
    return "Some of the details aren't valid. Check them and try again.";
  return fallback ?? "Something went wrong. Check your connection and try again.";
}

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };
