"use client";

import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Cpu,
  FlaskConical,
  Play,
  BarChart3,
  Home,
} from "lucide-react";
import { useI18n } from "@/i18n/i18n";
import LanguageSwitcher from "@/components/language-switcher";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();

  const navItems = [
    { href: "/models", label: t("nav.models"), icon: Cpu },
    { href: "/builder", label: t("nav.builder"), icon: FlaskConical },
    { href: "/execution", label: t("nav.execution"), icon: Play },
    { href: "/results", label: t("nav.results"), icon: BarChart3 },
  ];

  const currentLabel =
    navItems.find((item) => item.href === pathname)?.label || "AIBB";

  return (
    <SidebarProvider defaultOpen>
      <div className="flex h-screen w-full">
        <Sidebar collapsible="icon">
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel className="text-base font-bold py-3">
                <Link
                  href="/"
                  className="flex items-center gap-2 hover:text-primary"
                >
                  <Home className="h-5 w-5" />
                  <span>AIBB</span>
                </Link>
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navItems.map((item) => (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        onClick={() => router.push(item.href)}
                        isActive={pathname === item.href}
                        tooltip={item.label}
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter>
            <div className="px-2 pb-2">
              <LanguageSwitcher />
            </div>
          </SidebarFooter>
        </Sidebar>
        <main className="flex-1 overflow-auto">
          <div className="flex items-center h-14 px-4 border-b border-border">
            <SidebarTrigger />
            <h1 className="ml-4 text-lg font-semibold">{currentLabel}</h1>
          </div>
          <div className="p-6">{children}</div>
        </main>
      </div>
    </SidebarProvider>
  );
}
