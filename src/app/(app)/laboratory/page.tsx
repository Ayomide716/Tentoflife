import { Suspense } from "react";
import { WorklistView } from "@/components/lab/worklist-view";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { listLabOrders, listTests } from "@/lib/lab";
import { can } from "@/lib/permissions";
import { pickedPatientFromMrn } from "@/lib/picked-patient";

export const metadata = { title: "Laboratory" };

const STATUSES = ["ordered", "collected", "resulted", "released", "all"];

async function Worklist({ searchParams }: { searchParams: PageProps<"/laboratory">["searchParams"] }) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" && STATUSES.includes(sp.status) ? sp.status : "ordered";
  const [staff, orders, pending, tests, patient] = await Promise.all([
    requireStaff(),
    listLabOrders({ status, limit: status === "released" || status === "all" ? 100 : 300 }),
    listLabOrders({ status: "resulted", limit: 300 }),
    listTests(),
    pickedPatientFromMrn(typeof sp.patient === "string" ? sp.patient : null),
  ]);
  return (
    <WorklistView
      orders={orders}
      status={status}
      tests={tests}
      criticalAwaiting={pending.filter((o) => o.critical > 0).length}
      canOrder={can(staff.role, "orderLab")}
      openNew={sp.new === "1"}
      initialPatient={patient}
    />
  );
}

export default function LabPage(props: PageProps<"/laboratory">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Worklist searchParams={props.searchParams} />
    </Suspense>
  );
}
