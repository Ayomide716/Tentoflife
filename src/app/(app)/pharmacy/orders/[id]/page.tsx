import { Suspense } from "react";
import { notFound } from "next/navigation";
import { OrderDetailView } from "@/components/purchasing/order-detail";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { lagosDate } from "@/lib/format";
import { can } from "@/lib/permissions";
import { getPurchaseOrder } from "@/lib/purchasing";

export const metadata = { title: "Purchase order" };

async function Order({ params }: { params: PageProps<"/pharmacy/orders/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [staff, po] = await Promise.all([requireStaff(), getPurchaseOrder(id)]);
  if (!po) notFound();
  return (
    <OrderDetailView
      po={po}
      today={lagosDate()}
      canManage={can(staff.role, "purchasing")}
      canReceive={can(staff.role, "pharmacy")}
    />
  );
}

export default function OrderPage(props: PageProps<"/pharmacy/orders/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton label="Loading order" />}>
      <Order params={props.params} />
    </Suspense>
  );
}
