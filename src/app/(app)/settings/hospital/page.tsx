import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { HospitalForm } from "@/components/settings/hospital-form";
import { Skeleton } from "@/components/ui/skeleton";
import { getAdmin } from "@/lib/auth";
import { getHospital } from "@/lib/billing";

export const metadata = { title: "Hospital details" };

async function Hospital() {
  const [admin, h] = await Promise.all([getAdmin(), getHospital()]);
  return (
    <>
      <PageHeader
        title="Hospital details"
        description="Printed on receipts, invoices, lab reports and discharge summaries."
      />
      <HospitalForm
        initial={{
          name: h.name,
          address: h.address ?? "",
          phone: h.phone ?? "",
          email: h.email ?? "",
          receiptFooter: h.receipt_footer ?? "",
        }}
        canEdit={!!admin}
      />
    </>
  );
}

export default function HospitalPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full max-w-xl" />}>
      <Hospital />
    </Suspense>
  );
}
