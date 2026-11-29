import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { StaffView } from "@/components/staff/staff-view";
import { Skeleton } from "@/components/ui/skeleton";
import { requireStaff } from "@/lib/auth";
import { listAccessRequests, listStaff } from "@/lib/staff";

export const metadata = { title: "Staff" };

async function Staff() {
  const [me, staff, requests] = await Promise.all([requireStaff(), listStaff(), listAccessRequests()]);
  if (!staff) {
    return (
      <>
        <PageHeader title="Staff" />
        <div className="max-w-xl rounded-lg border bg-card p-5 sm:p-6">
          <p className="font-medium">Only administrators can manage staff</p>
          <p className="mt-1 text-muted-foreground">
            To add someone, change a role or reset a password, ask one of Tent of Life&apos;s administrators.
          </p>
        </div>
      </>
    );
  }
  return <StaffView staff={staff} currentUserId={me.id} requests={requests} />;
}

export default function StaffPage() {
  return (
    <Suspense
      fallback={
        <div aria-busy="true" aria-label="Loading staff">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="mt-8 h-80 w-full" />
        </div>
      }
    >
      <Staff />
    </Suspense>
  );
}
