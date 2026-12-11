"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Car,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface AdminShellAdminInfo {
  id: string;
  name: string;
  email: string;
  role: string;
}

const NAV_ITEMS = [
  { href: "/administrator", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/administrator/customers", label: "Customers", icon: Users, exact: false },
  { href: "/administrator/vehicles", label: "Vehicles", icon: Car, exact: false },
  { href: "/administrator/analytics", label: "Analytics", icon: BarChart3, exact: false },
  { href: "/administrator/subscriptions", label: "Subscriptions", icon: CreditCard, exact: false },
  { href: "/administrator/notifications", label: "Notifications", icon: Bell, exact: false },
  { href: "/administrator/system", label: "System Health", icon: Activity, exact: false },
  { href: "/administrator/audit-logs", label: "Audit Logs", icon: ScrollText, exact: false },
  { href: "/administrator/settings", label: "Settings", icon: Settings, exact: false },
] as const;

export function AdminShell({
  admin,
  title,
  subtitle,
  headerActions,
  children,
}: {
  admin: AdminShellAdminInfo;
  title: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/v1/administrator/auth/logout", {
        method: "POST",
      });
    } finally {
      router.replace("/administrator/login");
      router.refresh();
    }
  }

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0B0F19] text-white">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link href="/administrator" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F766E] text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">
              Hesabu Pay
            </p>
            <p className="text-[11px] font-medium text-emerald-400">
              Platform Admin
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-[#0F766E] text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="mb-3 rounded-xl bg-white/5 px-3 py-2.5">
          <p className="truncate text-xs font-semibold text-white">
            {admin.name}
          </p>
          <p className="truncate text-[11px] text-slate-400">{admin.email}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full justify-start gap-2.5 rounded-xl text-slate-300 hover:bg-red-500/15 hover:text-red-300"
        >
          <LogOut className="h-4 w-4" />
          <span>{loggingOut ? "Signing out..." : "Logout"}</span>
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAFAFA] text-[#0B0F19]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] shrink-0">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-[#0B0F19] sm:text-xl">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs text-slate-500 sm:text-sm">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {headerActions}
              <div className="hidden items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1.5 sm:flex">
                <div className="text-right">
                  <p className="text-xs font-semibold text-[#0B0F19]">
                    {admin.name}
                  </p>
                  <p className="text-[11px] text-slate-500">{admin.email}</p>
                </div>
                <Badge className="bg-emerald-50 text-[#0F766E] border border-emerald-200 hover:bg-emerald-50">
                  {admin.role}
                </Badge>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
