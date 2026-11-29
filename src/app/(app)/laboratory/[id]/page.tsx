import { Suspense } from "react";
import { notFound } from "next/navigation";
import { OrderView } from "@/components/lab/order-view";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { getLabOrder } from "@/lib/lab";
import { permissionsFor } from "@/lib/permissions";

export const metadata = { title: "Lab order" };

async function Order({ params }: { params: PageProps<"/laboratory/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [staff, order] = await Promise.all([requireStaff(), getLabOrder(id)]);
  if (!order) notFound();
  return <OrderView order={order} can={permissionsFor(staff.role)} />;
}

export default function LabOrderPage(props: PageProps<"/laboratory/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton label="Loading order" />}>
      <Order params={props.params} />
    </Suspense>
  );
}
