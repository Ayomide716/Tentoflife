"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { OfflineStatus } from "@/components/offline/offline-status";
import { BrandMark } from "./brand-mark";
import { useCommandMenu } from "./command-menu";

export function TopBar() {
  const { setOpen } = useCommandMenu();

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-4">
      <SidebarTrigger className="-ml-1 text-muted-foreground" />
      <Link href="/" aria-label="Tent of Life, Today" className="rounded-md md:hidden">
        <BrandMark className="size-6" />
      </Link>
      <Separator orientation="vertical" className="mr-1 hidden data-[orientation=vertical]:h-5 md:block" />

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border bg-muted/50 px-3 text-left text-muted-foreground transition-colors hover:border-input hover:bg-muted sm:max-w-md"
      >
        <Search className="size-4 shrink-0" />
        <span className="truncate">
          <span className="sm:hidden">Find a patient</span>
          <span className="hidden sm:inline">Find a patient by name, MRN or phone</span>
        </span>
        <Kbd className="ml-auto hidden sm:inline-flex">⌘K</Kbd>
      </button>

      <div className="ml-auto flex items-center gap-2">
        <OfflineStatus />
        <React.Suspense fallback={null}>
          <RegisterButton />
        </React.Suspense>
      </div>
    </header>
  );
}

/** Hidden on Patients, which has its own "Register patient" button. */
function RegisterButton() {
  const onPatients = usePathname().startsWith("/patients");
  if (onPatients) return null;
  return (
    <Button asChild size="sm" className="h-9 gap-1.5 px-3">
      <Link href="/patients?register=1">
        <Plus />
        <span className="hidden sm:inline">Register patient</span>
        <span className="sr-only sm:hidden">Register patient</span>
      </Link>
    </Button>
  );
}
