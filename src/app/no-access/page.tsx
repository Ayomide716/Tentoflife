import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/shell/brand-mark";
import { signOut } from "@/lib/actions/auth";

export const metadata = { title: "No access" };

export default function NoAccessPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <BrandMark className="size-10" />
      <h1 className="mt-4 text-xl font-semibold">Your account isn&apos;t set up yet</h1>
      <p className="mt-1 max-w-sm text-muted-foreground">
        You&apos;re signed in, but you don&apos;t have a staff role, or your access has been turned off. Ask an
        administrator to add you.
      </p>
      <form action={signOut} className="mt-6">
        <Button variant="outline">Sign out</Button>
      </form>
    </main>
  );
}
