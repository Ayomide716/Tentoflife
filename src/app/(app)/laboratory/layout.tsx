import { ModuleTabs } from "@/components/module-tabs";
import { PageContainer } from "@/components/page-header";

export default function LabLayout({ children }: LayoutProps<"/laboratory">) {
  return (
    <PageContainer>
      <h1 className="mb-4 text-xl font-semibold tracking-[-0.015em] sm:text-2xl">Laboratory</h1>
      <ModuleTabs
        tabs={[
          { href: "/laboratory", label: "Worklist", exact: true },
          { href: "/laboratory/tests", label: "Tests and prices" },
        ]}
      />
      {children}
    </PageContainer>
  );
}
