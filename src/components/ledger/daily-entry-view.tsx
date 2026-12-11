"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  AlertTriangle,
  CarFront,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Minus,
  Plus,
  X,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import {
  addCalendarDays,
  formatDisplayDate,
  formatTzsAmount,
} from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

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
}

function makeClientIdempotencyKey(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function DailyEntryView({
  selectedDate,
  todayInDar,
  unloggedPastDates,
  summary,
  vehicles,
}: DailyEntryViewProps) {
  const t = useTranslations("daily");
  const tFleet = useTranslations("fleet");
  const router = useRouter();

  const [hydrated, setHydrated] = useState(false);
  const [busyVehicleId, setBusyVehicleId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Active drawer state per vehicle ("PAY" | "MISSED")
  const [openSheet, setOpenSheet] = useState<{
    vehicleId: string;
    mode: "PAY" | "MISSED";
  } | null>(null);

  const [customAmount, setCustomAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"CASH" | "MOBILE_MONEY">("CASH");
  const [handedOverById, setHandedOverById] = useState("");
  const [entryNote, setEntryNote] = useState("");
  const [pendingIdempotencyKey, setPendingIdempotencyKey] = useState("");

  useEffect(() => {
    setHydrated(true);
  }, []);

  const translateErr = (code: string): string => {
    return tFleet.has(`errors.${code}`)
      ? tFleet(`errors.${code}`)
      : tFleet("errors.GENERIC_ERROR");
  };

  const navigateToDate = (nextDateStr: string) => {
    if (!nextDateStr || nextDateStr > todayInDar) return;
    setOpenSheet(null);
    setErrorBanner(null);
    if (nextDateStr === todayInDar) {
      router.push("/app/daily");
    } else {
      router.push(`/app/daily?date=${nextDateStr}`);
    }
  };

  const openCustomPayDrawer = (v: DailyEntryVehicleCard) => {
    const defaultDriver = v.activeCrew.find((c) => c.role === "DRIVER");
    setCustomAmount(v.remainingAmount > 0 ? String(v.remainingAmount) : "");
    setPayMethod("CASH");
    setHandedOverById(defaultDriver?.personId ?? "");
    setEntryNote("");
    setPendingIdempotencyKey(makeClientIdempotencyKey("pay"));
    setErrorBanner(null);
    setOpenSheet({ vehicleId: v.id, mode: "PAY" });
  };

  const openMissedDrawer = (v: DailyEntryVehicleCard) => {
    setEntryNote(v.obligationNote ?? "");
    setErrorBanner(null);
    setOpenSheet({ vehicleId: v.id, mode: "MISSED" });
  };

  const handleQuickFullPaid = async (v: DailyEntryVehicleCard) => {
    const amountToLog =
      v.remainingAmount > 0 ? v.remainingAmount : v.expectedAmount;
    if (amountToLog <= 0 || busyVehicleId) return;

    setErrorBanner(null);
    setBusyVehicleId(v.id);
    const defaultDriver = v.activeCrew.find((c) => c.role === "DRIVER");

    try {
      const res = await fetch("/api/v1/daily-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PAY",
          vehicleId: v.id,
          date: selectedDate,
          paidAmount: amountToLog,
          method: "CASH",
          handedOverById: defaultDriver?.personId,
          idempotencyKey: makeClientIdempotencyKey("quickpaid"),
        }),
      });

      const data = (await res.json()) as { ok: boolean; code?: string };
      if (!res.ok || !data.ok) {
        setErrorBanner(translateErr(data.code || "GENERIC_ERROR"));
      } else {
        setOpenSheet(null);
        router.refresh();
      }
    } catch {
      setErrorBanner(tFleet("errors.GENERIC_ERROR"));
    } finally {
      setBusyVehicleId(null);
    }
  };

  const handleSubmitCustomPay = async (
    e: React.FormEvent<HTMLFormElement>,
    v: DailyEntryVehicleCard
  ) => {
    e.preventDefault();
    const parsedAmt = Number(customAmount);
    if (!Number.isInteger(parsedAmt) || parsedAmt < 100) {
      setErrorBanner(translateErr("PAYMENT_TOO_LOW"));
      return;
    }

    setErrorBanner(null);
    setBusyVehicleId(v.id);
    try {
      const res = await fetch("/api/v1/daily-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PAY",
          vehicleId: v.id,
          date: selectedDate,
          paidAmount: parsedAmt,
          method: payMethod,
          handedOverById: handedOverById || undefined,
          note: entryNote.trim() || undefined,
          idempotencyKey:
            pendingIdempotencyKey || makeClientIdempotencyKey("pay"),
        }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!res.ok || !data.ok) {
        const firstErr = data.fieldErrors
          ? Object.values(data.fieldErrors)[0]
          : data.code;
        setErrorBanner(translateErr(firstErr || "GENERIC_ERROR"));
      } else {
        setOpenSheet(null);
        router.refresh();
      }
    } catch {
      setErrorBanner(tFleet("errors.GENERIC_ERROR"));
    } finally {
      setBusyVehicleId(null);
    }
  };

  const handleSubmitMissed = async (
    e: React.FormEvent<HTMLFormElement>,
    v: DailyEntryVehicleCard
  ) => {
    e.preventDefault();
    setErrorBanner(null);
    setBusyVehicleId(v.id);
    try {
      const res = await fetch("/api/v1/daily-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "MARK_MISSED",
          vehicleId: v.id,
          date: selectedDate,
          note: entryNote.trim() || undefined,
        }),
      });

      const data = (await res.json()) as { ok: boolean; code?: string };
      if (!res.ok || !data.ok) {
        setErrorBanner(translateErr(data.code || "GENERIC_ERROR"));
      } else {
        setOpenSheet(null);
        router.refresh();
      }
    } catch {
      setErrorBanner(tFleet("errors.GENERIC_ERROR"));
    } finally {
      setBusyVehicleId(null);
    }
  };

  const badgeVariantForStatus = (
    st: DailyEntryVehicleCard["obligationStatus"]
  ): "paid" | "partial" | "missed" | "neutral" => {
    if (st === "PAID") return "paid";
    if (st === "PARTIAL") return "partial";
    if (st === "MISSED") return "missed";
    return "neutral";
  };

  const isToday = selectedDate === todayInDar;

  return (
    <div data-hydrated={hydrated ? "true" : "false"} className="space-y-6">
      {/* Obsidian Header + Date Switcher */}
      <div className="rounded-2xl border border-[#1F2937] bg-[#0B0F19] p-5 text-white sm:p-7">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              {t("eyebrow")}
            </span>
            <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {t("title")}
            </h1>
            <p className="mt-1 max-w-xl text-sm text-slate-300">
              {t("subtitle")}
            </p>
          </div>

          {/* Date Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="daily-prev-date-btn"
              onClick={() => navigateToDate(addCalendarDays(selectedDate, -1))}
              aria-label={t("prevDay")}
              className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#1F2937] bg-[#111827] text-white transition-colors hover:bg-slate-800"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="relative flex items-center">
              <Input
                type="date"
                max={todayInDar}
                value={selectedDate}
                data-testid="daily-date-input"
                onChange={(e) => navigateToDate(e.target.value)}
                className="font-financial h-12 w-44 border-[#1F2937] bg-[#111827] text-white"
              />
              {isToday && (
                <span className="pointer-events-none ml-2 rounded-md bg-[#10B981]/20 px-2 py-1 text-[11px] font-bold text-[#10B981]">
                  {t("todayBadge")}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={isToday}
              data-testid="daily-next-date-btn"
              onClick={() => navigateToDate(addCalendarDays(selectedDate, 1))}
              aria-label={t("nextDay")}
              className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#1F2937] bg-[#111827] text-white transition-colors hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            {!isToday && (
              <Button
                type="button"
                size="sm"
                onClick={() => navigateToDate(todayInDar)}
                className="h-12 px-3.5 text-xs"
              >
                {t("jumpToday")}
              </Button>
            )}
          </div>
        </div>

        {/* Unlogged Past Dates Quick Pills */}
        {unloggedPastDates.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#1F2937] pt-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              {t("unloggedPillsLabel")}
            </span>
            {unloggedPastDates.map((dStr) => (
              <button
                key={dStr}
                type="button"
                onClick={() => navigateToDate(dStr)}
                className={cn(
                  "font-financial rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors",
                  selectedDate === dStr
                    ? "border-amber-400 bg-amber-400 text-[#0B0F19]"
                    : "border-amber-400/40 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20"
                )}
              >
                {formatDisplayDate(dStr)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card>
          <CardHeader className="p-4 pb-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("kpiExpected")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p
              data-testid="daily-kpi-expected"
              className="font-financial text-lg font-extrabold text-[#0B0F19] sm:text-xl"
            >
              TZS {formatTzsAmount(summary.expectedForDate)}/=
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("kpiCollected")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p
              data-testid="daily-kpi-collected"
              className="font-financial text-lg font-extrabold text-[#0F766E] sm:text-xl"
            >
              TZS {formatTzsAmount(summary.collectedForDate)}/=
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("kpiPendingCount")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="font-financial text-lg font-extrabold text-[#0B0F19] sm:text-xl">
              {summary.pendingVehiclesForDate}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("kpiFleetArrears")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p
              data-testid="daily-kpi-arrears"
              className={cn(
                "font-financial text-lg font-extrabold sm:text-xl",
                summary.totalFleetArrears > 0
                  ? "text-[#991B1B]"
                  : "text-[#065F46]"
              )}
            >
              TZS {formatTzsAmount(summary.totalFleetArrears)}/=
            </p>
          </CardContent>
        </Card>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Vehicle Daily Entry Cards */}
      {vehicles.length === 0 ? (
        <Card className="p-8 text-center">
          <CarFront className="mx-auto h-10 w-10 text-[#0F766E]" />
          <h2 className="mt-3 text-lg font-extrabold text-[#0B0F19]">
            {t("emptyFleetTitle")}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#4B5563]">
            {t("emptyFleetDesc")}
          </p>
          <Button asChild size="lg" className="mt-5 h-12">
            <Link href="/app/vehicles">{t("goToVehiclesBtn")}</Link>
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {vehicles.map((v) => {
            const isBusy = busyVehicleId === v.id;
            const sheetForThis =
              openSheet?.vehicleId === v.id ? openSheet.mode : null;
            const canQuickPay =
              v.expectedAmount > 0 && v.remainingAmount > 0;
            const canMarkMissed =
              v.expectedAmount > 0 &&
              v.paidAmount === 0 &&
              v.obligationStatus !== "MISSED";

            return (
              <Card
                key={v.id}
                data-testid={`daily-card-${v.plateNumber}`}
                className="overflow-hidden border-[#E5E7EB]"
              >
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-bold uppercase text-[#374151]">
                          {tFleet(`types.${v.type}`)}
                        </span>
                        <Link
                          href={`/app/vehicles/${v.id}`}
                          className="font-financial text-lg font-extrabold text-[#0B0F19] hover:text-[#0F766E] hover:underline"
                        >
                          {v.plateNumber}
                        </Link>
                      </div>
                      <p className="mt-1 text-xs text-[#4B5563]">
                        {v.nickname ? `${v.nickname} • ` : ""}
                        {v.activeCrew.length > 0
                          ? v.activeCrew.map((c) => c.name).join(" & ")
                          : tFleet("list.unassignedDriver")}
                      </p>
                    </div>

                    <Badge
                      data-testid={`daily-status-${v.plateNumber}`}
                      variant={badgeVariantForStatus(v.obligationStatus)}
                    >
                      {tFleet(`obligationStatuses.${v.obligationStatus}`)}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Financial Metrics Row */}
                  <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3">
                    <div>
                      <p className="text-[11px] font-semibold text-[#6B7280]">
                        {t("expectedLabel")}
                      </p>
                      <p className="font-financial mt-0.5 text-sm font-extrabold text-[#0B0F19] sm:text-base">
                        {formatTzsAmount(v.expectedAmount)}/=
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-[#6B7280]">
                        {t("paidTodayLabel")}
                      </p>
                      <p className="font-financial mt-0.5 text-sm font-extrabold text-[#0F766E] sm:text-base">
                        {formatTzsAmount(v.paidAmount)}/=
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-[#6B7280]">
                        {t("vehicleArrearsLabel")}
                      </p>
                      <p
                        className={cn(
                          "font-financial mt-0.5 text-sm font-extrabold sm:text-base",
                          v.totalVehicleArrears > 0
                            ? "text-[#991B1B]"
                            : "text-[#065F46]"
                        )}
                      >
                        {formatTzsAmount(v.totalVehicleArrears)}/=
                      </p>
                    </div>
                  </div>

                  {!v.isScheduledDueDay && (
                    <p className="text-xs italic text-[#6B7280]">
                      {t("nonDueDayNote", {
                        freq: tFleet(`frequencies.${v.frequency}`),
                      })}
                    </p>
                  )}

                  {v.obligationStatus === "MISSED" && v.obligationNote && (
                    <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                      {v.obligationNote}
                    </p>
                  )}

                  {/* Recorded Payments List for Selected Date */}
                  {v.payments.length > 0 && (
                    <div className="space-y-1.5 border-t border-[#E5E7EB] pt-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                        {t("paymentsRecordedLabel")}
                      </p>
                      {v.payments.map((p) => (
                        <div
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAFAFA] px-3 py-2 text-xs"
                        >
                          <span className="text-[#374151]">
                            {t(`methods.${p.method}`)}
                            {p.handedOverByName ? ` • ${p.handedOverByName}` : ""}
                            {p.note ? ` (${p.note})` : ""}
                          </span>
                          <span className="font-financial font-bold text-[#065F46]">
                            TZS {formatTzsAmount(p.effectiveAmount)}/=
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 48px+ Mobile Thumb-Zone Action Buttons */}
                  {!sheetForThis && (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {canQuickPay && (
                        <Button
                          type="button"
                          size="lg"
                          disabled={isBusy}
                          data-testid={`btn-paid-${v.plateNumber}`}
                          onClick={() => handleQuickFullPaid(v)}
                          className="h-12 w-full bg-[#0F766E] hover:bg-[#0D655E]"
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                          {t("paidBtn")} ({formatTzsAmount(v.remainingAmount)}/=)
                        </Button>
                      )}

                      <Button
                        type="button"
                        size="lg"
                        variant="outline"
                        disabled={isBusy}
                        data-testid={`btn-partial-${v.plateNumber}`}
                        onClick={() => openCustomPayDrawer(v)}
                        className="h-12 w-full"
                      >
                        {canQuickPay ? (
                          <>
                            <Minus className="h-4 w-4 text-[#92400E]" />
                            {t("partialBtn")}
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4 text-[#0F766E]" />
                            {t("addPaymentBtn")}
                          </>
                        )}
                      </Button>

                      {canMarkMissed && (
                        <Button
                          type="button"
                          size="lg"
                          variant="outline"
                          disabled={isBusy}
                          data-testid={`btn-missed-${v.plateNumber}`}
                          onClick={() => openMissedDrawer(v)}
                          className="h-12 w-full border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2]"
                        >
                          <X className="h-4 w-4" />
                          {t("missedBtn")}
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Inline Partial / Custom Payment Drawer */}
                  {sheetForThis === "PAY" && (
                    <form
                      onSubmit={(e) => handleSubmitCustomPay(e, v)}
                      noValidate
                      className="space-y-4 rounded-xl border border-[#0F766E]/40 bg-[#FAFAFA] p-4"
                    >
                      <div>
                        <CardTitle className="text-base">
                          {t("sheet.payTitle", { plate: v.plateNumber })}
                        </CardTitle>
                        <p className="mt-0.5 text-xs text-[#4B5563]">
                          {t("sheet.paySubtitle")}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor={`pay-amt-${v.id}`}>
                            {t("sheet.amountLabel")}
                          </Label>
                          <Input
                            id={`pay-amt-${v.id}`}
                            type="number"
                            inputMode="numeric"
                            min={100}
                            step={500}
                            className="font-financial"
                            value={customAmount}
                            onChange={(e) => setCustomAmount(e.target.value)}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor={`pay-method-${v.id}`}>
                            {t("sheet.methodLabel")}
                          </Label>
                          <select
                            id={`pay-method-${v.id}`}
                            value={payMethod}
                            onChange={(e) =>
                              setPayMethod(
                                e.target.value as "CASH" | "MOBILE_MONEY"
                              )
                            }
                            className="flex h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-base text-[#0B0F19]"
                          >
                            <option value="CASH">{t("methods.CASH")}</option>
                            <option value="MOBILE_MONEY">
                              {t("methods.MOBILE_MONEY")}
                            </option>
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor={`pay-crew-${v.id}`}>
                            {t("sheet.handedByLabel")}
                          </Label>
                          <select
                            id={`pay-crew-${v.id}`}
                            value={handedOverById}
                            onChange={(e) => setHandedOverById(e.target.value)}
                            className="flex h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-base text-[#0B0F19]"
                          >
                            <option value="">{t("sheet.noCrewOption")}</option>
                            {v.activeCrew.map((c) => (
                              <option key={c.personId} value={c.personId}>
                                {c.name} ({tFleet(`roles.${c.role}`)})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor={`pay-note-${v.id}`}>
                            {t("sheet.noteLabel")}
                          </Label>
                          <Input
                            id={`pay-note-${v.id}`}
                            placeholder={t("sheet.notePlaceholder")}
                            value={entryNote}
                            onChange={(e) => setEntryNote(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setOpenSheet(null)}
                          className="h-12"
                        >
                          {t("sheet.cancelBtn")}
                        </Button>
                        <Button
                          type="submit"
                          disabled={isBusy}
                          data-testid={`confirm-custom-pay-${v.plateNumber}`}
                          className="h-12 px-5"
                        >
                          {isBusy ? t("sheet.savingBtn") : t("sheet.confirmPayBtn")}
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* Inline Mark Missed Drawer */}
                  {sheetForThis === "MISSED" && (
                    <form
                      onSubmit={(e) => handleSubmitMissed(e, v)}
                      noValidate
                      className="space-y-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2]/60 p-4"
                    >
                      <div>
                        <CardTitle className="text-base text-[#991B1B]">
                          {t("sheet.missedTitle", { plate: v.plateNumber })}
                        </CardTitle>
                        <p className="mt-0.5 text-xs text-[#991B1B]/80">
                          {t("sheet.missedSubtitle")}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor={`missed-note-${v.id}`}>
                          {t("sheet.missedNoteLabel")}
                        </Label>
                        <Input
                          id={`missed-note-${v.id}`}
                          placeholder={t("sheet.missedNotePlaceholder")}
                          value={entryNote}
                          onChange={(e) => setEntryNote(e.target.value)}
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setOpenSheet(null)}
                          className="h-12"
                        >
                          {t("sheet.cancelBtn")}
                        </Button>
                        <Button
                          type="submit"
                          variant="destructive"
                          disabled={isBusy}
                          data-testid={`confirm-missed-${v.plateNumber}`}
                          className="h-12 bg-[#991B1B] px-5 text-white hover:bg-[#7F1D1D]"
                        >
                          {isBusy
                            ? t("sheet.savingBtn")
                            : t("sheet.confirmMissedBtn")}
                        </Button>
                      </div>
                    </form>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
