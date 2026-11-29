import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { AdminOnly } from "@/components/settings/admin-only";
import { ImportView } from "@/components/settings/import-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdmin } from "@/lib/auth";
import { listHmos } from "@/lib/patients";

export const metadata = { title: "Import patients" };

async function Import() {
  if (!(await getAdmin())) return <AdminOnly title="Import patients" what="import patients" />;
  const hmos = await listHmos();
  return (
    <>
      <PageHeader
        title="Import patients"
        description="Bring patients over from the old Excel or CSV files. Each gets a new MRN; anyone already registered with the same name and phone is skipped."
      />
      <ImportView hmos={hmos} />
    </>
  );
}

export default function ImportPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <Import />
    </Suspense>
  );
}
