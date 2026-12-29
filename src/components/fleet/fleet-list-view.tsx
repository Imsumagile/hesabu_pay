"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  ArrowRight,
  CarFront,
  Loader2,
  Phone,
  Plus,
  UserCheck,
  X,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { formatTzsAmount } from "@/lib/dates";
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

export interface FleetListItem {
  id: string;
  type: "BODA" | "BAJAJI" | "DALADALA" | "OTHER";
  plateNumber: string;
  nickname: string | null;
  status: "ACTIVE" | "MAINTENANCE" | "INACTIVE";
  openingArrearsBalance: number;
  totalArrears: number;
  todayPending: number;
  overdueDaysCount: number;
  activeAgreement: {
    id: string;
    agreedAmount: number;
    frequency: "DAILY" | "WEEKLY" | "MONTHLY";
    restDays: number[];
    dueDayOfWeek: number | null;
    dueDayOfMonth: number | null;
    effectiveFrom: string;
  } | null;
  activeDriver: { id: string; name: string; phone: string } | null;
  activeConductor: { id: string; name: string; phone: string } | null;
}

interface FleetListViewProps {
  initialVehicles: FleetListItem[];
  todayInDar: string;
}

export function FleetListView({
  initialVehicles,
  todayInDar,
}: FleetListViewProps) {
  const t = useTranslations("fleet");
  const router = useRouter();

  const [hydrated, setHydrated] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(
    initialVehicles.length === 0
  );
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "MAINTENANCE" | "INACTIVE"
  >("ALL");

  const [type, setType] = useState<"BODA" | "BAJAJI" | "DALADALA" | "OTHER">(
    "BAJAJI"
  );
  const [plateNumber, setPlateNumber] = useState("");
  const [nickname, setNickname] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "MAINTENANCE" | "INACTIVE">(
    "ACTIVE"
  );
  const [openingArrears, setOpeningArrears] = useState("0");
  const [agreement, setAgreement] = useState<AgreementDraft>({
    agreedAmount: "",
    frequency: "DAILY",
    restDays: [7],
    dueDayOfWeek: 7,
    dueDayOfMonth: 30,
    effectiveFrom: todayInDar,
    notes: "",
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const translateErr = (code: string): string => {
    return t.has(`errors.${code}`)
      ? t(`errors.${code}`)
      : t("errors.GENERIC_ERROR");
  };

  const handleCreateVehicle = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFieldErrors({});
    setServerError(null);

    const parsedAmount = Number(agreement.agreedAmount);
    const parsedOpening = Number(openingArrears || "0");

    if (!agreement.agreedAmount || !Number.isInteger(parsedAmount) || parsedAmount < 500) {
      setFieldErrors({
        "agreement.agreedAmount": translateErr("AMOUNT_TOO_LOW"),
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/v1/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          plateNumber,
          nickname: nickname.trim() || undefined,
          status,
          openingArrearsBalance: Number.isFinite(parsedOpening)
            ? Math.max(0, Math.trunc(parsedOpening))
            : 0,
          agreement: {
            agreedAmount: parsedAmount,
            frequency: agreement.frequency,
            restDays: agreement.restDays,
            dueDayOfWeek: agreement.dueDayOfWeek,
            dueDayOfMonth: agreement.dueDayOfMonth,
            effectiveFrom: agreement.effectiveFrom,
            notes: agreement.notes.trim() || undefined,
          },
        }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        fieldErrors?: Record<string, string>;
        vehicle?: { id: string };
      };

      if (!res.ok || !data.ok) {
        if (data.fieldErrors) {
          const mapped: Record<string, string> = {};
          for (const [k, v] of Object.entries(data.fieldErrors)) {
            mapped[k] = translateErr(v);
          }
          setFieldErrors(mapped);
        } else {
          setServerError(translateErr(data.code || "GENERIC_ERROR"));
        }
        setIsSubmitting(false);
        return;
      }

      if (data.vehicle?.id) {
        router.push(`/app/vehicles/${data.vehicle.id}`);
      } else {
        setShowCreateForm(false);
        setIsSubmitting(false);
        router.refresh();
      }
    } catch {
      setServerError(t("errors.GENERIC_ERROR"));
      setIsSubmitting(false);
    }
  };

  const filteredVehicles =
    statusFilter === "ALL"
      ? initialVehicles
      : initialVehicles.filter((v) => v.status === statusFilter);

  const statusBadgeVariant = (
    st: "ACTIVE" | "MAINTENANCE" | "INACTIVE"
  ): "paid" | "partial" | "neutral" => {
    if (st === "ACTIVE") return "paid";
    if (st === "MAINTENANCE") return "partial";
    return "neutral";
  };

  return (
    <div data-hydrated={hydrated ? "true" : "false"} className="space-y-6">
      {/* Obsidian Fleet Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#1F2937] bg-[#0B0F19] p-6 text-white sm:flex-row sm:items-center sm:p-7">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
            {t("list.eyebrow")}
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {t("list.title")} ({initialVehicles.length})
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
            {t("list.subtitle")}
          </p>
        </div>

        <Button
          type="button"
          size="lg"
          data-testid="toggle-add-vehicle-btn"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="h-12 shrink-0 px-5"
        >
          {showCreateForm ? (
            <>
              <X className="h-4 w-4" />
              {t("list.closeFormBtn")}
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              {t("list.addVehicleBtn")}
            </>
          )}
        </Button>
      </div>

      {/* Expandable Create Vehicle + Configurable Agreement Form */}
      {showCreateForm && (
        <Card className="border-[#0F766E]/40 shadow-md">
          <CardHeader className="border-b border-[#E5E7EB] bg-[#FAFAFA] pb-4">
            <CardTitle className="text-xl font-extrabold text-[#0B0F19]">
              {t("createForm.title")}
            </CardTitle>
            <p className="text-sm text-[#4B5563]">{t("createForm.subtitle")}</p>
          </CardHeader>
          <CardContent className="pt-6">
            {serverError && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleCreateVehicle} noValidate className="space-y-6">
              <div className="space-y-2">
                <Label id="veh-type-label">{t("createForm.typeLabel")}</Label>
                <div
                  role="radiogroup"
                  aria-labelledby="veh-type-label"
                  className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                >
                  {(["BODA", "BAJAJI", "DALADALA", "OTHER"] as const).map(
                    (opt) => {
                      const isSelected = type === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setType(opt)}
                          className={cn(
                            "flex flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/40",
                            isSelected
                              ? "border-[#0F766E] bg-[#E6F7F4]/70 text-[#0F766E] ring-2 ring-[#0F766E]/20"
                              : "border-[#E5E7EB] bg-white text-[#0B0F19] hover:border-[#0F766E]/40 hover:bg-[#F8FAFC]"
                          )}
                        >
                          <VehicleVisual
                            type={opt}
                            size="lg"
                            decorative
                            framed={false}
                          />
                          <span className="text-xs font-bold leading-tight">
                            {t(`types.${opt}`)}
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">

                <div className="space-y-1.5">
                  <Label htmlFor="veh-plate">{t("createForm.plateLabel")}</Label>
                  <Input
                    id="veh-plate"
                    className="font-financial uppercase"
                    placeholder={t("createForm.platePlaceholder")}
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                  />
                  {fieldErrors.plateNumber && (
                    <p className="text-xs font-medium text-[#991B1B]">
                      {fieldErrors.plateNumber}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="veh-nickname">
                    {t("createForm.nicknameLabel")}
                  </Label>
                  <Input
                    id="veh-nickname"
                    placeholder={t("createForm.nicknamePlaceholder")}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="veh-status">
                    {t("createForm.statusLabel")}
                  </Label>
                  <select
                    id="veh-status"
                    value={status}
                    onChange={(e) =>
                      setStatus(
                        e.target.value as "ACTIVE" | "MAINTENANCE" | "INACTIVE"
                      )
                    }
                    className="flex h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-base text-[#0B0F19] shadow-sm focus-visible:border-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/20"
                  >
                    <option value="ACTIVE">{t("statuses.ACTIVE")}</option>
                    <option value="MAINTENANCE">
                      {t("statuses.MAINTENANCE")}
                    </option>
                    <option value="INACTIVE">{t("statuses.INACTIVE")}</option>
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="veh-opening-arrears">
                    {t("createForm.openingArrearsLabel")}
                  </Label>
                  <Input
                    id="veh-opening-arrears"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={500}
                    className="font-financial"
                    value={openingArrears}
                    onChange={(e) => setOpeningArrears(e.target.value)}
                  />
                  <p className="text-xs text-[#6B7280]">
                    {t("createForm.openingArrearsHint")}
                  </p>
                  {fieldErrors.openingArrearsBalance && (
                    <p className="text-xs font-medium text-[#991B1B]">
                      {fieldErrors.openingArrearsBalance}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 sm:p-5">
                <h3 className="mb-4 text-sm font-extrabold uppercase tracking-wider text-[#0F766E]">
                  {t("createForm.agreementSectionTitle")}
                </h3>
                <AgreementFields
                  idPrefix="create-ag"
                  value={agreement}
                  onChange={setAgreement}
                  fieldErrors={fieldErrors}
                />
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                {initialVehicles.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => setShowCreateForm(false)}
                    className="h-12"
                  >
                    {t("list.closeFormBtn")}
                  </Button>
                )}
                <Button
                  type="submit"
                  size="lg"
                  disabled={isSubmitting}
                  data-testid="submit-create-vehicle-btn"
                  className="h-12 px-6"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t("createForm.submitting")}
                    </>
                  ) : (
                    t("createForm.submit")
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Status Filter Pills */}
      {initialVehicles.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "ACTIVE", "MAINTENANCE", "INACTIVE"] as const).map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  "inline-flex h-10 items-center rounded-xl border px-3.5 text-xs font-bold transition-colors",
                  active
                    ? "border-[#0B0F19] bg-[#0B0F19] text-white"
                    : "border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]"
                )}
              >
                {st === "ALL" ? t("list.filterAll") : t(`statuses.${st}`)}
              </button>
            );
          })}
        </div>
      )}

      {/* Vehicle Grid or Empty State */}
      {filteredVehicles.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
            <CarFront className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-extrabold text-[#0B0F19]">
            {t("list.emptyTitle")}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4B5563]">
            {t("list.emptyDesc")}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredVehicles.map((vehicle) => (
            <Card
              key={vehicle.id}
              data-testid={`vehicle-card-${vehicle.plateNumber}`}
              className="flex flex-col justify-between transition-colors hover:border-[#0F766E]/50"
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <VehicleVisual type={vehicle.type} size="lg" decorative />
                    <div>
                      <span className="inline-block rounded-md bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#374151]">
                        {t(`types.${vehicle.type}`)}
                      </span>
                      <CardTitle className="font-financial mt-1.5 text-xl font-extrabold tracking-tight text-[#0B0F19]">
                        {vehicle.plateNumber}
                      </CardTitle>
                      {vehicle.nickname && (
                        <p className="mt-0.5 text-sm font-medium text-[#4B5563]">
                          {vehicle.nickname}
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge variant={statusBadgeVariant(vehicle.status)}>
                    {t(`statuses.${vehicle.status}`)}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                      {t("list.agreedRate")}
                    </p>
                    {vehicle.activeAgreement ? (
                      <p className="font-financial mt-1 text-base font-extrabold text-[#0B0F19]">
                        TZS {formatTzsAmount(vehicle.activeAgreement.agreedAmount)}/=
                        <span className="ml-1 font-sans text-xs font-medium text-[#4B5563]">
                          {t(
                            `frequenciesShort.${vehicle.activeAgreement.frequency}`
                          )}
                        </span>
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-[#6B7280]">—</p>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                      {t("list.totalArrears")}
                    </p>
                    <p
                      className={cn(
                        "font-financial mt-1 text-base font-extrabold",
                        vehicle.totalArrears > 0
                          ? "text-[#991B1B]"
                          : "text-[#065F46]"
                      )}
                    >
                      TZS {formatTzsAmount(vehicle.totalArrears)}/=
                    </p>
                  </div>
                </div>

                {/* Active Crew Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#374151]">
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="h-4 w-4 text-[#0F766E]" />
                    {vehicle.activeDriver ? (
                      <span className="font-medium">
                        {vehicle.activeDriver.name}
                        {vehicle.activeConductor
                          ? ` • ${vehicle.activeConductor.name}`
                          : ""}
                      </span>
                    ) : (
                      <span className="italic text-[#6B7280]">
                        {t("list.unassignedDriver")}
                      </span>
                    )}
                  </div>

                  {vehicle.activeDriver && (
                    <a
                      href={`tel:${vehicle.activeDriver.phone}`}
                      className="font-financial inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1 text-xs font-semibold text-[#0F766E] hover:bg-[#FAFAFA]"
                    >
                      <Phone className="h-3 w-3" />
                      {vehicle.activeDriver.phone}
                    </a>
                  )}
                </div>

                <Button
                  asChild
                  variant="outline"
                  className="h-12 w-full justify-between font-bold text-[#0F766E] hover:text-[#0F766E]"
                >
                  <Link href={`/app/vehicles/${vehicle.id}`}>
                    <span>{t("list.viewDetails")}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
