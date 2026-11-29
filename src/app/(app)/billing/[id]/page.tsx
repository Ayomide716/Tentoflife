import { Suspense } from "react";
import { notFound } from "next/navigation";
import { InvoiceView } from "@/components/billing/invoice-view";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { getInvoice, listServices } from "@/lib/billing";
import { permissionsFor } from "@/lib/permissions";

export const metadata = { title: "Bill" };

async function Bill({ params }: { params: PageProps<"/billing/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [staff, data, services] = await Promise.all([requireStaff(), getInvoice(id), listServices()]);
  if (!data) notFound();
  return <InvoiceView {...data} services={services} can={permissionsFor(staff.role)} />;
}

export default function BillPage(props: PageProps<"/billing/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton label="Loading bill" />}>
      <Bill params={props.params} />
    </Suspense>
  );
}
