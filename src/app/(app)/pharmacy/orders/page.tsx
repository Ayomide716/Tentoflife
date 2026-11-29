import { Suspense } from "react";
import { OrdersView } from "@/components/purchasing/orders-view";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { listStock } from "@/lib/pharmacy";
import { listPurchaseOrders, listSuppliers } from "@/lib/purchasing";

export const metadata = { title: "Purchase orders" };

async function Orders({ searchParams }: { searchParams: PageProps<"/pharmacy/orders">["searchParams"] }) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "open";
  const [staff, orders, suppliers, stock] = await Promise.all([
    requireStaff(),
    listPurchaseOrders(status),
    listSuppliers(),
    listStock(),
  ]);
  return (
    <OrdersView
      orders={orders}
      status={status}
      suppliers={suppliers}
      stock={stock}
      canManage={can(staff.role, "purchasing")}
      openNew={sp.new === "1"}
    />
  );
}

export default function OrdersPage(props: PageProps<"/pharmacy/orders">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Orders searchParams={props.searchParams} />
    </Suspense>
  );
}
