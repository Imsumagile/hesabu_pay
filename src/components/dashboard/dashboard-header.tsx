"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  LogOut,
  Settings,
} from "lucide-react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle } from "@/components/marketing/language-toggle";
import { getInitials } from "./dashboard-sidebar";
import { formatDisplayDate } from "@/lib/dates";

export function DashboardHeader({
  ownerName,
  unloggedPastDates,
}: {
  ownerName: string;
  unloggedPastDates: string[];
}) {
  const tNav = useTranslations("dashboard.nav");
  const tHeader = useTranslations("dashboard.header");
  const pathname = usePathname();
  const router = useRouter();

  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function resolvePageTitle(): string {
    if (pathname === "/app") return tNav("overview");
    if (pathname.startsWith("/app/daily")) return tNav("daily");
    if (pathname.startsWith("/app/vehicles")) return tNav("vehicles");
    if (pathname.startsWith("/app/arrears")) return tNav("arrears");
    if (pathname.startsWith("/app/expenses")) return tNav("expenses");
    if (pathname.startsWith("/app/reports")) return tNav("reports");
    if (pathname.startsWith("/app/settings")) return tNav("settings");
    return tNav("overview");
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const initials = getInitials(ownerName);
  const alertCount = unloggedPastDates.length;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur print:hidden">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Desktop: Page title | Mobile: Hesabu Pay logo */}
        <div className="flex items-center gap-3">
          <Link href="/app" className="lg:hidden" aria-label="Hesabu Pay Home">
            <Logo />
          </Link>
          <span className="hidden text-base font-bold text-[#0B0F19] lg:inline-block">
            {resolvePageTitle()}
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageToggle className="hidden sm:inline-flex" />

          {/* Notifications Bell */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((p) => !p);
                setMenuOpen(false);
              }}
              aria-label={tHeader("notificationsLabel")}
              aria-expanded={notifOpen}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-[#0B0F19] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <Bell className="h-5 w-5" />
              {alertCount > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#D97706]" />
              )}
            </button>

            {notifOpen && (
              <div
                role="dialog"
                aria-label={tHeader("notificationsLabel")}
                className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-lg"
              >
                <p className="px-1 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  {tHeader("alertsTitle")}
                </p>
                {alertCount === 0 ? (
                  <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-[#ECFDF5] p-3 text-xs text-[#059669]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{tHeader("allClear")}</span>
                  </div>
                ) : (
                  <div className="mt-2 space-y-1.5">
                    {unloggedPastDates.slice(0, 4).map((dStr) => (
                      <Link
                        key={dStr}
                        href={`/app/daily?date=${dStr}`}
                        onClick={() => setNotifOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-2.5 text-xs font-medium text-[#92400E] hover:bg-amber-100/70"
                      >
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>
                          {tHeader("unloggedDateItem", {
                            date: formatDisplayDate(dStr),
                          })}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Account Avatar Dropdown */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setMenuOpen((p) => !p);
                setNotifOpen(false);
              }}
              aria-label={tHeader("accountMenuLabel")}
              aria-expanded={menuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E6F7F4] text-xs font-bold text-[#0F766E] transition-colors hover:bg-[#0F766E] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              {initials}
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label={tHeader("accountMenuLabel")}
                className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E2E8F0] bg-white p-2 shadow-lg"
              >
                <div className="border-b border-[#E2E8F0] px-3 py-2">
                  <p className="truncate text-sm font-semibold text-[#0B0F19]">
                    {ownerName}
                  </p>
                  <p className="text-xs text-[#64748B]">{tNav("fleetOwner")}</p>
                </div>

                <div className="py-1.5 sm:hidden">
                  <div className="px-2">
                    <LanguageToggle className="w-full justify-center" />
                  </div>
                </div>

                <Link
                  href="/app/settings"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 flex min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#0B0F19] hover:bg-[#F8FAFC]"
                >
                  <Settings className="h-4 w-4 text-[#64748B]" />
                  <span>{tNav("settings")}</span>
                </Link>

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[#DC2626] hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>
                    {loggingOut ? tHeader("loggingOut") : tHeader("logout")}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
