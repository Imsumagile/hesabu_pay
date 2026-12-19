"use client";

import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  ArrowRight,
  Bus,
  CheckCircle2,
  ChevronRight,
  Plus,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { formatTzsAmount } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { FinancialSummaryCard } from "./financial-summary-card";
import {
  CollectionTrendChart,
  type CollectionTrendPoint,
} from "./collection-trend-chart";
import { QuickActionsPanel } from "./quick-actions-panel";
import {
  PaymentStatusBadge,
  type PaymentObligationStatus,
} from "./payment-status-badge";

export interface DashboardPendingVehicle {
  id: string;
  type: "BODA" | "BAJAJI" | "DALADALA" | "OTHER";
  plateNumber: string;
  nickname: string | null;
  expectedAmount: number;
  paidAmount: number;
  remainingAmount: number;
  obligationStatus: PaymentObligationStatus;
  activeCrew: Array<{
    role: "DRIVER" | "CONDUCTOR";
    personId: string;
    name: string;
    phone: string;
  }>;
}

export interface DashboardOverviewClientProps {
  ownerName: string;
  locale: "sw" | "en";
  greetingKey: "morning" | "afternoon" | "evening";
  localizedDate: string;
  summary: {
    todayInDar: string;
    totalVehiclesCount: number;
    scheduledVehiclesCount: number;
    paidInFullVehiclesCount: number;
    todayExpected: number;
    todayCollected: number;
    todayOutstanding: number;
    totalFleetArrears: number;
    unloggedPastDates: string[];
    pendingTodayVehicles: DashboardPendingVehicle[];
    collectionTrend30d: CollectionTrendPoint[];
  };
}

