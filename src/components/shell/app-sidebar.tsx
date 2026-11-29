"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { BrandMark } from "./brand-mark";
import { NAV_MAIN, NAV_SECONDARY, isActive } from "./nav";

export function AppSidebar({ user }: { user: React.ReactNode }) {
  // usePathname is request data on dynamic routes; render the sidebar without
  // an active item until it streams in.
  return (
    <React.Suspense fallback={<SidebarView user={user} pathname="" />}>
      <ActiveSidebar user={user} />
    </React.Suspense>
  );
}

function ActiveSidebar({ user }: { user: React.ReactNode }) {
  return <SidebarView user={user} pathname={usePathname()} />;
}

function SidebarView({ user, pathname }: { user: React.ReactNode; pathname: string }) {
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center px-3">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-md outline-none"
          onClick={() => setOpenMobile(false)}
        >
          <BrandMark />
          <span className="truncate text-[0.9375rem] font-semibold tracking-[-0.01em] text-foreground group-data-[collapsible=icon]:hidden">
            Tent of Life
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {NAV_MAIN.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, item.href)}
                    tooltip={item.title}
                    className="h-8 font-medium data-[active=true]:font-semibold"
                  >
                    <Link href={item.href} onClick={() => setOpenMobile(false)}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_SECONDARY.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, item.href)}
                    tooltip={item.title}
                    className="h-8"
                  >
                    <Link href={item.href} onClick={() => setOpenMobile(false)}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>{user}</SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
