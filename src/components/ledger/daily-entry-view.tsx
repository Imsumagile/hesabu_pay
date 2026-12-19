"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Bus,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Search,
  X,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { formatTzsAmount } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateNavigator } from "./date-navigator";
import {
  PaymentFilterChips,
  type DailyStatusFilter,
} from "./payment-filter-chips";
import { DailyPaymentsTable } from "./daily-payments-table";
import { VehiclePaymentCard } from "./vehicle-payment-card";
import { PaymentDrawer, type PaymentDrawerMode } from "./payment-drawer";

export interface DailyEntryVehicleCard {
  id: string;
  type: "BODA" | "BAJAJI" | "DALADALA" | "OTHER";
  plateNumber: string;
  nickname: string | null;
  vehicleStatus: "ACTIVE" | "MAINTENANCE" | "INACTIVE";
  frequency: "DAILY" | "WEEKLY" | "MONTHLY";
  isScheduledDueDay: boolean;
  expectedAmount: number;
  paidAmount: number;
  remainingAmount: number;
  obligationStatus:
    | "PENDING"
    | "PAID"
    | "PARTIAL"
    | "MISSED"
    | "REST_DAY"
    | "INACTIVE_GARAGE";
  obligationNote: string | null;
  totalVehicleArrears: number;
  activeCrew: Array<{
    role: "DRIVER" | "CONDUCTOR";
    personId: string;
    name: string;
    phone: string;
  }>;
  payments: Array<{
    id: string;
    paidAmount: number;
    effectiveAmount: number;
    method: "CASH" | "MOBILE_MONEY";
    handedOverByName: string | null;
    note: string | null;
  }>;
}

export interface DailyEntryViewProps {
  selectedDate: string;
  todayInDar: string;
  unloggedPastDates: string[];
  summary: {
    expectedForDate: number;
    collectedForDate: number;
    pendingVehiclesForDate: number;
    totalFleetArrears: number;
  };
  vehicles: DailyEntryVehicleCard[];
  initialVehicleId?: string;
}

