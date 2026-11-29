import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-sm text-muted-foreground">404</p>
      <h1 className="mt-2 text-xl font-semibold">This page doesn&apos;t exist</h1>
      <p className="mt-1 text-muted-foreground">Check the address, or go back to today&apos;s overview.</p>
      <Button asChild className="mt-6">
        <Link href="/">Back to Today</Link>
      </Button>
    </main>
  );
}
