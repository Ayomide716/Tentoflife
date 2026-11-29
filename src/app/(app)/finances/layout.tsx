import { ModuleTabs } from "@/components/module-tabs";
import { PageContainer } from "@/components/page-header";

export default function FinancesLayout({ children }: LayoutProps<"/finances">) {
  return (
    <PageContainer>
      <h1 className="mb-4 text-xl font-semibold tracking-[-0.015em] sm:text-2xl">Finances</h1>
      <ModuleTabs
        tabs={[
          { href: "/finances", label: "Profit & loss", exact: true },
          { href: "/finances/expenses", label: "Expenses" },
          { href: "/finances/accounts", label: "Cash & bank" },
        ]}
      />
      {children}
    </PageContainer>
  );
}
