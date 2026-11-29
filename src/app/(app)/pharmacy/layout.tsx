import { ModuleTabs } from "@/components/module-tabs";
import { PageContainer } from "@/components/page-header";

export default function PharmacyLayout({ children }: LayoutProps<"/pharmacy">) {
  return (
    <PageContainer>
      <h1 className="mb-4 text-xl font-semibold tracking-[-0.015em] sm:text-2xl">Pharmacy</h1>
      <ModuleTabs
        tabs={[
          { href: "/pharmacy", label: "Stock", exact: true },
          { href: "/pharmacy/prescriptions", label: "Prescriptions" },
          { href: "/pharmacy/orders", label: "Purchase orders" },
          { href: "/pharmacy/dispensed", label: "Dispensed" },
        ]}
      />
      {children}
    </PageContainer>
  );
}
