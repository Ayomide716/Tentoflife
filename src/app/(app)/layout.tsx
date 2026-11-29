import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { CommandMenuProvider } from "@/components/shell/command-menu";
import { TopBar } from "@/components/shell/top-bar";

// The shell has no request-time data, so it prerenders into the static shell
// and paints instantly; each page streams its own data inside it.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <SidebarProvider>
      <CommandMenuProvider>
        <AppSidebar />
        <SidebarInset className="min-w-0">
          <TopBar />
          <div className="flex-1">{children}</div>
        </SidebarInset>
      </CommandMenuProvider>
    </SidebarProvider>
  );
}
