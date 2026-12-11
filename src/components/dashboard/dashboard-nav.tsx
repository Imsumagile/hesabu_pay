"use client";

import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  BarChart3,
  CarFront,
  ClipboardCheck,
  LayoutDashboard,
  Receipt,
  Settings,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function DashboardSidebarNav() {
  const t = useTranslations("dashboard.nav");
  const pathname = usePathname();

  const navItems = [
    { href: "/app", label: t("overview"), icon: LayoutDashboard, exact: true },
    { href: "/app/daily", label: t("daily"), icon: ClipboardCheck, exact: false },
    { href: "/app/vehicles", label: t("vehicles"), icon: CarFront, exact: false },
    { href: "/app/arrears", label: t("arrears"), icon: AlertTriangle, exact: false },
    { href: "/app/expenses", label: t("expenses"), icon: Receipt, exact: false },
    { href: "/app/reports", label: t("reports"), icon: BarChart3, exact: false },
    { href: "/app/settings", label: t("settings"), icon: Settings, exact: false },
  ];

  return (
    <aside className="hidden w-60 shrink-0 border-r border-[#E5E7EB] bg-white p-4 lg:block print:hidden">
      <nav className="space-y-1" aria-label="Dashboard navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                isActive
                  ? "bg-[#0F766E]/10 text-[#0F766E]"
                  : "text-[#374151] hover:bg-[#FAFAFA] hover:text-[#0F766E]"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4",
                  isActive ? "text-[#0F766E]" : "text-[#6B7280]"
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export function DashboardMobileBottomNav() {
  const t = useTranslations("dashboard.nav");
  const pathname = usePathname();

  const mobileItems = [
    { href: "/app", label: t("overview"), icon: LayoutDashboard, exact: true },
    { href: "/app/daily", label: t("daily"), icon: ClipboardCheck, exact: false },
    { href: "/app/vehicles", label: t("vehicles"), icon: CarFront, exact: false },
    { href: "/app/expenses", label: t("expenses"), icon: Receipt, exact: false },
    { href: "/app/reports", label: t("reports"), icon: BarChart3, exact: false },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#E5E7EB] bg-white px-1 py-1.5 lg:hidden print:hidden"
      aria-label="Mobile navigation"
    >
      {mobileItems.map((item) => {
        const Icon = item.icon;
        const isActive = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.label}
            href={item.href}
            className={cn(
              "flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-semibold transition-colors",
              isActive
                ? "bg-[#0F766E]/10 text-[#0F766E]"
                : "text-[#374151] hover:text-[#0F766E]"
            )}
          >
            <Icon className="h-4 w-4" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
