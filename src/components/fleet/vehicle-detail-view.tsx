"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeft,
  Calendar,
  ChevronDown,
  ChevronUp,
  Edit3,
  Loader2,
  Phone,
  Plus,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { formatDisplayDate, formatTzsAmount } from "@/lib/dates";
import {
  AgreementFields,
  type AgreementDraft,
} from "@/components/fleet/agreement-fields";
import { VehicleVisual } from "@/components/fleet/vehicle-visual";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface VehicleDetailData {
  id: string;
  type: "BODA" | "BAJAJI" | "DALADALA" | "OTHER";
  plateNumber: string;
  nickname: string | null;
  status: "ACTIVE" | "MAINTENANCE" | "INACTIVE";
  supportsConductor: boolean;
  openingArrearsBalance: number;
  totalArrears: number;
  todayPending: number;
  overdueDaysCount: number;
  totalExpenses: number;
  activeAgreement: {
    id: string;
    agreedAmount: number;
    frequency: "DAILY" | "WEEKLY" | "MONTHLY";
    restDays: number[];
    dueDayOfWeek: number | null;
    dueDayOfMonth: number | null;
    effectiveFrom: string;
    effectiveTo: null;
    notes: string | null;
  } | null;
  agreementsHistory: Array<{
    id: string;
    agreedAmount: number;
    frequency: "DAILY" | "WEEKLY" | "MONTHLY";
    restDays: number[];
    dueDayOfWeek: number | null;
    dueDayOfMonth: number | null;
    effectiveFrom: string;
    effectiveTo: string | null;
    notes: string | null;
  }>;
  activeCrew: Array<{
    assignmentId: string;
    role: "DRIVER" | "CONDUCTOR";
    startDate: string;
    person: {
      id: string;
      name: string;
      phone: string;
      nationalId: string | null;
    };
  }>;
  archivedCrew: Array<{
    assignmentId: string;
    role: "DRIVER" | "CONDUCTOR";
    startDate: string;
    endDate: string | null;
    endedAt: string | null;
    person: {
      id: string;
      name: string;
      phone: string;
      nationalId: string | null;
    };
  }>;
  obligations: Array<{
    id: string;
    date: string;
    expectedAmount: number;
    status:
      | "PENDING"
      | "PAID"
      | "PARTIAL"
      | "MISSED"
      | "REST_DAY"
      | "INACTIVE_GARAGE";
    note: string | null;
    payments: Array<{
      id: string;
      paidAmount: number;
      method: "CASH" | "MOBILE_MONEY";
      note: string | null;
      handedOverByName: string | null;
      adjustments: Array<{
        id: string;
        deltaAmount: number;
        reason: string;
      }>;
    }>;
  }>;
  expenses: Array<{
    id: string;
    category: "FUEL" | "REPAIR" | "FINE" | "INSURANCE_LICENSE" | "OTHER";
    amount: number;
    date: string;
    note: string | null;
  }>;
}

interface VehicleDetailViewProps {
  vehicle: VehicleDetailData;
  todayInDar: string;
}

type DetailTab = "agreement" | "crew" | "ledger" | "expenses";

