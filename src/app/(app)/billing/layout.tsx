import { ModuleTabs } from "@/components/module-tabs";
import { PageContainer } from "@/components/page-header";

export default function BillingLayout({ children }: LayoutProps<"/billing">) {
  return (
    <PageContainer>
      <h1 className="mb-4 text-xl font-semibold tracking-[-0.015em] sm:text-2xl">Billing</h1>
      <ModuleTabs
        tabs={[
          { href: "/billing", label: "Bills", exact: true },
          { href: "/billing/claims", label: "HMO claims" },
          { href: "/billing/day", label: "End of day" },
          { href: "/billing/prices", label: "Price list" },
        ]}
      />
      {children}
    </PageContainer>
  );
}
