import { ModulePlaceholder } from "@/components/module-placeholder";
import { PageContainer } from "@/components/page-header";

export const metadata = { title: "Wards" };

export default function WardsPage() {
  return (
    <PageContainer>
      <ModulePlaceholder
        title="Wards"
        phase="Phase 5"
        summary="Admissions, beds and in-patient care."
        features={[
          "See every ward and bed on one board",
          "Admit, transfer and discharge patients",
          "Record nursing notes, vitals and medication rounds",
          "Keep a running bill against each patient's deposit",
          "Print a discharge summary",
        ]}
      />
    </PageContainer>
  );
}
