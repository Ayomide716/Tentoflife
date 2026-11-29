"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Secondary navigation inside a module (Bills · HMO claims · End of day · Price list). */
type Tab = { href: string; label: string; exact?: boolean };

export function ModuleTabs({ tabs }: { tabs: Tab[] }) {
  // usePathname is request data on dynamic routes, so the active state streams in.
  return (
    <React.Suspense fallback={<Tabs tabs={tabs} pathname={null} />}>
      <ActiveTabs tabs={tabs} />
    </React.Suspense>
  );
}

function ActiveTabs({ tabs }: { tabs: Tab[] }) {
  return <Tabs tabs={tabs} pathname={usePathname()} />;
}

function Tabs({ tabs, pathname }: { tabs: Tab[]; pathname: string | null }) {
  return (
    <nav aria-label="Sections" className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b px-1">
      {tabs.map((t) => {
        const active =
          !!pathname && (t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(`${t.href}/`));
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-[0.8125rem] font-medium transition-colors",
              active
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
