import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/page-header";
import { PatientRecordView } from "@/components/patients/patient-record";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { listInvoices } from "@/lib/billing";
import { listConsultations } from "@/lib/consultations";
import { listLabOrders } from "@/lib/lab";
import { getPatientByMrn, listHmos } from "@/lib/patients";
import { permissionsFor } from "@/lib/permissions";
import { listDispensations } from "@/lib/pharmacy";
import { listAdmissions } from "@/lib/wards";

export const metadata = { title: "Patient record" };

async function Record({ params }: { params: PageProps<"/patients/[mrn]">["params"] }) {
  const { mrn } = await params;
  const decoded = decodeURIComponent(mrn).toUpperCase();
  if (!/^TOL-\d{6}$/.test(decoded)) notFound();
  const [staff, patient, hmos] = await Promise.all([requireStaff(), getPatientByMrn(decoded), listHmos()]);
  if (!patient) notFound();
  const [invoices, labOrders, dispensations, admissions, consultations] = await Promise.all([
    listInvoices({ patientId: patient.id, status: "all", limit: 100 }),
    listLabOrders({ patientId: patient.id, limit: 50 }),
    listDispensations({ patientId: patient.id, limit: 50 }),
    listAdmissions(patient.id),
    listConsultations({ patientId: patient.id, limit: 30 }),
  ]);
  return (
    <PatientRecordView
      patient={patient}
      hmos={hmos}
      invoices={invoices}
      labOrders={labOrders}
      dispensations={dispensations}
      admissions={admissions}
      consultations={consultations}
      can={permissionsFor(staff.role)}
    />
  );
}

export default function PatientRecordPage(props: PageProps<"/patients/[mrn]">) {
  return (
    <PageContainer>
      <Suspense fallback={<TableSkeleton label="Loading patient" />}>
        <Record params={props.params} />
      </Suspense>
    </PageContainer>
  );
}
