"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Phone,
  Plus,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { formatDisplayDate, formatTzsAmount } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VehicleVisual } from "@/components/fleet/vehicle-visual";

export interface ArrearsVehicleItem {
  id: string;
  type: "BODA" | "BAJAJI" | "DALADALA" | "OTHER";
  plateNumber: string;
  nickname: string | null;
  status: "ACTIVE" | "MAINTENANCE" | "INACTIVE";
  openingArrearsBalance: number;
  totalVehicleArrears: number;
  overdueDaysCount: number;
  unloggedDates: string[];
  shortfallDates: string[];
  activeDriver: { id: string; name: string; phone: string } | null;
  activeConductor: { id: string; name: string; phone: string } | null;
}

interface ArrearsViewProps {
  todayInDar: string;
  totalFleetArrears: number;
  vehiclesInArrearsCount: number;
  vehicles: ArrearsVehicleItem[];
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `catchup_${crypto.randomUUID()}`;
  }
  return `catchup_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function ArrearsView({
  todayInDar,
  totalFleetArrears,
  vehiclesInArrearsCount,
  vehicles,
}: ArrearsViewProps) {
  const t = useTranslations("arrears");
  const tDaily = useTranslations("daily");
  const tFleet = useTranslations("fleet");
  const router = useRouter();

  const [hydrated, setHydrated] = useState(false);
  const [payVehicleId, setPayVehicleId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"CASH" | "MOBILE_MONEY">("CASH");
  const [payNote, setPayNote] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const translateErr = (code: string): string => {
    return tFleet.has(`errors.${code}`)
      ? tFleet(`errors.${code}`)
      : tFleet("errors.GENERIC_ERROR");
  };

  const openCatchupDrawer = (v: ArrearsVehicleItem) => {
    setPayVehicleId(v.id);
    setPayAmount(String(v.totalVehicleArrears));
    setPayMethod("CASH");
    setPayNote("Arrears catch-up");
    setIdempotencyKey(makeIdempotencyKey());
    setErrorBanner(null);
  };

  const handleCatchupSubmit = async (
    e: React.FormEvent<HTMLFormElement>,
    v: ArrearsVehicleItem
  ) => {
    e.preventDefault();
    const parsedAmt = Number(payAmount);
    if (!Number.isInteger(parsedAmt) || parsedAmt < 100) {
      setErrorBanner(translateErr("PAYMENT_TOO_LOW"));
      return;
    }

    setErrorBanner(null);
    setIsSaving(true);
    try {
      const res = await fetch("/api/v1/daily-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PAY",
          vehicleId: v.id,
          date: todayInDar,
          paidAmount: parsedAmt,
          method: payMethod,
          handedOverById: v.activeDriver?.id,
          note: payNote.trim() || undefined,
          idempotencyKey: idempotencyKey || makeIdempotencyKey(),
        }),
      });

      const data = (await res.json()) as { ok: boolean; code?: string };
      if (!res.ok || !data.ok) {
        setErrorBanner(translateErr(data.code || "GENERIC_ERROR"));
      } else {
        setPayVehicleId(null);
        router.refresh();
      }
    } catch {
      setErrorBanner(tFleet("errors.GENERIC_ERROR"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div data-hydrated={hydrated ? "true" : "false"} className="space-y-6">
      {/* Obsidian Header */}
      <div className="rounded-2xl border border-[#1F2937] bg-[#0B0F19] p-6 text-white sm:p-7">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-300">
          {t("eyebrow")}
        </span>
        <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-300">{t("subtitle")}</p>

        <div className="mt-5 grid grid-cols-2 gap-3.5 sm:max-w-md">
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-400">
              {t("totalFleetArrearsLabel")}
            </p>
            <p
              data-testid="arrears-total-amount"
              className="font-financial mt-1 text-lg font-extrabold text-rose-400 sm:text-xl"
            >
              TZS {formatTzsAmount(totalFleetArrears)}/=
            </p>
          </div>
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-3.5">
            <p className="text-[11px] font-semibold uppercase text-slate-400">
              {t("vehiclesInDebtLabel")}
            </p>
            <p className="font-financial mt-1 text-lg font-extrabold text-white sm:text-xl">
              {vehiclesInArrearsCount}
            </p>
          </div>
        </div>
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

      {vehicles.length === 0 ? (
        <Card className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#10B981]" />
          <h2 className="mt-3 text-lg font-extrabold text-[#0B0F19]">
            {t("emptyTitle")}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#4B5563]">
            {t("emptyDesc")}
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {vehicles.map((v) => {
            const isOpen = payVehicleId === v.id;
            return (
              <Card
                key={v.id}
                data-testid={`arrears-card-${v.plateNumber}`}
                className="border-[#E5E7EB]"
              >
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-3">
                      <VehicleVisual type={v.type} size="md" decorative />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-bold uppercase text-[#374151]">
                            {tFleet(`types.${v.type}`)}
                          </span>
                          <CardTitle className="font-financial text-xl font-extrabold text-[#0B0F19]">
                            {v.plateNumber}
                          </CardTitle>
                          {v.overdueDaysCount > 0 && (
                            <Badge variant="missed">
                              {t("overdueDaysBadge", {
                                count: v.overdueDaysCount,
                              })}
                            </Badge>
                          )}
                        </div>
                        {v.nickname && (
                          <p className="mt-1 text-xs text-[#4B5563]">
                            {v.nickname}
                          </p>
                        )}
                      </div>
                    </div>

                    <p
                      data-testid={`arrears-amount-${v.plateNumber}`}
                      className="font-financial text-xl font-extrabold text-[#991B1B]"
                    >
                      TZS {formatTzsAmount(v.totalVehicleArrears)}/=
                    </p>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {v.openingArrearsBalance > 0 && (
                    <p className="font-financial text-xs font-medium text-[#92400E]">
                      {t("openingBalanceIncluded", {
                        amount: formatTzsAmount(v.openingArrearsBalance),
                      })}
                    </p>
                  )}

                  {v.unloggedDates.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#4B5563]">
                        {t("unloggedDatesLabel")}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {v.unloggedDates.map((dStr) => (
                          <Link
                            key={dStr}
                            href={`/app/daily?date=${dStr}`}
                            className="font-financial inline-flex items-center gap-1 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-xs font-bold text-[#92400E] hover:bg-amber-100"
                          >
                            {formatDisplayDate(dStr)}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {v.shortfallDates.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#4B5563]">
                        {t("shortfallDatesLabel")}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {v.shortfallDates.map((dStr) => (
                          <Link
                            key={dStr}
                            href={`/app/daily?date=${dStr}`}
                            className="font-financial inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-xs font-bold text-[#991B1B] hover:bg-rose-100"
                          >
                            {formatDisplayDate(dStr)}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions Row */}
                  {!isOpen ? (
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <Button
                        type="button"
                        size="lg"
                        data-testid={`catchup-btn-${v.plateNumber}`}
                        onClick={() => openCatchupDrawer(v)}
                        className="h-12"
                      >
                        <Plus className="h-4 w-4" />
                        {t("recordCatchupBtn")}
                      </Button>

                      {v.activeDriver && (
                        <Button
                          asChild
                          variant="outline"
                          size="lg"
                          className="h-12"
                        >
                          <a href={`tel:${v.activeDriver.phone}`}>
                            <Phone className="h-4 w-4 text-[#0F766E]" />
                            {t("callDriverBtn", { name: v.activeDriver.name })}
                          </a>
                        </Button>
                      )}

                      <Button
                        asChild
                        variant="ghost"
                        size="lg"
                        className="h-12 text-[#0F766E]"
                      >
                        <Link href={`/app/vehicles/${v.id}`}>
                          {t("openLedgerBtn")}
                        </Link>
                      </Button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => handleCatchupSubmit(e, v)}
                      noValidate
                      className="space-y-4 rounded-xl border border-[#0F766E]/40 bg-[#FAFAFA] p-4"
                    >
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                        <div className="space-y-1.5">
                          <Label htmlFor={`catchup-amt-${v.id}`}>
                            {tDaily("sheet.amountLabel")}
                          </Label>
                          <Input
                            id={`catchup-amt-${v.id}`}
                            type="number"
                            min={100}
                            step={500}
                            className="font-financial"
                            value={payAmount}
                            onChange={(e) => setPayAmount(e.target.value)}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor={`catchup-method-${v.id}`}>
                            {tDaily("sheet.methodLabel")}
                          </Label>
                          <select
                            id={`catchup-method-${v.id}`}
                            value={payMethod}
                            onChange={(e) =>
                              setPayMethod(
                                e.target.value as "CASH" | "MOBILE_MONEY"
                              )
                            }
                            className="flex h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-base text-[#0B0F19]"
                          >
                            <option value="CASH">
                              {tDaily("methods.CASH")}
                            </option>
                            <option value="MOBILE_MONEY">
                              {tDaily("methods.MOBILE_MONEY")}
                            </option>
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor={`catchup-note-${v.id}`}>
                            {tDaily("sheet.noteLabel")}
                          </Label>
                          <Input
                            id={`catchup-note-${v.id}`}
                            value={payNote}
                            onChange={(e) => setPayNote(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setPayVehicleId(null)}
                          className="h-12"
                        >
                          {tDaily("sheet.cancelBtn")}
                        </Button>
                        <Button
                          type="submit"
                          disabled={isSaving}
                          data-testid={`confirm-catchup-${v.plateNumber}`}
                          className="h-12 px-5"
                        >
                          {isSaving ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            tDaily("sheet.confirmPayBtn")
                          )}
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
