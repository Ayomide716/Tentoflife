import { ModuleTabs } from "@/components/module-tabs";
import { PageContainer } from "@/components/page-header";

export default function SettingsLayout({ children }: LayoutProps<"/settings">) {
  return (
    <PageContainer>
      <ModuleTabs
        tabs={[
          { href: "/settings/staff", label: "Staff" },
          { href: "/settings/hospital", label: "Hospital details" },
          { href: "/patients/import", label: "Import patients" },
          { href: "/settings/audit", label: "Audit log" },
        ]}
      />
      {children}
    </PageContainer>
  );
}
