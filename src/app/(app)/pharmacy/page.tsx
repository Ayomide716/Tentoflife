import { ModulePlaceholder } from "@/components/module-placeholder";
import { PageContainer } from "@/components/page-header";

export const metadata = { title: "Pharmacy" };

export default function PharmacyPage() {
  return (
    <PageContainer>
      <ModulePlaceholder
        title="Pharmacy"
        phase="Phase 3"
        summary="Stock, dispensing and suppliers."
        features={[
          "Track every drug by batch and expiry date",
          "Dispense against a prescription or as a walk-in sale, billed automatically",
          "Raise purchase orders and receive deliveries from suppliers",
          "Get alerts for low stock and batches close to expiry",
        ]}
      />
    </PageContainer>
  );
}
