import { Suspense } from "react";
import { BillsView } from "@/components/billing/bills-view";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { listInvoices, listServices } from "@/lib/billing";
import { can } from "@/lib/permissions";
import { pickedPatientFromMrn } from "@/lib/picked-patient";

export const metadata = { title: "Billing" };

async function Bills({ searchParams }: { searchParams: PageProps<"/billing">["searchParams"] }) {
  const sp = await searchParams;
  const show = typeof sp.show === "string" ? sp.show : "owing";
  const [staff, invoices, services, patient] = await Promise.all([
    requireStaff(),
    listInvoices({ status: show }),
    listServices(),
    pickedPatientFromMrn(typeof sp.patient === "string" ? sp.patient : null),
  ]);
  return (
    <BillsView
      invoices={invoices}
      services={services}
      show={show}
      canCreate={can(staff.role, "createBills")}
      openNew={sp.new === "1"}
      initialPatient={patient}
    />
  );
}

export default function BillingPage(props: PageProps<"/billing">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Bills searchParams={props.searchParams} />
    </Suspense>
  );
}
