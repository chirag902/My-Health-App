"use client";

import type { ReactNode } from "react";

import { Sidebar, SidebarInset } from "@/components/ui/sidebar";
import Header from "@/components/layout/header";
import SidebarNav from "@/components/layout/sidebar-nav";

interface AppShellProps {
  children: ReactNode;
}

/**
 * Shared authenticated application frame.
 * Keep feature pages inside the existing main landmark so the global
 * skip link and keyboard navigation work consistently.
 */
export default function AppShell({ children }: AppShellProps) {
  return (
    <>
      <Sidebar>
        <SidebarNav />
      </Sidebar>

      <div className="flex min-h-svh min-w-0 flex-1 flex-col">
        <Header />

        <SidebarInset
          id="main-content"
          className="min-w-0 flex-1 scroll-mt-20 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8"
        >
          <div className="mx-auto w-full min-w-0 max-w-[1440px]">
            {children}
          </div>
        </SidebarInset>
      </div>
    </>
  );
}
