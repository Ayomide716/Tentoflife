import { Suspense } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/shell/brand-mark";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-sidebar px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandMark className="size-10" />
          <h1 className="mt-4 text-xl font-semibold tracking-[-0.015em]">Sign in to Tent of Life</h1>
          <p className="mt-1 text-muted-foreground">Sign in with your email and password.</p>
        </div>
        <div className="rounded-lg border bg-card p-5 shadow-float sm:p-6">
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-6 text-center text-[0.8125rem] text-muted-foreground">
          New to Tent of Life?{" "}
          <Link href="/signup" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
          <span className="mt-1 block">Forgot your password? Ask an administrator to reset it.</span>
        </p>
      </div>
    </main>
  );
}
