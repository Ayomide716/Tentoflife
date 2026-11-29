"use client";

import * as React from "react";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { approveAccess, declineAccess } from "@/lib/actions/staff";
import { formatDateTime } from "@/lib/format";
import { ROLE_LABEL, ROLES } from "@/lib/roles";
import type { AccessRequest } from "@/lib/staff";

/** Accounts people created themselves, waiting for an administrator to approve them and choose a role. */
export function AccessRequests({ requests }: { requests: AccessRequest[] }) {
  if (!requests.length) return null;
  return (
    <section aria-labelledby="requests" className="mb-8">
      <h2 id="requests" className="mb-3 flex items-center gap-2 text-[0.9375rem] font-semibold">
        Waiting for approval
        <span className="rounded-full bg-warning-soft px-2 py-0.5 tabular text-xs font-medium text-warning-ink">
          {requests.length}
        </span>
      </h2>
      <ul className="divide-y overflow-hidden rounded-lg border border-brand-yellow/60 bg-card">
        {requests.map((r) => (
          <RequestRow key={r.userId} r={r} />
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        Only approve people you know work at Tent of Life. Check the role: it decides what they can see and do.
      </p>
    </section>
  );
}

function RequestRow({ r }: { r: AccessRequest }) {
  const [role, setRole] = React.useState<string>(r.requestedRole ?? "");
  const [pending, start] = React.useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    start(async () => {
      const res = await fn().catch(() => null);
      if (!res) return void toast.error("Couldn't reach the server. Try again.");
      if (!res.ok) return void toast.error(res.error ?? "Something went wrong.");
      toast.success(msg);
    });
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
      <div className="min-w-0 flex-1">
        <div className="font-medium">{r.fullName}</div>
        <div className="truncate text-[0.8125rem] text-muted-foreground">
          {r.email} · signed up {formatDateTime(r.createdAt)}
          {r.requestedRole ? ` · says they're ${ROLE_LABEL[r.requestedRole].toLowerCase()}` : ""}
        </div>
      </div>
      <Select value={role} onValueChange={setRole}>
        <SelectTrigger className="w-40" aria-label={`Role for ${r.fullName}`}>
          <SelectValue placeholder="Choose role" />
        </SelectTrigger>
        <SelectContent>
          {ROLES.map((x) => (
            <SelectItem key={x.value} value={x.value}>
              {x.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1 text-muted-foreground"
          disabled={pending}
          onClick={() => run(() => declineAccess(r.userId), `${r.fullName} declined`)}
        >
          <X className="size-3.5" />
          Decline
        </Button>
        <Button
          size="sm"
          className="gap-1.5"
          disabled={pending || !role}
          onClick={() =>
            run(
              () => approveAccess(r.userId, role),
              `${r.fullName} can now sign in as ${ROLE_LABEL[role as keyof typeof ROLE_LABEL]}`,
            )
          }
        >
          {pending ? <Loader2 className="animate-spin" /> : <Check />}
          Approve
        </Button>
      </div>
    </li>
  );
}
