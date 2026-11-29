import { Suspense } from "react";
import { ConsultationsView } from "@/components/consultations/consultations-view";
import { PageContainer } from "@/components/page-header";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { listServices } from "@/lib/billing";
import { listConsultations } from "@/lib/consultations";
import { can } from "@/lib/permissions";
import { pickedPatientFromMrn } from "@/lib/picked-patient";

export const metadata = { title: "Consultations" };

async function List({ searchParams }: { searchParams: PageProps<"/consultations">["searchParams"] }) {
  const sp = await searchParams;
  const status = sp.status === "closed" || sp.status === "all" ? sp.status : "open";
  const [staff, rows, services, patient] = await Promise.all([
    requireStaff(),
    listConsultations({ status, limit: status === "open" ? 300 : 150 }),
    listServices(),
    pickedPatientFromMrn(typeof sp.patient === "string" ? sp.patient : null),
  ]);
  return (
    <ConsultationsView
      rows={rows}
      status={status}
      services={services.filter((s) => s.category === "consultation")}
      canStart={can(staff.role, "consult")}
      openNew={sp.new === "1"}
      initialPatient={patient}
    />
  );
}

export default function ConsultationsPage(props: PageProps<"/consultations">) {
  return (
    <PageContainer>
      <Suspense fallback={<TableSkeleton />}>
        <List searchParams={props.searchParams} />
      </Suspense>
    </PageContainer>
  );
}