export function DashboardOverviewClient({
  ownerName,
  locale,
  greetingKey,
  localizedDate,
  summary,
}: DashboardOverviewClientProps) {
  const t = useTranslations("dashboard.home");
  const tFleet = useTranslations("fleet");

  const firstName = ownerName.trim().split(/\s+/)[0] || ownerName;

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* A. Personalized Greeting + Desktop Record Payment CTA */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1
            data-testid="dashboard-welcome-heading"
            className="text-[24px] font-extrabold tracking-tight text-[#0B0F19] sm:text-[30px]"
          >
            {t(`greeting.${greetingKey}`, { name: firstName })}
          </h1>
          <p className="mt-0.5 text-sm text-[#64748B]">{localizedDate}</p>
        </div>

        <div className="hidden items-center gap-2.5 lg:flex">
          <Button
            asChild
            size="lg"
            className="h-11 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#115E59]"
          >
            <Link href="/app/daily">
              <Plus className="h-4 w-4" />
              {t("recordPaymentBtn")}
            </Link>
          </Button>
        </div>
      </div>

      {/* Unlogged Past Dates Alert */}
      {summary.unloggedPastDates.length > 0 && (
        <Link
          href={`/app/daily?date=${summary.unloggedPastDates[0]}`}
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm font-semibold text-[#92400E] transition-colors hover:bg-amber-100/80"
        >
          <span className="inline-flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {t("unloggedPastBanner", {
              count: summary.unloggedPastDates.length,
            })}
          </span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}

      {/* B & C. Main Navy Financial Summary Card + Desktop Secondary Summary Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FinancialSummaryCard
            collectedToday={summary.todayCollected}
            expectedToday={summary.todayExpected}
            outstandingToday={summary.todayOutstanding}
          />
        </div>

        {/* Desktop Secondary Cards */}
        <div className="hidden gap-4 lg:col-span-5 lg:grid lg:grid-rows-2">
          <div className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white px-5 py-4 shadow-xs">
            <span className="text-sm font-medium text-[#64748B]">
              {t("outstandingTodayLabel")}
            </span>
            <span className="font-financial text-xl font-extrabold text-[#0B0F19]">
              TZS {formatTzsAmount(summary.todayOutstanding)}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white px-5 py-4 shadow-xs">
            <span className="text-sm font-medium text-[#64748B]">
              {t("paidInFullLabel")}
            </span>
            <span className="font-financial text-xl font-extrabold text-[#0B0F19]">
              {t("paidInFullCount", {
                paid: summary.paidInFullVehiclesCount,
                total: summary.scheduledVehiclesCount,
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Historical Arrears Callout (kept distinct from today's outstanding) */}
      {summary.totalFleetArrears > 0 && (
        <Link
          href="/app/arrears"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm transition-colors hover:border-[#0F766E]/40 hover:bg-[#F8FAFC]"
        >
          <span className="flex items-center gap-2.5 text-[#0B0F19]">
            <span className="h-2 w-2 rounded-full bg-[#DC2626]" />
            <span className="font-medium text-[#64748B]">
              {t("historicalArrearsNotice")}
            </span>
            <strong className="font-financial font-bold text-[#DC2626]">
              TZS {formatTzsAmount(summary.totalFleetArrears)}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E]">
            {t("viewArrearsLink")}
            <ChevronRight className="h-4 w-4" />
          </span>
        </Link>
      )}

      {/* D & E. Collection Trend Chart + Desktop Quick Actions Panel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <CollectionTrendChart
            data30d={summary.collectionTrend30d}
            locale={locale}
          />
        </div>

        <div className="hidden lg:col-span-4 lg:block">
          <QuickActionsPanel
            labels={{
              title: t("quickActionsTitle"),
              addExpense: t("quickAddExpense"),
              addVehicle: t("quickAddVehicle"),
              viewArrears: t("quickViewArrears"),
            }}
          />
        </div>
      </div>

      {/* F & G. Empty Fleet Onboarding OR Needs Attention Section */}
      {summary.totalVehiclesCount === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center shadow-xs sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F7F4] text-[#0F766E]">
            <Bus className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#0B0F19]">
            {t("manageFleetTitle")}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#64748B]">
            {t("manageFleetDesc")}
          </p>
          <Button
            asChild
            size="lg"
            className="mt-5 h-11 rounded-xl bg-[#0F766E] px-6 text-white hover:bg-[#115E59]"
          >
            <Link href="/app/vehicles">
              {t("addFirstVehicleCta")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      ) : (
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#0B0F19]">
              {t("needsAttentionTitle")}
            </h2>
            <Link
              href="/app/daily"
              className="text-sm font-semibold text-[#0F766E] hover:underline"
            >
              {t("viewAllBtn")}
            </Link>
          </div>

          {summary.pendingTodayVehicles.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-sm text-[#059669]">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-bold">{t("allSettledTitle")}</p>
                <p className="text-xs text-[#065F46]">{t("allSettledDesc")}</p>
              </div>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                      <th className="py-2.5 pr-4">{t("colVehicle")}</th>
                      <th className="py-2.5 pr-4">{t("colDriver")}</th>
                      <th className="py-2.5 pr-4">{t("colStatus")}</th>
                      <th className="py-2.5 pr-4">{t("colRemaining")}</th>
                      <th className="py-2.5 text-right">{t("colAction")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {summary.pendingTodayVehicles.slice(0, 6).map((v) => {
                      const driver = v.activeCrew.find(
                        (c) => c.role === "DRIVER"
                      );
                      return (
                        <tr
                          key={v.id}
                          className="transition-colors hover:bg-[#F8FAFC]"
                        >
                          <td className="py-3 pr-4">
                            <span className="inline-flex items-center gap-2.5 font-bold text-[#0B0F19]">
                              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E6F7F4] text-[#0F766E]">
                                <Bus className="h-4 w-4" />
                              </span>
                              <span>{v.plateNumber}</span>
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-[#0B0F19]">
                            {driver?.name ?? t("unassignedDriver")}
                          </td>
                          <td className="py-3 pr-4">
                            <PaymentStatusBadge
                              status={v.obligationStatus}
                              label={tFleet(
                                `obligationStatuses.${v.obligationStatus}`
                              )}
                            />
                          </td>
                          <td className="font-financial py-3 pr-4 font-bold text-[#0B0F19]">
                            TZS {formatTzsAmount(v.remainingAmount)}
                          </td>
                          <td className="py-3 text-right">
                            <Button
                              asChild
                              size="sm"
                              className="h-9 rounded-xl bg-[#0F766E] px-4 text-xs font-semibold text-white hover:bg-[#115E59]"
                            >
                              <Link
                                href={`/app/daily?vehicleId=${v.id}&date=${summary.todayInDar}`}
                              >
                                {t("recordPaymentBtn")}
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile List */}
              <div className="divide-y divide-[#E2E8F0] lg:hidden">
                {summary.pendingTodayVehicles.slice(0, 6).map((v) => {
                  const driver = v.activeCrew.find((c) => c.role === "DRIVER");
                  return (
                    <Link
                      key={v.id}
                      href={`/app/daily?vehicleId=${v.id}&date=${summary.todayInDar}`}
                      className="flex min-h-[56px] items-center justify-between gap-3 py-3 transition-colors active:bg-[#F8FAFC]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F4] text-[#0F766E]">
                          <Bus className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#0B0F19]">
                            {v.plateNumber}
                          </p>
                          <p className="truncate text-xs text-[#64748B]">
                            {driver?.name ?? t("unassignedDriver")}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-financial text-sm font-bold text-[#0B0F19]">
                          TZS {formatTzsAmount(v.remainingAmount)}
                        </span>
                        <ChevronRight className="h-4 w-4 text-[#64748B]" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
