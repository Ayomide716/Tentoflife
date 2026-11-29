import { Suspense } from "react";
import { PageContainer, PageHeader } from "@/components/page-header";
import { StaffView } from "@/components/staff/staff-view";
import { Skeleton } from "@/components/ui/skeleton";
import { requireStaff } from "@/lib/auth";
import { listStaff } from "@/lib/staff";

export const metadata = { title: "Staff" };

async function Staff() {
  const [me, staff] = await Promise.all([requireStaff(), listStaff()]);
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
  return <StaffView staff={staff} currentUserId={me.id} />;
}

export default function StaffPage() {
  return (
    <PageContainer>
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
    </PageContainer>
  );
}
