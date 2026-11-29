import { Suspense } from "react";
import { DayView } from "@/components/billing/day-view";
import { TableSkeleton } from "@/components/table-skeleton";
import { paymentsForDay } from "@/lib/billing";
import { lagosDate } from "@/lib/format";

export const metadata = { title: "End of day" };

async function Day({ searchParams }: { searchParams: PageProps<"/billing/day">["searchParams"] }) {
  const sp = await searchParams;
  const date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : lagosDate();
  const payments = await paymentsForDay(date);
  return <DayView date={date} payments={payments} />;
}

export default function DayPage(props: PageProps<"/billing/day">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Day searchParams={props.searchParams} />
    </Suspense>
  );
}
