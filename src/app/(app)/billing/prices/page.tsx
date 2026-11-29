import { Suspense } from "react";
import { PricesView } from "@/components/billing/prices-view";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { listServices } from "@/lib/billing";
import { can } from "@/lib/permissions";

export const metadata = { title: "Price list" };

async function Prices() {
  const [staff, services] = await Promise.all([requireStaff(), listServices(true)]);
  return <PricesView services={services} canEdit={can(staff.role, "editPrices")} />;
}

export default function PricesPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Prices />
    </Suspense>
  );
}
