"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  Bus,
  CalendarCheck,
  Coins,
  Home,
  Layers,
  LogOut,
  MoreHorizontal,
  Plus,
  Settings,
  X,
} from "lucide-react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { LanguageToggle } from "@/components/marketing/language-toggle";
import { cn } from "@/lib/utils";

export function MobileBottomNavigation() {
  const t = useTranslations("dashboard.nav");
  const tHeader = useTranslations("dashboard.header");
  const pathname = usePathname();
  const router = useRouter();

  const [recordSheetOpen, setRecordSheetOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
    } finally {
      setMoreSheetOpen(false);
      router.replace("/login");
      router.refresh();
    }
  }

  const isHome = pathname === "/app";
  const isVehicles = pathname.startsWith("/app/vehicles");
  const isReports = pathname.startsWith("/app/reports");
  const isMoreActive =
    pathname.startsWith("/app/daily") ||
    pathname.startsWith("/app/arrears") ||
    pathname.startsWith("/app/expenses") ||
    pathname.startsWith("/app/settings");

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 items-end border-t border-[#E2E8F0] bg-white/95 px-2 pt-1.5 backdrop-blur lg:hidden print:hidden"
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      >
        <Link
          href="/app"
          className={cn(
            "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors",
            isHome ? "font-semibold text-[#0F766E]" : "text-[#64748B]"
          )}
        >
          <Home className="h-5 w-5" />
          <span className="truncate">{t("mobileHome")}</span>
        </Link>

        <Link
          href="/app/vehicles"
          className={cn(
            "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors",
            isVehicles ? "font-semibold text-[#0F766E]" : "text-[#64748B]"
          )}
        >
          <Bus className="h-5 w-5" />
          <span className="truncate">{t("vehicles")}</span>
        </Link>

        {/* Central Prominent Record Action */}
        <div className="flex flex-col items-center justify-center pb-0.5">
          <button
            type="button"
            onClick={() => {
              setMoreSheetOpen(false);
              setRecordSheetOpen(true);
            }}
            aria-label={t("mobileRecord")}
            className="flex h-11 w-12 items-center justify-center rounded-2xl bg-[#0F766E] text-white shadow-md transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          >
            <Plus className="h-6 w-6" />
          </button>
          <span className="mt-0.5 text-[11px] font-semibold text-[#0F766E]">
            {t("mobileRecord")}
          </span>
        </div>

        <Link
          href="/app/reports"
          className={cn(
            "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors",
            isReports ? "font-semibold text-[#0F766E]" : "text-[#64748B]"
          )}
        >
          <BarChart3 className="h-5 w-5" />
          <span className="truncate">{t("reports")}</span>
        </Link>

        <button
          type="button"
          onClick={() => {
            setRecordSheetOpen(false);
            setMoreSheetOpen(true);
          }}
          aria-expanded={moreSheetOpen}
          className={cn(
            "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors",
            isMoreActive || moreSheetOpen
              ? "font-semibold text-[#0F766E]"
              : "text-[#64748B]"
          )}
        >
          <MoreHorizontal className="h-5 w-5" />
          <span className="truncate">{t("mobileMore")}</span>
        </button>
      </nav>

      {/* Record Bottom Sheet */}
      {recordSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden">
          <div
            className="fixed inset-0 bg-[#0B0F19]/40 backdrop-blur-[1px]"
            onClick={() => setRecordSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("mobileRecordSheetTitle")}
            className="relative z-10 w-full rounded-t-3xl border-t border-[#E2E8F0] bg-white p-5 shadow-xl"
            style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0B0F19]">
                {t("mobileRecordSheetTitle")}
              </h2>
              <button
                type="button"
                onClick={() => setRecordSheetOpen(false)}
                aria-label="Close"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#64748B] hover:bg-[#F8FAFC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3">
              <Link
                href="/app/daily"
                onClick={() => setRecordSheetOpen(false)}
                className="flex min-h-[56px] items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-[#E6F7F4]/60 px-4 py-3 text-sm font-semibold text-[#0F766E]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-white">
                  <CalendarCheck className="h-5 w-5" />
                </div>
                <div>
                  <p>{t("recordPaymentAction")}</p>
                  <p className="text-xs font-normal text-[#64748B]">
                    {t("recordPaymentHint")}
                  </p>
                </div>
              </Link>

              <Link
                href="/app/expenses"
                onClick={() => setRecordSheetOpen(false)}
                className="flex min-h-[56px] items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm font-semibold text-[#0B0F19]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8FAFC] text-[#0F766E]">
                  <Coins className="h-5 w-5" />
                </div>
                <div>
                  <p>{t("addExpenseAction")}</p>
                  <p className="text-xs font-normal text-[#64748B]">
                    {t("addExpenseHint")}
                  </p>
                </div>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* More Bottom Sheet */}
      {moreSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden">
          <div
            className="fixed inset-0 bg-[#0B0F19]/40 backdrop-blur-[1px]"
            onClick={() => setMoreSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("mobileMore")}
            className="relative z-10 w-full rounded-t-3xl border-t border-[#E2E8F0] bg-white p-5 shadow-xl"
            style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0B0F19]">
                {t("mobileMore")}
              </h2>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                aria-label="Close"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#64748B] hover:bg-[#F8FAFC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-1">
              {[
                { href: "/app/daily", label: t("daily"), icon: CalendarCheck },
                { href: "/app/arrears", label: t("arrears"), icon: Layers },
                { href: "/app/expenses", label: t("expenses"), icon: Coins },
                { href: "/app/settings", label: t("settings"), icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreSheetOpen(false)}
                    className="flex min-h-[48px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#0B0F19] hover:bg-[#F8FAFC]"
                  >
                    <Icon className="h-5 w-5 text-[#0F766E]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              <div className="flex items-center justify-between border-t border-[#E2E8F0] px-3.5 pt-3">
                <span className="text-xs font-semibold text-[#64748B]">
                  {tHeader("languageLabel")}
                </span>
                <LanguageToggle />
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="mt-2 flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#DC2626] hover:bg-red-50"
              >
                <LogOut className="h-5 w-5" />
                <span>
                  {loggingOut ? tHeader("loggingOut") : tHeader("logout")}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
