"use client";

import * as React from "react";
import { KeyRound, Loader2, MoreHorizontal, Plus, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { changeStaffRole, resetStaffPassword, setStaffActive, type Credentials } from "@/lib/actions/staff";
import { formatRelativeDay } from "@/lib/format";
import { ROLE_LABEL, ROLES } from "@/lib/roles";
import type { AccessRequest, StaffMember } from "@/lib/staff";
import { cn } from "@/lib/utils";
import { AccessRequests } from "./access-requests";
import { AddStaffSheet } from "./add-staff-sheet";
import { CredentialsDialog } from "./credentials-dialog";

export function StaffView({
  staff,
  currentUserId,
  requests,
}: {
  staff: StaffMember[];
  currentUserId: string;
  requests: AccessRequest[];
}) {
  const [adding, setAdding] = React.useState(false);
  const [credentials, setCredentials] = React.useState<{ creds: Credentials; reason: "new" | "reset" } | null>(null);
  const [confirm, setConfirm] = React.useState<{ kind: "deactivate" | "reset"; member: StaffMember } | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [, startTransition] = React.useTransition();
  const [now] = React.useState(() => new Date());

  const active = staff.filter((s) => s.active).length;

  const run = (id: string, fn: () => Promise<{ ok: boolean; error?: string }>, success: string) => {
    setBusyId(id);
    startTransition(async () => {
      const result = await fn().catch(() => ({ ok: false, error: "Couldn't reach the server. Try again." }));
      setBusyId(null);
      if (result.ok) toast.success(success);
      else toast.error(result.error ?? "Something went wrong.");
    });
  };

  const doReset = (member: StaffMember) => {
    setBusyId(member.id);
    startTransition(async () => {
      const result = await resetStaffPassword(member.id).catch(() => null);
      setBusyId(null);
      setConfirm(null);
      if (!result) {
        toast.error("Couldn't reach the server. Try again.");
      } else if (!result.ok) {
        toast.error(result.error);
      } else {
        setCredentials({ creds: result.data, reason: "reset" });
      }
    });
  };

  return (
    <>
      <PageHeader
        title="Staff"
        description={
          <span className="tabular">
            {active} active{staff.length > active ? ` · ${staff.length - active} deactivated` : ""}
          </span>
        }
        actions={
          <Button onClick={() => setAdding(true)} className="h-9 gap-1.5">
            <Plus />
            Add staff member
          </Button>
        }
      />

      <AccessRequests requests={requests} />

      <div className="overflow-clip rounded-lg border bg-card">
        <table className="w-full table-fixed text-left">
          <caption className="sr-only">Staff with a login</caption>
          <thead className="sticky top-14 z-10 bg-card text-xs text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="py-2.5 pr-3 pl-4 font-medium sm:pl-5">
                Name
              </th>
              <th scope="col" className="hidden w-[10rem] px-3 py-2.5 font-medium md:table-cell">
                Role
              </th>
              <th scope="col" className="hidden w-[11rem] px-3 py-2.5 font-medium lg:table-cell">
                Last signed in
              </th>
              <th scope="col" className="w-[8.5rem] px-3 py-2.5 font-medium sm:w-[10rem]">
                Status
              </th>
              <th scope="col" className="w-12 py-2.5 pr-3 sm:pr-4">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {staff.map((s) => {
              const isMe = s.id === currentUserId;
              return (
                <tr key={s.id} className={cn(!s.active && "text-muted-foreground")}>
                  <td className="py-2.5 pr-3 pl-4 sm:pl-5">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={cn("truncate font-medium", s.active && "text-foreground")}>{s.fullName}</span>
                      {isMe ? (
                        <span className="shrink-0 rounded bg-muted px-1.5 py-px text-xs font-medium text-muted-foreground">
                          You
                        </span>
                      ) : null}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {s.email}
                      <span className="md:hidden"> · {ROLE_LABEL[s.role]}</span>
                    </div>
                  </td>
                  <td className="hidden px-3 py-2.5 md:table-cell">{ROLE_LABEL[s.role]}</td>
                  <td className="hidden px-3 py-2.5 tabular text-muted-foreground lg:table-cell">
                    {s.lastSignInAt ? formatRelativeDay(s.lastSignInAt, now) : "Never"}
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusChip member={s} />
                  </td>
                  <td className="py-2.5 pr-3 text-right sm:pr-4">
                    {isMe ? null : (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground"
                            aria-label={`Actions for ${s.fullName}`}
                            disabled={busyId === s.id}
                          >
                            {busyId === s.id ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuLabel className="truncate font-normal text-muted-foreground">
                            {s.fullName}
                          </DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuSub>
                            <DropdownMenuSubTrigger disabled={!s.active}>Change role</DropdownMenuSubTrigger>
                            <DropdownMenuSubContent className="w-48">
                              <DropdownMenuRadioGroup
                                value={s.role}
                                onValueChange={(role) =>
                                  role !== s.role &&
                                  run(
                                    s.id,
                                    () => changeStaffRole(s.id, role),
                                    `${s.fullName} is now ${ROLE_LABEL[role as StaffMember["role"]]}`,
                                  )
                                }
                              >
                                {ROLES.map((r) => (
                                  <DropdownMenuRadioItem key={r.value} value={r.value}>
                                    {r.label}
                                  </DropdownMenuRadioItem>
                                ))}
                              </DropdownMenuRadioGroup>
                            </DropdownMenuSubContent>
                          </DropdownMenuSub>
                          <DropdownMenuItem
                            disabled={!s.active}
                            onSelect={() => setConfirm({ kind: "reset", member: s })}
                          >
                            <KeyRound />
                            Reset password
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          {s.active ? (
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => setConfirm({ kind: "deactivate", member: s })}
                            >
                              <UserX />
                              Deactivate
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onSelect={() =>
                                run(s.id, () => setStaffActive(s.id, true), `${s.fullName} can sign in again`)
                              }
                            >
                              <UserCheck />
                              Reactivate
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 max-w-2xl text-xs text-muted-foreground">
        Deactivated staff can&apos;t sign in or see any records, but their history stays in the audit log. Records are
        never deleted.
      </p>

      <AddStaffSheet
        open={adding}
        onOpenChange={setAdding}
        onCreated={(creds) => {
          setAdding(false);
          setCredentials({ creds, reason: "new" });
        }}
      />

      <CredentialsDialog
        credentials={credentials?.creds ?? null}
        reason={credentials?.reason ?? "new"}
        onClose={() => setCredentials(null)}
      />

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent className="sm:max-w-md">
          {confirm?.kind === "deactivate" ? (
            <>
              <DialogHeader>
                <DialogTitle>Deactivate {confirm.member.fullName}?</DialogTitle>
                <DialogDescription>
                  They lose access straight away: they can&apos;t sign in or see any patient records. You can reactivate
                  them later.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setConfirm(null)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    const m = confirm.member;
                    setConfirm(null);
                    run(m.id, () => setStaffActive(m.id, false), `${m.fullName} has been deactivated`);
                  }}
                >
                  Deactivate
                </Button>
              </DialogFooter>
            </>
          ) : confirm?.kind === "reset" ? (
            <>
              <DialogHeader>
                <DialogTitle>Reset {confirm.member.fullName}&apos;s password?</DialogTitle>
                <DialogDescription>
                  Their current password stops working straight away. You&apos;ll get a temporary password to give them,
                  and they&apos;ll choose a new one when they sign in.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setConfirm(null)}>
                  Cancel
                </Button>
                <Button onClick={() => doReset(confirm.member)} disabled={busyId === confirm.member.id}>
                  {busyId === confirm.member.id ? <Loader2 className="animate-spin" /> : null}
                  Reset password
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function StatusChip({ member }: { member: StaffMember }) {
  if (!member.active)
    return (
      <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
        Deactivated
      </span>
    );
  if (member.awaitingFirstSignIn)
    return (
      <span className="inline-flex rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium whitespace-nowrap text-warning-ink">
        Awaiting first sign-in
      </span>
    );
  return (
    <span className="inline-flex rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
      Active
    </span>
  );
}
