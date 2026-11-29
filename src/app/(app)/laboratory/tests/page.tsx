import { Suspense } from "react";
import { TestsView } from "@/components/lab/tests-view";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { listTests } from "@/lib/lab";
import { can } from "@/lib/permissions";

export const metadata = { title: "Lab tests" };

async function Tests() {
  const [staff, tests] = await Promise.all([requireStaff(), listTests(true)]);
  return <TestsView tests={tests} canEdit={can(staff.role, "labResults")} />;
}

export default function TestsPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Tests />
    </Suspense>
  );
}
