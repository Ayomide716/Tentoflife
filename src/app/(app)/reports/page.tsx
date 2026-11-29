import { Suspense } from "react";
import { PageContainer } from "@/components/page-header";
import { ReportView } from "@/components/reports/report-view";
import { AdminOnly } from "@/components/settings/admin-only";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { lagosDate } from "@/lib/format";
import { can } from "@/lib/permissions";
import { getReport } from "@/lib/reports";

export const metadata = { title: "Reports" };

const ymd = /^\d{4}-\d{2}-\d{2}$/;

async function Reports({ searchParams }: { searchParams: PageProps<"/reports">["searchParams"] }) {
  const staff = await requireStaff();
  if (!can(staff.role, "reports")) return <AdminOnly title="Reports" what="see reports (accountants can too)" />;
  const sp = await searchParams;
  const today = lagosDate();
  const from = typeof sp.from === "string" && ymd.test(sp.from) ? sp.from : `${today.slice(0, 7)}-01`;
  const to = typeof sp.to === "string" && ymd.test(sp.to) ? sp.to : today;
  const report = await getReport(from, to);
  return (
    <ReportView
      report={"error" in report ? null : report}
      error={"error" in report ? report.error : null}
      from={from}
      to={to}
      today={today}
    />
  );
}

export default function ReportsPage(props: PageProps<"/reports">) {
  return (
    <PageContainer>
      <Suspense fallback={<TableSkeleton label="Building report" />}>
        <Reports searchParams={props.searchParams} />
      </Suspense>
    </PageContainer>
  );
}
