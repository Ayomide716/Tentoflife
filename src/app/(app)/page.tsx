import { Suspense } from "react";
import { PageContainer } from "@/components/page-header";
import { TodayView, TodaySkeleton } from "@/components/today/today-view";
import { requireStaff } from "@/lib/auth";

export const metadata = { title: "Today" };

async function Today() {
  const staff = await requireStaff();
  return <TodayView now={new Date()} firstName={staff.firstName} />;
}

export default function TodayPage() {
  return (
    <PageContainer>
      <Suspense fallback={<TodaySkeleton />}>
        <Today />
      </Suspense>
    </PageContainer>
  );
}
