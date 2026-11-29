import { Suspense } from "react";
import { StockView } from "@/components/pharmacy/stock-view";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { lagosDate } from "@/lib/format";
import { can } from "@/lib/permissions";
import { listStock } from "@/lib/pharmacy";
import { pickedPatientFromMrn } from "@/lib/picked-patient";

export const metadata = { title: "Pharmacy" };

async function Stock({ searchParams }: { searchParams: PageProps<"/pharmacy">["searchParams"] }) {
  const sp = await searchParams;
  const [staff, stock, patient] = await Promise.all([
    requireStaff(),
    listStock(),
    pickedPatientFromMrn(typeof sp.patient === "string" ? sp.patient : null),
  ]);
  return (
    <StockView
      stock={stock}
      today={lagosDate()}
      canManage={can(staff.role, "pharmacy")}
      openDispense={sp.dispense === "1"}
      initialPatient={patient}
      initialFilter={typeof sp.show === "string" ? sp.show : "all"}
    />
  );
}

export default function PharmacyPage(props: PageProps<"/pharmacy">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Stock searchParams={props.searchParams} />
    </Suspense>
  );
}
