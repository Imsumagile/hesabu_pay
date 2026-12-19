"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  Bus,
  CalendarCheck,
  Coins,
  Home,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

const SIDEBAR_STORAGE_KEY = "hesabu_sidebar_collapsed";

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "HP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function DashboardSidebar({
  ownerName,
  ownerRoleLabel,
}: {
  ownerName: string;
  ownerRoleLabel: string;
}) {
  const t = useTranslations("dashboard.nav");
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "true") {
        setCollapsed(true);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  const navItems = [
    { href: "/app", label: t("overview"), icon: Home, exact: true },
    { href: "/app/daily", label: t("daily"), icon: CalendarCheck, exact: false },
    { href: "/app/vehicles", label: t("vehicles"), icon: Bus, exact: false },
    { href: "/app/arrears", label: t("arrears"), icon: Layers, exact: false },
    { href: "/app/expenses", label: t("expenses"), icon: Coins, exact: false },
    { href: "/app/reports", label: t("reports"), icon: BarChart3, exact: false },
    { href: "/app/settings", label: t("settings"), icon: Settings, exact: false },
  ] as const;

  const initials = getInitials(ownerName);

  return (
    <aside
      className={cn(
        "hidden shrink-0 flex-col border-r border-[#E2E8F0] bg-white transition-all duration-200 lg:sticky lg:top-0 lg:flex lg:h-screen print:hidden",
        collapsed ? "w-[76px]" : "w-[252px]"
      )}
    >
      {/* Top Brand + Collapse Toggle */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-[#E2E8F0] px-4",
          collapsed ? "justify-center px-2" : "justify-between"
        )}
      >
        {!collapsed && (
          <Link href="/app" aria-label="Hesabu Pay Dashboard">
            <Logo />
          </Link>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? t("expandSidebar") : t("collapseSidebar")}
          aria-expanded={!collapsed}
          title={collapsed ? t("expandSidebar") : t("collapseSidebar")}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-5 w-5" />
          ) : (
            <PanelLeftClose className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Navigation Links */}
      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        aria-label="Dashboard navigation"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]",
                collapsed ? "justify-center px-0" : "",
                isActive
                  ? "bg-[#E6F7F4] font-semibold text-[#0F766E]"
                  : "text-[#0B0F19]/80 hover:bg-[#F8FAFC] hover:text-[#0F766E]"
              )}
            >
              <Icon
                className={cn(
                  "h-5 w-5 shrink-0 transition-colors",
                  isActive ? "text-[#0F766E]" : "text-[#64748B]"
                )}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Owner Account Card */}
      <div className="border-t border-[#E2E8F0] p-3">
        <Link
          href="/app/settings"
          title={collapsed ? `${ownerName} (${ownerRoleLabel})` : undefined}
          className={cn(
            "flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]",
            collapsed ? "justify-center" : ""
          )}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E6F7F4] text-xs font-bold text-[#0F766E]">
            {initials}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#0B0F19]">
                {ownerName}
              </p>
              <p className="truncate text-xs text-[#64748B]">
                {ownerRoleLabel}
              </p>
            </div>
          )}
        </Link>
      </div>
    </aside>
  );
}
