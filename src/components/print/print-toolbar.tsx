"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** On-screen controls for a printable page. Hidden when printing. */
export function PrintToolbar({ sizes = true }: { sizes?: boolean }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const size = params.get("size") === "thermal" ? "thermal" : "a4";
  const hrefFor = (s: string) => {
    const next = new URLSearchParams(params.toString());
    next.set("size", s);
    return `${pathname}?${next.toString()}`;
  };
  return (
    <div className="sticky top-0 z-10 mb-6 flex items-center gap-2 border-b bg-background/95 px-4 py-3 backdrop-blur print:hidden">
      {sizes ? (
        <div className="flex rounded-md border p-0.5 text-[0.8125rem]">
          {[
            { s: "a4", label: "A4" },
            { s: "thermal", label: "80 mm receipt" },
          ].map((o) => (
            <Link
              key={o.s}
              href={hrefFor(o.s)}
              replace
              className={cn(
                "rounded px-2.5 py-1 font-medium",
                size === o.s ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {o.label}
            </Link>
          ))}
        </div>
      ) : null}
      <Button className="ml-auto h-9 gap-1.5" onClick={() => window.print()}>
        <Printer />
        Print
      </Button>
    </div>
  );
}
