import { Suspense } from "react";
import { OfflineProvider } from "@/components/offline/offline-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { CommandMenuProvider } from "@/components/shell/command-menu";
import { TopBar } from "@/components/shell/top-bar";
import { UserMenu } from "@/components/shell/user-menu";
import { UserMenuSkeleton } from "@/components/shell/user-menu-client";

// The shell prerenders into the static shell and paints instantly; the
// signed-in user and each page's data stream in. The proxy has already sent
// signed-out visitors to /login.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <OfflineProvider>
      <SidebarProvider>
        <CommandMenuProvider>
          <AppSidebar
            user={
              <Suspense fallback={<UserMenuSkeleton />}>
                <UserMenu />
              </Suspense>
            }
          />
          <SidebarInset className="min-w-0">
            <TopBar />
            <div className="flex-1">{children}</div>
          </SidebarInset>
        </CommandMenuProvider>
      </SidebarProvider>
    </OfflineProvider>
  );
}
