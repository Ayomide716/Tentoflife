import { ModulePlaceholder } from "@/components/module-placeholder";
import { PageContainer } from "@/components/page-header";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PageContainer>
      <ModulePlaceholder
        title="Settings"
        phase="Phase 0, once Supabase is connected"
        summary="Staff, roles and hospital details."
        features={[
          "Invite staff and give each person a role",
          "Choose what each role can see and do",
          "Set the hospital's name, address and receipt details",
          "Review the audit log of who viewed or changed a record",
        ]}
      />
    </PageContainer>
  );
}
