"use client";

import Link from "next/link";
import { CloudOff, RefreshCw } from "lucide-react";
import { useOffline } from "./offline-provider";

/** Shown in the top bar: offline state, and entries waiting to be sent. */
export function OfflineStatus() {
  const { online, pending, sync } = useOffline();
  if (online && pending === 0) return null;
  if (!online) {
    return (
      <Link
        href="/offline"
        className="flex h-8 items-center gap-1.5 rounded-full border border-brand-yellow bg-brand-yellow-soft px-3 text-xs font-medium text-brand-yellow-ink"
      >
        <CloudOff className="size-3.5" />
        Offline{pending ? ` · ${pending} waiting` : ""}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={() => void sync()}
      className="flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
    >
      <RefreshCw className="size-3.5" />
      {pending} waiting to save
    </button>
  );
}
