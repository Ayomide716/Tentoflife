import { Suspense } from "react";
import { PageContainer } from "@/components/page-header";
import { TableSkeleton } from "@/components/table-skeleton";
import { BoardView } from "@/components/wards/board-view";
import { requireStaff } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { pickedPatientFromMrn } from "@/lib/picked-patient";
import { getBoard } from "@/lib/wards";

export const metadata = { title: "Wards" };

async function Board({ searchParams }: { searchParams: PageProps<"/wards">["searchParams"] }) {
  const sp = await searchParams;
  const [staff, wards, patient] = await Promise.all([
    requireStaff(),
    getBoard(),
    pickedPatientFromMrn(typeof sp.patient === "string" ? sp.patient : null),
  ]);
  return (
    <BoardView
      wards={wards}
      now={new Date().toISOString()}
      canAdmit={can(staff.role, "wards")}
      openAdmit={sp.admit === "1"}
      initialPatient={patient}
    />
  );
}

export default function WardsPage(props: PageProps<"/wards">) {
  return (
    <PageContainer>
      <Suspense fallback={<TableSkeleton />}>
        <Board searchParams={props.searchParams} />
      </Suspense>
    </PageContainer>
  );
}
