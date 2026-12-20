"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookText,
  FileText,
  Flame,
  HeartPulse,
  Stethoscope,
  UserRound,
  Users,
} from "lucide-react";

import {
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const NAVIGATION_GROUPS = [
  {
    label: "HEALTH",
    links: [
      { href: "/diagnosis", label: "AI Companion", icon: Stethoscope },
      { href: "/records", label: "Health Records", icon: FileText },
      { href: "/doctors", label: "Find a Doctor", icon: Users },
    ],
  },
  {
    label: "EVERYDAY WELLBEING",
    links: [
      { href: "/journal", label: "Journal", icon: BookText },
      { href: "/habits", label: "Habit Tracker", icon: Flame },
    ],
  },
  {
    label: "PERSONAL",
    links: [{ href: "/account", label: "My Account", icon: UserRound }],
  },
] as const;

export default function SidebarNav() {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();

  const handleNavigation = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <>
      <SidebarHeader className="border-b border-sidebar-border px-5 py-5">
        <Link
          href="/diagnosis"
          onClick={handleNavigation}
          className="group flex min-w-0 items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="MyHealthApp home"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
            <HeartPulse className="size-5" aria-hidden="true" />
          </span>

          <span className="min-w-0">
            <span className="block truncate text-[17px] font-semibold tracking-[-0.035em] text-sidebar-foreground">
              MyHealthApp
            </span>
            <span className="mt-0.5 block text-[11px] font-medium tracking-[0.08em] text-sidebar-foreground/60">
              YOUR HEALTH, IN CONTEXT
            </span>
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent className="gap-5 px-3 py-5">
        <nav aria-label="Primary navigation" className="flex flex-col gap-5">
          {NAVIGATION_GROUPS.map((group) => (
            <SidebarGroup key={group.label} className="p-0">
              <SidebarGroupLabel className="h-auto px-3 pb-2 pt-0 text-[10px] font-semibold tracking-[0.13em] text-sidebar-foreground/55">
                {group.label}
              </SidebarGroupLabel>

              <SidebarMenu className="gap-1">
                {group.links.map(({ href, label, icon: Icon }) => {
                  const isActive =
                    pathname === href || pathname.startsWith(`${href}/`);

                  return (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        size="lg"
                        tooltip={label}
                        className="h-11 rounded-lg px-3 text-[13px] font-medium text-sidebar-foreground/80 transition-colors duration-150 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-primary/10 data-[active=true]:font-semibold data-[active=true]:text-sidebar-primary [&>svg]:size-[18px] [&>svg]:text-current"
                      >
                        <Link
                          href={href}
                          onClick={handleNavigation}
                          aria-current={isActive ? "page" : undefined}
                        >
                          <Icon aria-hidden="true" />
                          <span>{label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
    </>
  );
}
