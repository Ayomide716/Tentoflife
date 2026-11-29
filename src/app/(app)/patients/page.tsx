import { Suspense } from "react";
import { PageContainer } from "@/components/page-header";
import { PatientsView } from "@/components/patients/patients-view";
import { Skeleton } from "@/components/ui/skeleton";
import { requireStaff } from "@/lib/auth";
import { listHmos, listPatients } from "@/lib/patients";
import { can } from "@/lib/permissions";

export const metadata = { title: "Patients" };

async function Patients() {
  const [staff, patients, hmos] = await Promise.all([requireStaff(), listPatients(), listHmos()]);
  return <PatientsView patients={patients} hmos={hmos} canImport={can(staff.role, "importPatients")} />;
}

export default function PatientsPage() {
  return (
    <PageContainer>
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="Loading patients">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="mt-8 h-9 w-full max-w-lg" />
            <Skeleton className="mt-4 h-[480px] w-full" />
          </div>
        }
      >
        <Patients />
      </Suspense>
    </PageContainer>
  );
}
