import { Suspense } from "react";
import { io } from "next/cache";
import { PageContainer } from "@/components/page-header";
import { TodayView, TodaySkeleton } from "@/components/today/today-view";

export const metadata = { title: "Today" };

async function Today() {
  await io();
  return <TodayView now={new Date()} />;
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
