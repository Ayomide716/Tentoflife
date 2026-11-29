import { ModulePlaceholder } from "@/components/module-placeholder";
import { PageContainer } from "@/components/page-header";

export const metadata = { title: "Billing" };

export default function BillingPage() {
  return (
    <PageContainer>
      <ModulePlaceholder
        title="Billing"
        phase="Phase 2"
        summary="Invoices, receipts, deposits and HMO claims."
        features={[
          "Bill any service from one price list, with separate tariffs per HMO",
          "Take cash, transfer, POS and Paystack payments, including part-payments and deposits",
          "Print receipts on A4 or an 80 mm thermal printer, or send them on WhatsApp",
          "Close each cashier's day with a reconciled end-of-day report",
          "Batch monthly HMO claims with authorisation codes",
        ]}
      />
    </PageContainer>
  );
}
