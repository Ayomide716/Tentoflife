import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/page-header";
import { TableSkeleton } from "@/components/table-skeleton";
import { AdmissionView } from "@/components/wards/admission-view";
import { requireStaff } from "@/lib/auth";
import { getInvoice } from "@/lib/billing";
import { can } from "@/lib/permissions";
import { getAdmission, getBoard } from "@/lib/wards";

export const metadata = { title: "Admission" };

async function Admission({ params }: { params: PageProps<"/wards/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [staff, admission, board] = await Promise.all([requireStaff(), getAdmission(id), getBoard()]);
  if (!admission) notFound();
  const bill = admission.invoiceId ? await getInvoice(admission.invoiceId) : null;
  return (
    <AdmissionView
      admission={admission}
      wards={board}
      bill={bill ? { total: bill.invoice.total, paid: bill.invoice.paid, balance: bill.invoice.balance } : null}
      now={new Date().toISOString()}
      canCare={can(staff.role, "wards")}
    />
  );
}

export default function AdmissionPage(props: PageProps<"/wards/[id]">) {
  return (
    <PageContainer>
      <Suspense fallback={<TableSkeleton label="Loading admission" />}>
        <Admission params={props.params} />
      </Suspense>
    </PageContainer>
  );
}
