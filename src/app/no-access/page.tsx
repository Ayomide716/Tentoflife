import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Clock } from "lucide-react";
import { BrandMark } from "@/components/shell/brand-mark";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/actions/auth";
import { getClaims } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Waiting for approval" };

async function Status() {
  const claims = await getClaims();
  if (!claims) redirect("/login");
  const supabase = await createClient();
  const [{ data: request }, { data: staff }] = await Promise.all([
    supabase
      .from("access_requests")
      .select("full_name, requested_role, status, created_at")
      .eq("user_id", claims.sub)
      .maybeSingle(),
    supabase.from("staff").select("active").eq("id", claims.sub).maybeSingle(),
  ]);
  if (staff?.active) redirect("/");

  const pending = request?.status === "pending";
  return (
    <>
      <BrandMark className="size-10" />
      <h1 className="mt-4 text-xl font-semibold">
        {pending
          ? "Your account is waiting for approval"
          : request?.status === "declined"
            ? "Your account wasn't approved"
            : "Your account isn't set up yet"}
      </h1>
      <p className="mt-1 max-w-sm text-muted-foreground">
        {pending
          ? `Thanks, ${request.full_name.split(" ")[0]}. An administrator will check your account${request.requested_role ? ` as ${ROLE_LABEL[request.requested_role].toLowerCase()}` : ""} and give you access. Tell them you've signed up, then come back here.`
          : request?.status === "declined"
            ? "An administrator declined this account. If you think that's a mistake, speak to them."
            : "You're signed in, but you don't have a staff role, or your access has been turned off. Ask an administrator to add you."}
      </p>
      {pending ? (
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-[0.8125rem] font-medium text-warning-ink">
          <Clock className="size-3.5" />
          Waiting for an administrator
        </p>
      ) : null}
      <div className="mt-6 flex gap-2">
        {pending ? (
          <Button asChild>
            <Link href="/">Check again</Link>
          </Button>
        ) : null}
        <form action={signOut}>
          <Button variant="outline">Sign out</Button>
        </form>
      </div>
    </>
  );
}

export default function NoAccessPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <Suspense>
        <Status />
      </Suspense>
    </main>
  );
}
