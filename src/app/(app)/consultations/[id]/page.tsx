import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ConsultationView } from "@/components/consultations/consultation-view";
import { PageContainer } from "@/components/page-header";
import { TableSkeleton } from "@/components/table-skeleton";
import { requireStaff } from "@/lib/auth";
import { getConsultation } from "@/lib/consultations";
import { listTests } from "@/lib/lab";
import { permissionsFor } from "@/lib/permissions";
import { listStock } from "@/lib/pharmacy";

export const metadata = { title: "Consultation" };

async function Consultation({ params }: { params: PageProps<"/consultations/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [staff, c, tests, stock] = await Promise.all([requireStaff(), getConsultation(id), listTests(), listStock()]);
  if (!c) notFound();
  return (
    <ConsultationView
      c={c}
      tests={tests.map((t) => ({ id: t.id, name: t.name, sample: t.sample_type, price: t.price }))}
      drugs={stock
        .filter((d) => d.active)
        .map((d) => ({ id: d.id, name: d.name, strength: d.strength, unit: d.unit, onHand: d.on_hand }))}
      can={permissionsFor(staff.role)}
    />
  );
}

export default function ConsultationPage(props: PageProps<"/consultations/[id]">) {
  return (
    <PageContainer>
      <Suspense fallback={<TableSkeleton label="Loading consultation" />}>
        <Consultation params={props.params} />
      </Suspense>
    </PageContainer>
  );
}