export function VehicleDetailView({
  vehicle,
  todayInDar,
}: VehicleDetailViewProps) {
  const t = useTranslations("fleet");
  const router = useRouter();

  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<DetailTab>("agreement");
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Vehicle metadata & status editing
  const [isEditingVehicle, setIsEditingVehicle] = useState(false);
  const [editPlate, setEditPlate] = useState(vehicle.plateNumber);
  const [editNickname, setEditNickname] = useState(vehicle.nickname ?? "");
  const [editOpeningArrears, setEditOpeningArrears] = useState(
    String(vehicle.openingArrearsBalance)
  );
  const [isUpdatingVehicle, setIsUpdatingVehicle] = useState(false);

  // Agreement renegotiation state
  const [showRenegotiateForm, setShowRenegotiateForm] = useState(false);
  const [newAgreement, setNewAgreement] = useState<AgreementDraft>(() => ({
    agreedAmount: vehicle.activeAgreement
      ? String(vehicle.activeAgreement.agreedAmount)
      : "30000",
    frequency: vehicle.activeAgreement?.frequency ?? "DAILY",
    restDays: vehicle.activeAgreement?.restDays ?? [7],
    dueDayOfWeek: vehicle.activeAgreement?.dueDayOfWeek ?? 7,
    dueDayOfMonth: vehicle.activeAgreement?.dueDayOfMonth ?? 30,
    effectiveFrom: todayInDar,
    notes: "",
  }));
  const [isSavingAgreement, setIsSavingAgreement] = useState(false);

  // Crew assignment state
  const [crewFormRole, setCrewFormRole] = useState<
    "DRIVER" | "CONDUCTOR" | null
  >(null);
  const [crewName, setCrewName] = useState("");
  const [crewPhone, setCrewPhone] = useState("");
  const [crewNida, setCrewNida] = useState("");
  const [crewStartDate, setCrewStartDate] = useState(todayInDar);
  const [isSavingCrew, setIsSavingCrew] = useState(false);
  const [showArchivedCrew, setShowArchivedCrew] = useState(false);

  // Expense quick entry state
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expCategory, setExpCategory] = useState<
    "FUEL" | "REPAIR" | "FINE" | "INSURANCE_LICENSE" | "OTHER"
  >("FUEL");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(todayInDar);
  const [expNote, setExpNote] = useState("");
  const [isSavingExpense, setIsSavingExpense] = useState(false);

  // Audited Adjustment state (immutable Payment corrections)
  const [adjustingPaymentId, setAdjustingPaymentId] = useState<string | null>(
    null
  );
  const [adjDelta, setAdjDelta] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [adjNotifyCrew, setAdjNotifyCrew] = useState(false);
  const [isSavingAdjustment, setIsSavingAdjustment] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const translateErr = (code: string): string => {
    return t.has(`errors.${code}`)
      ? t(`errors.${code}`)
      : t("errors.GENERIC_ERROR");
  };

  const handleStatusChange = async (
    nextStatus: "ACTIVE" | "MAINTENANCE" | "INACTIVE"
  ) => {
    if (nextStatus === vehicle.status || isUpdatingVehicle) return;
    setErrorBanner(null);
    setIsUpdatingVehicle(true);
    try {
      const res = await fetch(`/api/v1/vehicles/${vehicle.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { ok: boolean; code?: string };
      if (!res.ok || !data.ok) {
        setErrorBanner(translateErr(data.code || "GENERIC_ERROR"));
      } else {
        router.refresh();
      }
    } catch {
      setErrorBanner(t("errors.GENERIC_ERROR"));
    } finally {
      setIsUpdatingVehicle(false);
    }
  };

  const handleSaveVehicleEdit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorBanner(null);
    setIsUpdatingVehicle(true);
    try {
      const res = await fetch(`/api/v1/vehicles/${vehicle.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plateNumber: editPlate,
          nickname: editNickname.trim() || null,
          openingArrearsBalance: Math.max(
            0,
            Math.trunc(Number(editOpeningArrears) || 0)
          ),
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
        setIsEditingVehicle(false);
        router.refresh();
      }
    } catch {
      setErrorBanner(t("errors.GENERIC_ERROR"));
    } finally {
      setIsUpdatingVehicle(false);
    }
  };

  const handleSaveNewAgreement = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setErrorBanner(null);
    const parsedAmt = Number(newAgreement.agreedAmount);
    if (!Number.isInteger(parsedAmt) || parsedAmt < 500) {
      setErrorBanner(translateErr("AMOUNT_TOO_LOW"));
      return;
    }

    setIsSavingAgreement(true);
    try {
      const res = await fetch(`/api/v1/vehicles/${vehicle.id}/agreements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agreedAmount: parsedAmt,
          frequency: newAgreement.frequency,
          restDays: newAgreement.restDays,
          dueDayOfWeek: newAgreement.dueDayOfWeek,
          dueDayOfMonth: newAgreement.dueDayOfMonth,
          effectiveFrom: newAgreement.effectiveFrom,
          notes: newAgreement.notes.trim() || undefined,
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
        setShowRenegotiateForm(false);
        router.refresh();
      }
    } catch {
      setErrorBanner(t("errors.GENERIC_ERROR"));
    } finally {
      setIsSavingAgreement(false);
    }
  };

  const handleSaveCrew = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!crewFormRole) return;
    setErrorBanner(null);
    setIsSavingCrew(true);
    try {
      const res = await fetch(`/api/v1/vehicles/${vehicle.id}/crew`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: crewFormRole,
          name: crewName,
          phone: crewPhone,
          nationalId: crewNida.trim() || undefined,
          startDate: crewStartDate,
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
        setCrewFormRole(null);
        setCrewName("");
        setCrewPhone("");
        setCrewNida("");
        router.refresh();
      }
    } catch {
      setErrorBanner(t("errors.GENERIC_ERROR"));
    } finally {
      setIsSavingCrew(false);
    }
  };

  const handleArchiveCrew = async (assignmentId: string) => {
    setErrorBanner(null);
    setIsSavingCrew(true);
    try {
      const res = await fetch(`/api/v1/vehicles/${vehicle.id}/crew`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId }),
      });
      const data = (await res.json()) as { ok: boolean; code?: string };
      if (!res.ok || !data.ok) {
        setErrorBanner(translateErr(data.code || "GENERIC_ERROR"));
      } else {
        router.refresh();
      }
    } catch {
      setErrorBanner(t("errors.GENERIC_ERROR"));
    } finally {
      setIsSavingCrew(false);
    }
  };

  const handleSaveExpense = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorBanner(null);
    const parsedAmt = Number(expAmount);
    if (!Number.isInteger(parsedAmt) || parsedAmt < 500) {
      setErrorBanner(translateErr("AMOUNT_TOO_LOW"));
      return;
    }
    setIsSavingExpense(true);
    try {
      const res = await fetch(`/api/v1/vehicles/${vehicle.id}/expenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: expCategory,
          amount: parsedAmt,
          date: expDate,
          note: expNote.trim() || undefined,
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
        setShowExpenseForm(false);
        setExpAmount("");
        setExpNote("");
        router.refresh();
      }
    } catch {
      setErrorBanner(t("errors.GENERIC_ERROR"));
    } finally {
      setIsSavingExpense(false);
    }
  };

  const handleSaveAdjustment = async (
    e: React.FormEvent<HTMLFormElement>,
    paymentId: string
  ) => {
    e.preventDefault();
    setErrorBanner(null);
    const parsedDelta = Number(adjDelta);
    if (!Number.isInteger(parsedDelta) || parsedDelta === 0) {
      setErrorBanner(translateErr("ADJUSTMENT_ZERO_INVALID"));
      return;
    }
    if (adjReason.trim().length < 3) {
      setErrorBanner(translateErr("ADJUSTMENT_REASON_REQUIRED"));
      return;
    }

    setIsSavingAdjustment(true);
    try {
      const res = await fetch(`/api/v1/payments/${paymentId}/adjustments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deltaAmount: parsedDelta,
          reason: adjReason.trim(),
          notifyCrew: adjNotifyCrew,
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
        setAdjustingPaymentId(null);
        setAdjDelta("");
        setAdjReason("");
        setAdjNotifyCrew(false);
        router.refresh();
      }
    } catch {
      setErrorBanner(t("errors.GENERIC_ERROR"));
    } finally {
      setIsSavingAdjustment(false);
    }
  };

  const activeDriver =
    vehicle.activeCrew.find((c) => c.role === "DRIVER") ?? null;
  const activeConductor =
    vehicle.activeCrew.find((c) => c.role === "CONDUCTOR") ?? null;

  return (
    <div data-hydrated={hydrated ? "true" : "false"} className="space-y-6">
      <div>
        <Link
          href="/app/vehicles"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("detail.backToFleet")}
        </Link>
      </div>

      {/* Obsidian Control Header */}
      <div className="rounded-2xl border border-[#1F2937] bg-[#0B0F19] p-6 text-white sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-center gap-4">
            <VehicleVisual
              type={vehicle.type}
              size="xl"
              priority
              decorative
              className="border-slate-700 bg-white/95"
            />
            <div>
              <span className="inline-block rounded-md border border-slate-700 bg-[#111827] px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-[#10B981]">
                {t(`types.${vehicle.type}`)}
              </span>
              <h1
                data-testid="detail-plate-heading"
                className="font-financial mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
              >
                {vehicle.plateNumber}
              </h1>
              {vehicle.nickname && (
                <p className="mt-1 text-sm text-slate-300">{vehicle.nickname}</p>
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setIsEditingVehicle((prev) => !prev)}
            className="h-10 self-start"
          >
            <Edit3 className="h-3.5 w-3.5" />
            {isEditingVehicle
              ? t("detail.cancelEditBtn")
              : t("detail.editVehicleBtn")}
          </Button>
        </div>

        {/* Inline Edit Vehicle Metadata Form */}
        {isEditingVehicle && (
          <form
            onSubmit={handleSaveVehicleEdit}
            className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-[#1F2937] bg-[#111827] p-4 sm:grid-cols-3"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                {t("createForm.plateLabel")}
              </label>
              <Input
                value={editPlate}
                onChange={(e) => setEditPlate(e.target.value.toUpperCase())}
                className="font-financial mt-1 h-11 uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                {t("createForm.nicknameLabel")}
              </label>
              <Input
                value={editNickname}
                onChange={(e) => setEditNickname(e.target.value)}
                className="mt-1 h-11"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                {t("createForm.openingArrearsLabel")}
              </label>
              <Input
                type="number"
                min={0}
                value={editOpeningArrears}
                onChange={(e) => setEditOpeningArrears(e.target.value)}
                className="font-financial mt-1 h-11"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <Button type="submit" disabled={isUpdatingVehicle} className="h-11">
                {isUpdatingVehicle
                  ? t("detail.savingBtn")
                  : t("detail.saveVehicleBtn")}
              </Button>
            </div>
          </form>
        )}

        {/* 1-Tap Status Switcher */}
        <div className="mt-5 border-t border-[#1F2937] pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t("detail.statusSwitchLabel")}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {(["ACTIVE", "MAINTENANCE", "INACTIVE"] as const).map((st) => {
              const selected = vehicle.status === st;
              return (
                <button
                  key={st}
                  type="button"
                  disabled={isUpdatingVehicle}
                  data-testid={`status-toggle-${st}`}
                  onClick={() => handleStatusChange(st)}
                  className={cn(
                    "inline-flex h-11 items-center rounded-xl border px-4 text-xs font-bold transition-colors",
                    selected
                      ? st === "ACTIVE"
                        ? "border-[#10B981] bg-[#10B981] text-[#0B0F19]"
                        : "border-amber-400 bg-amber-400 text-[#0B0F19]"
                      : "border-[#1F2937] bg-[#111827] text-slate-300 hover:bg-slate-800"
                  )}
                >
                  {t(`statuses.${st}`)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {vehicle.status !== "ACTIVE" && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{t("detail.garageBanner")}</span>
        </div>
      )}

      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Card>
          <CardHeader className="p-4 pb-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("detail.kpiRate")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            {vehicle.activeAgreement ? (
              <p
                data-testid="detail-active-rate"
                className="font-financial text-lg font-extrabold text-[#0B0F19] sm:text-xl"
              >
                TZS {formatTzsAmount(vehicle.activeAgreement.agreedAmount)}/=
                <span className="ml-1 font-sans text-xs font-medium text-[#4B5563]">
                  {t(`frequenciesShort.${vehicle.activeAgreement.frequency}`)}
                </span>
              </p>
            ) : (
              <p className="text-sm text-[#6B7280]">—</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("detail.kpiOpeningArrears")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="font-financial text-lg font-extrabold text-[#0B0F19] sm:text-xl">
              TZS {formatTzsAmount(vehicle.openingArrearsBalance)}/=
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("detail.kpiTotalArrears")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p
              className={cn(
                "font-financial text-lg font-extrabold sm:text-xl",
                vehicle.totalArrears > 0 ? "text-[#991B1B]" : "text-[#065F46]"
              )}
            >
              TZS {formatTzsAmount(vehicle.totalArrears)}/=
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("detail.kpiTotalExpenses")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="font-financial text-lg font-extrabold text-[#0B0F19] sm:text-xl">
              TZS {formatTzsAmount(vehicle.totalExpenses)}/=
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Mobile-Scrollable 48px Tab Bar */}
      <div
        role="tablist"
        className="grid grid-cols-4 gap-1.5 rounded-xl border border-[#E5E7EB] bg-white p-1.5"
      >
        {(["agreement", "crew", "ledger", "expenses"] as const).map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`tab-${tab}`}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "flex min-h-[44px] items-center justify-center rounded-lg px-2 text-xs font-bold transition-colors sm:text-sm",
                active
                  ? "bg-[#0F766E] text-white shadow-sm"
                  : "text-[#4B5563] hover:bg-[#FAFAFA] hover:text-[#0B0F19]"
              )}
            >
              {t(`detail.tabs.${tab}`)}
            </button>
          );
        })}
      </div>

      {/* TAB 1: AGREEMENT */}
      {activeTab === "agreement" && (
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle>{t("detail.agreementTab.activeTitle")}</CardTitle>
                {vehicle.activeAgreement && (
                  <p className="font-financial mt-1 text-xs text-[#6B7280]">
                    {t("detail.agreementTab.effectiveSince")}{" "}
                    {formatDisplayDate(vehicle.activeAgreement.effectiveFrom)}
                  </p>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                data-testid="toggle-renegotiate-btn"
                onClick={() => setShowRenegotiateForm((prev) => !prev)}
                className="h-11 self-start"
              >
                <RefreshCw className="h-4 w-4 text-[#0F766E]" />
                {t("detail.agreementTab.renegotiateBtn")}
              </Button>
            </CardHeader>

            {vehicle.activeAgreement && (
              <CardContent className="space-y-3 text-sm">
                <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-financial text-2xl font-extrabold text-[#0B0F19]">
                      TZS{" "}
                      {formatTzsAmount(vehicle.activeAgreement.agreedAmount)}/=
                    </span>
                    <Badge variant="teal">
                      {t(`frequencies.${vehicle.activeAgreement.frequency}`)}
                    </Badge>
                  </div>

                  <div className="mt-3 text-xs text-[#374151]">
                    {vehicle.activeAgreement.frequency === "DAILY" && (
                      <p>
                        <span className="font-semibold">
                          {t("detail.agreementTab.restDays")}
                        </span>{" "}
                        {vehicle.activeAgreement.restDays.length > 0
                          ? vehicle.activeAgreement.restDays
                              .map((d) => t(`weekdays.${d}`))
                              .join(", ")
                          : t("detail.agreementTab.noRestDays")}
                      </p>
                    )}
                    {vehicle.activeAgreement.frequency === "WEEKLY" && (
                      <p>
                        <span className="font-semibold">
                          {t("detail.agreementTab.weeklyDue")}
                        </span>{" "}
                        {t(
                          `weekdays.${vehicle.activeAgreement.dueDayOfWeek ?? 7}`
                        )}
                      </p>
                    )}
                    {vehicle.activeAgreement.frequency === "MONTHLY" && (
                      <p>
                        {t("detail.agreementTab.monthlyDue", {
                          day: vehicle.activeAgreement.dueDayOfMonth ?? 30,
                        })}
                      </p>
                    )}
                    {vehicle.activeAgreement.notes && (
                      <p className="mt-2 italic text-[#4B5563]">
                        &ldquo;{vehicle.activeAgreement.notes}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            )}
          </Card>

          {showRenegotiateForm && (
            <Card className="border-[#0F766E]/40">
              <CardHeader>
                <CardTitle>
                  {t("detail.agreementTab.renegotiateTitle")}
                </CardTitle>
                <p className="text-sm text-[#4B5563]">
                  {t("detail.agreementTab.renegotiateDesc")}
                </p>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleSaveNewAgreement}
                  noValidate
                  className="space-y-4"
                >
                  <AgreementFields
                    idPrefix="reneg-ag"
                    value={newAgreement}
                    onChange={setNewAgreement}
                  />
                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowRenegotiateForm(false)}
                      className="h-12"
                    >
                      {t("detail.cancelEditBtn")}
                    </Button>
                    <Button
                      type="submit"
                      disabled={isSavingAgreement}
                      data-testid="save-new-agreement-btn"
                      className="h-12 px-6"
                    >
                      {isSavingAgreement ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {t("detail.savingBtn")}
                        </>
                      ) : (
                        t("detail.agreementTab.saveAgreementBtn")
                      )}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Agreement History Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t("detail.agreementTab.historyTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {vehicle.agreementsHistory.map((ag) => (
                <div
                  key={ag.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] p-3.5 text-sm"
                >
                  <div>
                    <p className="font-financial font-bold text-[#0B0F19]">
                      TZS {formatTzsAmount(ag.agreedAmount)}/={" "}
                      <span className="font-sans text-xs font-medium text-[#4B5563]">
                        ({t(`frequencies.${ag.frequency}`)})
                      </span>
                    </p>
                    <p className="font-financial mt-0.5 text-xs text-[#6B7280]">
                      {ag.effectiveTo
                        ? t("detail.agreementTab.closedRange", {
                            from: formatDisplayDate(ag.effectiveFrom),
                            to: formatDisplayDate(ag.effectiveTo),
                          })
                        : `${t("detail.agreementTab.effectiveSince")} ${formatDisplayDate(
                            ag.effectiveFrom
                          )}`}
                    </p>
                  </div>
                  {ag.effectiveTo === null ? (
                    <Badge variant="paid">
                      {t("detail.agreementTab.activeBadge")}
                    </Badge>
                  ) : (
                    <Badge variant="neutral">CLOSED</Badge>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: CREW */}
      {activeTab === "crew" && (
        <div className="space-y-5">
          <div
            className={cn(
              "grid grid-cols-1 gap-4",
              vehicle.supportsConductor && "md:grid-cols-2"
            )}
          >
            {/* Driver Card */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    {t("detail.crewTab.driverCardTitle")}
                  </CardTitle>
                  <Badge variant="teal">{t("roles.DRIVER")}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {activeDriver ? (
                  <div
                    data-testid="active-driver-card"
                    className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-sm"
                  >
                    <p className="text-base font-extrabold text-[#0B0F19]">
                      {activeDriver.person.name}
                    </p>
                    <p className="font-financial text-xs text-[#374151]">
                      {activeDriver.person.phone}
                    </p>
                    {activeDriver.person.nationalId && (
                      <p className="font-financial text-xs text-[#6B7280]">
                        {t("detail.crewTab.nida")}{" "}
                        {activeDriver.person.nationalId}
                      </p>
                    )}
                    <p className="font-financial text-xs text-[#6B7280]">
                      {t("detail.crewTab.since")}{" "}
                      {formatDisplayDate(activeDriver.startDate)}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-2">
                      <Button asChild size="sm" variant="outline">
                        <a href={`tel:${activeDriver.person.phone}`}>
                          <Phone className="h-3.5 w-3.5 text-[#0F766E]" />
                          {t("detail.crewTab.callBtn")}
                        </a>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        data-testid="archive-driver-btn"
                        disabled={isSavingCrew}
                        onClick={() =>
                          handleArchiveCrew(activeDriver.assignmentId)
                        }
                      >
                        <Archive className="h-3.5 w-3.5" />
                        {t("detail.crewTab.unassignBtn")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-[#D1D5DB] p-4 text-sm italic text-[#6B7280]">
                    {t("detail.crewTab.notAssigned")}
                  </p>
                )}

                <Button
                  type="button"
                  data-testid="open-assign-driver-btn"
                  onClick={() => setCrewFormRole("DRIVER")}
                  className="h-12 w-full"
                >
                  <UserPlus className="h-4 w-4" />
                  {activeDriver
                    ? t("detail.crewTab.replaceBtn", {
                        role: t("roles.DRIVER"),
                      })
                    : t("detail.crewTab.assignBtn", {
                        role: t("roles.DRIVER"),
                      })}
                </Button>
              </CardContent>
            </Card>

            {/* Conductor Card (Daladala & Other) */}
            {vehicle.supportsConductor && (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">
                      {t("detail.crewTab.conductorCardTitle")}
                    </CardTitle>
                    <Badge variant="neutral">{t("roles.CONDUCTOR")}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {activeConductor ? (
                    <div
                      data-testid="active-conductor-card"
                      className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-sm"
                    >
                      <p className="text-base font-extrabold text-[#0B0F19]">
                        {activeConductor.person.name}
                      </p>
                      <p className="font-financial text-xs text-[#374151]">
                        {activeConductor.person.phone}
                      </p>
                      <p className="font-financial text-xs text-[#6B7280]">
                        {t("detail.crewTab.since")}{" "}
                        {formatDisplayDate(activeConductor.startDate)}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-2">
                        <Button asChild size="sm" variant="outline">
                          <a href={`tel:${activeConductor.person.phone}`}>
                            <Phone className="h-3.5 w-3.5 text-[#0F766E]" />
                            {t("detail.crewTab.callBtn")}
                          </a>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isSavingCrew}
                          onClick={() =>
                            handleArchiveCrew(activeConductor.assignmentId)
                          }
                        >
                          <Archive className="h-3.5 w-3.5" />
                          {t("detail.crewTab.unassignBtn")}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-xl border border-dashed border-[#D1D5DB] p-4 text-sm italic text-[#6B7280]">
                      {t("detail.crewTab.notAssigned")}
                    </p>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    data-testid="open-assign-conductor-btn"
                    onClick={() => setCrewFormRole("CONDUCTOR")}
                    className="h-12 w-full"
                  >
                    <UserPlus className="h-4 w-4 text-[#0F766E]" />
                    {activeConductor
                      ? t("detail.crewTab.replaceBtn", {
                          role: t("roles.CONDUCTOR"),
                        })
                      : t("detail.crewTab.assignBtn", {
                          role: t("roles.CONDUCTOR"),
                        })}
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Assign / Replace Crew Form */}
          {crewFormRole && (
            <Card className="border-[#0F766E]/40">
              <CardHeader>
                <CardTitle>
                  {t("detail.crewTab.formTitle", {
                    role: t(`roles.${crewFormRole}`),
                  })}
                </CardTitle>
                <p className="text-sm text-[#4B5563]">
                  {t("detail.crewTab.formDesc")}
                </p>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleSaveCrew}
                  noValidate
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="crew-name">
                      {t("detail.crewTab.nameLabel")}
                    </Label>
                    <Input
                      id="crew-name"
                      placeholder={t("detail.crewTab.namePlaceholder")}
                      value={crewName}
                      onChange={(e) => setCrewName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="crew-phone">
                      {t("detail.crewTab.phoneLabel")}
                    </Label>
                    <Input
                      id="crew-phone"
                      type="tel"
                      className="font-financial"
                      placeholder={t("detail.crewTab.phonePlaceholder")}
                      value={crewPhone}
                      onChange={(e) => setCrewPhone(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="crew-nida">
                      {t("detail.crewTab.nidaLabel")}
                    </Label>
                    <Input
                      id="crew-nida"
                      className="font-financial"
                      placeholder={t("detail.crewTab.nidaPlaceholder")}
                      value={crewNida}
                      onChange={(e) => setCrewNida(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="crew-start">
                      {t("detail.crewTab.startDateLabel")}
                    </Label>
                    <Input
                      id="crew-start"
                      type="date"
                      className="font-financial"
                      value={crewStartDate}
                      onChange={(e) => setCrewStartDate(e.target.value)}
                    />
                  </div>
                  <div className="flex justify-end gap-2 sm:col-span-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCrewFormRole(null)}
                      className="h-12"
                    >
                      {t("detail.cancelEditBtn")}
                    </Button>
                    <Button
                      type="submit"
                      disabled={isSavingCrew}
                      data-testid="submit-crew-btn"
                      className="h-12 px-6"
                    >
                      {isSavingCrew
                        ? t("detail.savingBtn")
                        : t("detail.crewTab.saveCrewBtn")}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Archived Crew Log */}
          {vehicle.archivedCrew.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <button
                  type="button"
                  data-testid="toggle-archived-crew-btn"
                  onClick={() => setShowArchivedCrew((prev) => !prev)}
                  className="flex w-full items-center justify-between text-left text-sm font-bold text-[#0B0F19]"
                >
                  <span>
                    {t("detail.crewTab.historyToggle", {
                      count: vehicle.archivedCrew.length,
                    })}
                  </span>
                  {showArchivedCrew ? (
                    <ChevronUp className="h-4 w-4 text-[#6B7280]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#6B7280]" />
                  )}
                </button>
              </CardHeader>
              {showArchivedCrew && (
                <CardContent className="space-y-2.5">
                  {vehicle.archivedCrew.map((arc) => (
                    <div
                      key={arc.assignmentId}
                      data-testid="archived-crew-row"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3 text-xs"
                    >
                      <div>
                        <span className="font-bold text-[#0B0F19]">
                          {arc.person.name}
                        </span>{" "}
                        <span className="text-[#6B7280]">
                          ({t(`roles.${arc.role}`)})
                        </span>
                        <p className="font-financial mt-0.5 text-[#6B7280]">
                          {arc.person.phone}
                        </p>
                      </div>
                      <span className="font-financial text-[#4B5563]">
                        {t("detail.crewTab.archivedRange", {
                          from: formatDisplayDate(arc.startDate),
                          to: arc.endDate ? formatDisplayDate(arc.endDate) : "—",
                        })}
                      </span>
                    </div>
                  ))}
                </CardContent>
              )}
            </Card>
          )}
        </div>
      )}

      {/* TAB 3: LEDGER */}
      {activeTab === "ledger" && (
        <Card>
          <CardHeader>
            <CardTitle>{t("detail.ledgerTab.title")}</CardTitle>
            {vehicle.openingArrearsBalance > 0 && (
              <p className="font-financial text-xs font-semibold text-[#92400E]">
                {t("detail.ledgerTab.openingBalanceNote", {
                  amount: formatTzsAmount(vehicle.openingArrearsBalance),
                })}
              </p>
            )}
          </CardHeader>
          <CardContent>
            {vehicle.obligations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D1D5DB] p-6 text-center">
                <Calendar className="mx-auto h-6 w-6 text-[#0F766E]" />
                <p className="mt-2 text-sm font-bold text-[#0B0F19]">
                  {t("detail.ledgerTab.emptyTitle")}
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#6B7280]">
                  {t("detail.ledgerTab.emptyDesc")}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {vehicle.obligations.map((ob) => {
                  const paidSum = ob.payments.reduce(
                    (s, p) =>
                      s +
                      p.paidAmount +
                      p.adjustments.reduce((a, adj) => a + adj.deltaAmount, 0),
                    0
                  );
                  return (
                    <div
                      key={ob.id}
                      className="space-y-3 rounded-xl border border-[#E5E7EB] p-4 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-financial font-bold text-[#0B0F19]">
                            {formatDisplayDate(ob.date)}
                          </p>
                          <p className="font-financial text-xs text-[#6B7280]">
                            {t("detail.ledgerTab.expected")} TZS{" "}
                            {formatTzsAmount(ob.expectedAmount)}/= •{" "}
                            {t("detail.ledgerTab.paid")} TZS{" "}
                            {formatTzsAmount(paidSum)}/=
                          </p>
                          {ob.note && (
                            <p className="mt-0.5 text-xs italic text-[#991B1B]">
                              {ob.note}
                            </p>
                          )}
                        </div>
                        <Badge
                          variant={
                            ob.status === "PAID"
                              ? "paid"
                              : ob.status === "PARTIAL"
                                ? "partial"
                                : ob.status === "MISSED"
                                  ? "missed"
                                  : "neutral"
                          }
                        >
                          {t(`obligationStatuses.${ob.status}`)}
                        </Badge>
                      </div>

                      {ob.payments.length > 0 && (
                        <div className="space-y-2 border-t border-[#E5E7EB] pt-2.5">
                          {ob.payments.map((p) => {
                            const isAdjOpen = adjustingPaymentId === p.id;
                            return (
                              <div
                                key={p.id}
                                className="space-y-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <div>
                                    <span className="font-financial font-bold text-[#0B0F19]">
                                      TZS {formatTzsAmount(p.paidAmount)}/=
                                    </span>{" "}
                                    <span className="text-[#4B5563]">
                                      ({p.method}
                                      {p.handedOverByName
                                        ? ` • ${p.handedOverByName}`
                                        : ""}
                                      )
                                    </span>
                                    {p.note && (
                                      <p className="text-[#6B7280]">{p.note}</p>
                                    )}
                                  </div>

                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    data-testid={`open-adjust-btn-${p.id}`}
                                    onClick={() => {
                                      setAdjustingPaymentId(
                                        isAdjOpen ? null : p.id
                                      );
                                      setAdjDelta("");
                                      setAdjReason("");
                                      setAdjNotifyCrew(false);
                                    }}
                                    className="h-8 text-xs"
                                  >
                                    {t("detail.ledgerTab.addAdjustmentBtn")}
                                  </Button>
                                </div>

                                {p.adjustments.length > 0 && (
                                  <div className="space-y-1 border-t border-[#E5E7EB] pt-1.5 text-[11px]">
                                    {p.adjustments.map((adj) => (
                                      <div
                                        key={adj.id}
                                        data-testid="adjustment-row"
                                        className="flex items-center justify-between text-[#4B5563]"
                                      >
                                        <span>{adj.reason}</span>
                                        <span className="font-financial font-semibold">
                                          {adj.deltaAmount > 0 ? "+" : ""}
                                          {formatTzsAmount(adj.deltaAmount)}/=
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {isAdjOpen && (
                                  <form
                                    onSubmit={(e) =>
                                      handleSaveAdjustment(e, p.id)
                                    }
                                    noValidate
                                    className="space-y-3 rounded-lg border border-[#0F766E]/40 bg-white p-3"
                                  >
                                    <p className="text-xs font-bold text-[#0B0F19]">
                                      {t("detail.ledgerTab.adjustmentTitle")}
                                    </p>
                                    <p className="text-[11px] text-[#4B5563]">
                                      {t("detail.ledgerTab.adjustmentDesc")}
                                    </p>

                                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                      <div>
                                        <Label
                                          htmlFor={`adj-delta-${p.id}`}
                                          className="text-xs"
                                        >
                                          {t("detail.ledgerTab.deltaLabel")}
                                        </Label>
                                        <Input
                                          id={`adj-delta-${p.id}`}
                                          type="number"
                                          step={500}
                                          className="font-financial mt-1 h-10"
                                          value={adjDelta}
                                          onChange={(e) =>
                                            setAdjDelta(e.target.value)
                                          }
                                        />
                                      </div>
                                      <div>
                                        <Label
                                          htmlFor={`adj-reason-${p.id}`}
                                          className="text-xs"
                                        >
                                          {t("detail.ledgerTab.reasonLabel")}
                                        </Label>
                                        <Input
                                          id={`adj-reason-${p.id}`}
                                          placeholder={t(
                                            "detail.ledgerTab.reasonPlaceholder"
                                          )}
                                          className="mt-1 h-10"
                                          value={adjReason}
                                          onChange={(e) =>
                                            setAdjReason(e.target.value)
                                          }
                                        />
                                      </div>
                                    </div>

                                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[#374151]">
                                      <input
                                        type="checkbox"
                                        checked={adjNotifyCrew}
                                        onChange={(e) =>
                                          setAdjNotifyCrew(e.target.checked)
                                        }
                                        className="h-4 w-4 rounded border-[#D1D5DB] text-[#0F766E]"
                                      />
                                      <span>
                                        {t("detail.ledgerTab.notifyCrewLabel")}
                                      </span>
                                    </label>

                                    <div className="flex justify-end gap-2">
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                          setAdjustingPaymentId(null)
                                        }
                                      >
                                        {t("detail.cancelEditBtn")}
                                      </Button>
                                      <Button
                                        type="submit"
                                        size="sm"
                                        disabled={isSavingAdjustment}
                                        data-testid="submit-adjustment-btn"
                                      >
                                        {isSavingAdjustment
                                          ? t("detail.savingBtn")
                                          : t(
                                              "detail.ledgerTab.saveAdjustmentBtn"
                                            )}
                                      </Button>
                                    </div>
                                  </form>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 4: EXPENSES */}
      {activeTab === "expenses" && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle>{t("detail.expensesTab.title")}</CardTitle>
                <p className="mt-1 text-xs text-[#4B5563]">
                  {t("detail.expensesTab.subtitle")}
                </p>
              </div>
              <Button
                type="button"
                data-testid="toggle-add-expense-btn"
                onClick={() => setShowExpenseForm((prev) => !prev)}
                className="h-11 self-start"
              >
                <Plus className="h-4 w-4" />
                {t("detail.expensesTab.addBtn")}
              </Button>
            </CardHeader>

            {showExpenseForm && (
              <CardContent className="border-t border-[#E5E7EB] bg-[#FAFAFA] pt-5">
                <form
                  onSubmit={handleSaveExpense}
                  noValidate
                  className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="exp-cat">
                      {t("detail.expensesTab.categoryLabel")}
                    </Label>
                    <select
                      id="exp-cat"
                      value={expCategory}
                      onChange={(e) =>
                        setExpCategory(
                          e.target.value as
                            | "FUEL"
                            | "REPAIR"
                            | "FINE"
                            | "INSURANCE_LICENSE"
                            | "OTHER"
                        )
                      }
                      className="flex h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-base text-[#0B0F19]"
                    >
                      <option value="FUEL">{t("expenseCategories.FUEL")}</option>
                      <option value="REPAIR">
                        {t("expenseCategories.REPAIR")}
                      </option>
                      <option value="FINE">{t("expenseCategories.FINE")}</option>
                      <option value="INSURANCE_LICENSE">
                        {t("expenseCategories.INSURANCE_LICENSE")}
                      </option>
                      <option value="OTHER">
                        {t("expenseCategories.OTHER")}
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="exp-amount">
                      {t("detail.expensesTab.amountLabel")}
                    </Label>
                    <Input
                      id="exp-amount"
                      type="number"
                      min={500}
                      step={500}
                      className="font-financial"
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="exp-date">
                      {t("detail.expensesTab.dateLabel")}
                    </Label>
                    <Input
                      id="exp-date"
                      type="date"
                      className="font-financial"
                      value={expDate}
                      onChange={(e) => setExpDate(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="exp-note">
                      {t("detail.expensesTab.noteLabel")}
                    </Label>
                    <Input
                      id="exp-note"
                      placeholder={t("detail.expensesTab.notePlaceholder")}
                      value={expNote}
                      onChange={(e) => setExpNote(e.target.value)}
                    />
                  </div>

                  <div className="flex justify-end gap-2 sm:col-span-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowExpenseForm(false)}
                      className="h-12"
                    >
                      {t("detail.cancelEditBtn")}
                    </Button>
                    <Button
                      type="submit"
                      disabled={isSavingExpense}
                      data-testid="submit-expense-btn"
                      className="h-12 px-6"
                    >
                      {isSavingExpense
                        ? t("detail.savingBtn")
                        : t("detail.expensesTab.saveBtn")}
                    </Button>
                  </div>
                </form>
              </CardContent>
            )}

            <CardContent className="pt-4">
              {vehicle.expenses.length === 0 ? (
                <p className="text-sm italic text-[#6B7280]">
                  {t("detail.expensesTab.empty")}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {vehicle.expenses.map((exp) => (
                    <div
                      key={exp.id}
                      data-testid="expense-row"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] p-3.5 text-sm"
                    >
                      <div>
                        <span className="font-bold text-[#0B0F19]">
                          {t(`expenseCategories.${exp.category}`)}
                        </span>
                        <p className="font-financial text-xs text-[#6B7280]">
                          {formatDisplayDate(exp.date)}
                          {exp.note ? ` • ${exp.note}` : ""}
                        </p>
                      </div>
                      <span className="font-financial font-extrabold text-[#0B0F19]">
                        TZS {formatTzsAmount(exp.amount)}/=
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
