import { Suspense } from "react";
import { ClaimsView } from "@/components/billing/claims-view";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { hmoInvoices } from "@/lib/billing";
import { lagosDate } from "@/lib/format";
import { listHmos } from "@/lib/patients";
import { can } from "@/lib/permissions";

export const metadata = { title: "HMO claims" };

async function Claims({ searchParams }: { searchParams: PageProps<"/billing/claims">["searchParams"] }) {
  const sp = await searchParams;
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : lagosDate().slice(0, 7);
  const hmoId = typeof sp.hmo === "string" && sp.hmo ? Number(sp.hmo) : null;
  const [staff, hmos, invoices] = await Promise.all([requireStaff(), listHmos(), hmoInvoices(hmoId, month)]);
  return (
    <ClaimsView
      hmos={hmos}
      invoices={invoices}
      month={month}
      hmoId={hmoId}
      canManage={can(staff.role, "manageClaims")}
    />
  );
}

export default function ClaimsPage(props: PageProps<"/billing/claims">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Claims searchParams={props.searchParams} />
    </Suspense>
  );
}
