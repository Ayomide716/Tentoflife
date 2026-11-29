import { Suspense } from "react";
import { PageContainer } from "@/components/page-header";
import { TodaySkeleton, TodayView } from "@/components/today/today-view";
import { requireStaff } from "@/lib/auth";
import { getToday } from "@/lib/today";

export const metadata = { title: "Today" };

async function Today() {
  const [staff, data] = await Promise.all([requireStaff(), getToday()]);
  return <TodayView now={new Date()} firstName={staff.firstName} data={data} />;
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
