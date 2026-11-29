import { Suspense } from "react";
import { io } from "next/cache";
import { PageContainer } from "@/components/page-header";
import { PatientsView, type PatientRow } from "@/components/patients/patients-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getPatients } from "@/lib/demo-data";
import { ageFrom, formatDate, formatRelativeDay } from "@/lib/format";

export const metadata = { title: "Patients" };

async function Patients() {
  await io();
  const now = new Date();
  const rows: PatientRow[] = getPatients(now).map((p) => ({
    ...p,
    name: `${p.firstName} ${p.lastName}`,
    age: ageFrom(p.dob, now),
    dobLabel: formatDate(p.dob),
    lastVisitLabel: formatRelativeDay(p.lastVisit, now),
  }));
  return <PatientsView patients={rows} />;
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
