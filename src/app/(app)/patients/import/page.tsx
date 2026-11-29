import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/page-header";
import { AdminOnly } from "@/components/settings/admin-only";
import { ImportView } from "@/components/settings/import-view";
import { Skeleton } from "@/components/ui/skeleton";
import { requireStaff } from "@/lib/auth";
import { listHmos } from "@/lib/patients";
import { can } from "@/lib/permissions";

export const metadata = { title: "Import patients" };

async function Import() {
  const staff = await requireStaff();
  if (!can(staff.role, "importPatients"))
    return <AdminOnly title="Import patients" what="import patients (front desk staff can too)" />;
  const hmos = await listHmos();
  return (
    <>
      <PageHeader
        title="Import patients"
        description="Register many patients at once from a spreadsheet. Each gets a new MRN, and anyone already registered with the same name and phone is skipped."
      />
      <ImportView hmos={hmos} />
    </>
  );
}

export default function ImportPage() {
  return (
    <PageContainer>
      <Link
        href="/patients"
        className="mb-4 inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        Patients
      </Link>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Import />
      </Suspense>
    </PageContainer>
  );
}
