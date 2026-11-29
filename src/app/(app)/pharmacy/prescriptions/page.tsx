import { Suspense } from "react";
import { PrescriptionQueue } from "@/components/pharmacy/prescription-queue";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { listPendingPrescriptions } from "@/lib/consultations";
import { can } from "@/lib/permissions";
import { listStock } from "@/lib/pharmacy";

export const metadata = { title: "Prescriptions" };

async function Queue() {
  const [staff, rxs, stock] = await Promise.all([requireStaff(), listPendingPrescriptions(), listStock()]);
  return <PrescriptionQueue prescriptions={rxs} stock={stock} canDispense={can(staff.role, "pharmacy")} />;
}

export default function PrescriptionsPage() {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Queue />
    </Suspense>
  );
}
