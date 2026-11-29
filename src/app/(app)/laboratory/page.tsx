import { ModulePlaceholder } from "@/components/module-placeholder";
import { PageContainer } from "@/components/page-header";

export const metadata = { title: "Laboratory" };

export default function LaboratoryPage() {
  return (
    <PageContainer>
      <ModulePlaceholder
        title="Laboratory"
        phase="Phase 4"
        summary="Orders, samples and results."
        features={[
          "Order tests and panels from a catalogue with reference ranges",
          "Label samples with barcodes and track them from collection to result",
          "Flag abnormal and critical values, with approval before release",
          "Send branded PDF reports to patients on WhatsApp or email",
        ]}
      />
    </PageContainer>
  );
}
