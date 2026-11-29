import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BrandMark } from "@/components/shell/brand-mark";
import { getClaims, mustChangePassword } from "@/lib/auth";
import { SetPasswordForm } from "./set-password-form";

export const metadata = { title: "Choose a password" };

async function Content() {
  const claims = await getClaims();
  if (!claims) redirect("/login");
  const firstTime = mustChangePassword(claims);
  return (
    <>
      <div className="mb-8 flex flex-col items-center text-center">
        <BrandMark className="size-10" />
        <h1 className="mt-4 text-xl font-semibold tracking-[-0.015em]">
          {firstTime ? "Choose your own password" : "Change your password"}
        </h1>
        <p className="mt-1 text-muted-foreground">
          {firstTime
            ? "You signed in with a temporary password. Replace it with one only you know."
            : `Signed in as ${typeof claims.email === "string" ? claims.email : "you"}.`}
        </p>
      </div>
      <div className="rounded-lg border bg-card p-5 shadow-float sm:p-6">
        <SetPasswordForm canCancel={!firstTime} />
      </div>
    </>
  );
}

export default function SetPasswordPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-sidebar px-4 py-12">
      <div className="w-full max-w-sm">
        <Suspense>
          <Content />
        </Suspense>
      </div>
    </main>
  );
}
