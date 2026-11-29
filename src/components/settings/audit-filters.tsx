"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function AuditFilters({
  table,
  action,
  date,
  tables,
}: {
  table: string;
  action: string;
  date: string;
  tables: [string, string][];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params.toString());
    if (v && v !== "all") next.set(k, v);
    else next.delete(k);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  return (
    <div className="mb-4 flex flex-wrap gap-3">
      <Select value={table || "all"} onValueChange={(v) => set("table", v)}>
        <SelectTrigger className="h-9 w-48" aria-label="Record type">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All records</SelectItem>
          {tables.map(([k, l]) => (
            <SelectItem key={k} value={k}>
              {l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={action || "all"} onValueChange={(v) => set("action", v)}>
        <SelectTrigger className="h-9 w-40" aria-label="Action">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All actions</SelectItem>
          <SelectItem value="VIEW">Viewed</SelectItem>
          <SelectItem value="INSERT">Created</SelectItem>
          <SelectItem value="UPDATE">Changed</SelectItem>
          <SelectItem value="DELETE">Deleted</SelectItem>
        </SelectContent>
      </Select>
      <Input
        type="date"
        value={date}
        onChange={(e) => set("date", e.target.value)}
        className="h-9 w-44"
        aria-label="Day"
      />
    </div>
  );
}
