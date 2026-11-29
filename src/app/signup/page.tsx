import Link from "next/link";
import { BrandMark } from "@/components/shell/brand-mark";
import { SignUpForm } from "./signup-form";

export const metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-sidebar px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandMark className="size-10" />
          <h1 className="mt-4 text-xl font-semibold tracking-[-0.015em]">Create your Tent of Life account</h1>
          <p className="mt-1 text-muted-foreground">
            For Tent of Life staff. An administrator approves your account before you can see any records.
          </p>
        </div>
        <div className="rounded-lg border bg-card p-5 shadow-float sm:p-6">
          <SignUpForm />
        </div>
        <p className="mt-6 text-center text-[0.8125rem] text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
