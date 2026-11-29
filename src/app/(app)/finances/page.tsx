import { Suspense } from "react";
import { FinanceOverview } from "@/components/finances/finance-overview";
import { NoFinanceAccess } from "@/components/finances/no-finance-access";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { getFinanceSummary } from "@/lib/finances";
import { periodFrom } from "@/lib/period";
import { can } from "@/lib/permissions";

export const metadata = { title: "Finances" };

async function Overview({ searchParams }: { searchParams: PageProps<"/finances">["searchParams"] }) {
  const staff = await requireStaff();
  if (!can(staff.role, "finances"))
    return <NoFinanceAccess what="see profit and loss" expensesLink={can(staff.role, "recordExpenses")} />;
  const { from, to, today } = periodFrom(await searchParams);
  const summary = await getFinanceSummary(from, to);
  return (
    <FinanceOverview
      summary={"error" in summary ? null : summary}
      error={"error" in summary ? summary.error : null}
      from={from}
      to={to}
      today={today}
    />
  );
}

export default function FinancesPage(props: PageProps<"/finances">) {
  return (
    <Suspense fallback={<TableSkeleton label="Working out profit and loss" />}>
      <Overview searchParams={props.searchParams} />
    </Suspense>
  );
}