export function DailyEntryView({
  selectedDate,
  todayInDar,
  unloggedPastDates,
  summary,
  vehicles,
  initialVehicleId,
}: DailyEntryViewProps) {
  const t = useTranslations("daily");
  const locale = (useLocale() === "en" ? "en" : "sw") as "sw" | "en";
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<DailyStatusFilter>("ALL");
  const [page, setPage] = useState(1);

  const [drawerVehicle, setDrawerVehicle] =
    useState<DailyEntryVehicleCard | null>(null);
  const [drawerMode, setDrawerMode] = useState<PaymentDrawerMode>("record");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!initialVehicleId) return;
    const match = vehicles.find((v) => v.id === initialVehicleId);
    if (match) {
      setDrawerVehicle(match);
      setDrawerMode(match.obligationStatus === "PAID" ? "receipt" : "record");
    }
  }, [initialVehicleId, vehicles]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const scheduledVehicles = useMemo(
    () => vehicles.filter((v) => v.expectedAmount > 0),
    [vehicles]
  );
  const paidInFullCount = useMemo(
    () =>
      scheduledVehicles.filter((v) => v.obligationStatus === "PAID").length,
    [scheduledVehicles]
  );
  const outstandingTotal = useMemo(
    () => scheduledVehicles.reduce((sum, v) => sum + v.remainingAmount, 0),
    [scheduledVehicles]
  );

  const counts = useMemo<Record<DailyStatusFilter, number>>(
    () => ({
      ALL: vehicles.length,
      PENDING: vehicles.filter((v) => v.obligationStatus === "PENDING").length,
      PARTIAL: vehicles.filter((v) => v.obligationStatus === "PARTIAL").length,
      PAID: vehicles.filter((v) => v.obligationStatus === "PAID").length,
      MISSED: vehicles.filter((v) => v.obligationStatus === "MISSED").length,
    }),
    [vehicles]
  );

  const filteredVehicles = useMemo(() => {
    const normQuery = search.trim().toLowerCase().replace(/\s+/g, "");
    const rawQuery = search.trim().toLowerCase();

    return vehicles.filter((v) => {
      if (statusFilter !== "ALL" && v.obligationStatus !== statusFilter) {
        return false;
      }
      if (!rawQuery) return true;

      const plateNorm = v.plateNumber.toLowerCase().replace(/\s+/g, "");
      const nick = (v.nickname ?? "").toLowerCase();
      const crewMatch = v.activeCrew.some((c) =>
        c.name.toLowerCase().includes(rawQuery)
      );

      return (
        plateNorm.includes(normQuery) ||
        nick.includes(rawQuery) ||
        crewMatch
      );
    });
  }, [vehicles, search, statusFilter]);

  function openDrawer(vehicle: DailyEntryVehicleCard, mode: PaymentDrawerMode) {
    setDrawerVehicle(vehicle);
    setDrawerMode(mode);
  }

  function handleSuccess(message: string) {
    setDrawerVehicle(null);
    setToastMessage(message);
    router.refresh();
  }

  function navigateToDate(dateStr: string) {
    setPage(1);
    router.push(`/app/daily?date=${dateStr}`);
  }

  return (
    <div className="space-y-5">
      {/* Page Title & Date Navigator */}
      <div className="space-y-3">
        <h1 className="text-[24px] font-extrabold tracking-tight text-[#0B0F19] sm:text-[30px]">
          {t("pageTitle")}
        </h1>

        <DateNavigator
          selectedDate={selectedDate}
          todayInDar={todayInDar}
          locale={locale}
          unloggedPastDates={unloggedPastDates}
          onNavigateDate={navigateToDate}
          labels={{
            prevDay: t("prevDayAria"),
            nextDay: t("nextDayAria"),
            todayShortcut: t("todayShortcut"),
            todayPrefix: t("todayPrefix"),
            pickDate: t("pickDateAria"),
            unloggedHint: t("unloggedPastHint"),
          }}
        />
      </div>

      {/* Success Toast */}
      {toastMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-semibold text-[#059669]"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {toastMessage}
          </span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss"
            className="text-[#059669] hover:opacity-75"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* B. Desktop 4-Card Summary Strip (Fleet-wide totals, unaffected by filters) */}
      <div className="hidden grid-cols-4 gap-4 lg:grid">
        <div className="flex items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F4] text-[#0F766E]">
            <Calendar className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B]">
              {t("expectedLabel")}
            </p>
            <p className="font-financial truncate text-lg font-extrabold text-[#0B0F19]">
              TZS {formatTzsAmount(summary.expectedForDate)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F4] text-[#0F766E]">
            <Coins className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B]">
              {t("collectedLabel")}
            </p>
            <p className="font-financial truncate text-lg font-extrabold text-[#0B0F19]">
              TZS {formatTzsAmount(summary.collectedForDate)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F4] text-[#0F766E]">
            <Clock className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B]">
              {t("outstandingLabel")}
            </p>
            <p className="font-financial truncate text-lg font-extrabold text-[#0B0F19]">
              TZS {formatTzsAmount(outstandingTotal)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F4] text-[#0F766E]">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748B]">
              {t("paidInFullLabel")}
            </p>
            <p className="font-financial truncate text-lg font-extrabold text-[#0B0F19]">
              {paidInFullCount} / {scheduledVehicles.length}
            </p>
          </div>
        </div>
      </div>

      {/* B. Mobile Compact Summary Bar */}
      <div className="grid grid-cols-2 divide-x divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xs lg:hidden">
        <div className="pr-3">
          <p className="text-sm font-bold text-[#0B0F19]">
            {t("mobilePaidSummary", {
              paid: paidInFullCount,
              total: scheduledVehicles.length,
            })}
          </p>
          <p className="mt-0.5 text-xs text-[#64748B]">
            {t("expectedLabel")}:{" "}
            <span className="font-financial font-semibold">
              {formatTzsAmount(summary.expectedForDate)}
            </span>
          </p>
        </div>
        <div className="pl-3">
          <p className="font-financial text-sm font-extrabold text-[#0B0F19]">
            TZS {formatTzsAmount(summary.collectedForDate)}
          </p>
          <p className="mt-0.5 text-xs text-[#64748B]">
            {t("collectedShort")} &bull; {t("outstandingLabel")}:{" "}
            <span className="font-financial font-semibold">
              {formatTzsAmount(outstandingTotal)}
            </span>
          </p>
        </div>
      </div>

      {/* Empty Fleet State */}
      {vehicles.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F7F4] text-[#0F766E]">
            <Bus className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#0B0F19]">
            {t("noVehiclesTitle")}
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">{t("noVehiclesDesc")}</p>
          <Button
            asChild
            className="mt-4 h-11 rounded-xl bg-[#0F766E] px-5 text-white hover:bg-[#115E59]"
          >
            <Link href="/app/vehicles">{t("addVehicleCta")}</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-4 lg:rounded-2xl lg:border lg:border-[#E2E8F0] lg:bg-white lg:p-5 lg:shadow-xs">
          {/* C & D. Search + Rounded Status Filter Chips */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchPlaceholder")}
                className="h-11 rounded-xl border-[#E2E8F0] bg-white pl-10 pr-10 text-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  aria-label={t("clearSearchAria")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0B0F19]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <PaymentFilterChips
              value={statusFilter}
              onChange={(next) => {
                setStatusFilter(next);
                setPage(1);
              }}
              counts={counts}
              labels={{
                ALL: t("filterAll"),
                PENDING: t("filterPending"),
                PARTIAL: t("filterPartial"),
                PAID: t("filterPaid"),
                MISSED: t("filterMissed"),
              }}
            />
          </div>

          {/* Empty Search/Filter Results */}
          {filteredVehicles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E2E8F0] bg-white p-8 text-center">
              <p className="text-sm font-semibold text-[#0B0F19]">
                {t("noFilterMatchesTitle")}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {t("noFilterMatchesDesc")}
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("ALL");
                  setPage(1);
                }}
                className="mt-4 h-10 rounded-xl border-[#E2E8F0]"
              >
                {t("resetFiltersBtn")}
              </Button>
            </div>
          ) : (
            <>
              {/* E. Desktop Table */}
              <div className="hidden lg:block">
                <DailyPaymentsTable
                  vehicles={filteredVehicles}
                  page={page}
                  pageSize={10}
                  onPageChange={setPage}
                  onOpenDrawer={openDrawer}
                />
              </div>

              {/* F. Mobile Cards */}
              <div className="space-y-3 lg:hidden">
                {filteredVehicles.map((v) => (
                  <VehiclePaymentCard
                    key={v.id}
                    vehicle={v}
                    onOpenDrawer={openDrawer}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Payment Drawer (Desktop) / Bottom Sheet (Mobile) */}
      <PaymentDrawer
        vehicle={drawerVehicle}
        mode={drawerMode}
        selectedDate={selectedDate}
        onClose={() => setDrawerVehicle(null)}
        onSuccess={handleSuccess}
      />
    </div>
  );
}
