"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Bus,
  CheckCircle2,
  Loader2,
  Smartphone,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { formatDisplayDate, formatTzsAmount } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaymentStatusBadge } from "@/components/dashboard/payment-status-badge";
import type { DailyEntryVehicleCard } from "./daily-entry-view";

export type PaymentDrawerMode = "record" | "missed" | "receipt";

function makeClientIdempotencyKey(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function PaymentDrawer({
  vehicle,
  mode,
  selectedDate,
  onClose,
  onSuccess,
}: {
  vehicle: DailyEntryVehicleCard | null;
  mode: PaymentDrawerMode;
  selectedDate: string;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const t = useTranslations("daily");
  const tFleet = useTranslations("fleet");

  const [activeMode, setActiveMode] = useState<PaymentDrawerMode>(mode);
  const [amountInput, setAmountInput] = useState("");
  const [method, setMethod] = useState<"CASH" | "MOBILE_MONEY">("CASH");
  const [handedOverById, setHandedOverById] = useState("");
  const [note, setNote] = useState("");
  const [missedNote, setMissedNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setActiveMode(mode);
    setFieldError(null);
    setSubmitError(null);
    if (!vehicle) return;

    const defaultAmt =
      vehicle.remainingAmount > 0
        ? String(vehicle.remainingAmount)
        : String(vehicle.expectedAmount || "");
    setAmountInput(defaultAmt);
    setMethod("CASH");
    const driver = vehicle.activeCrew.find((c) => c.role === "DRIVER");
    setHandedOverById(driver?.personId ?? vehicle.activeCrew[0]?.personId ?? "");
    setNote("");
    setMissedNote(vehicle.obligationNote ?? "");
  }, [vehicle, mode]);

  useEffect(() => {
    if (!vehicle) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [vehicle, submitting, onClose]);

  if (!vehicle) return null;

  const currentVehicle = vehicle;
  const driver = currentVehicle.activeCrew.find((c) => c.role === "DRIVER");

  async function handlePaymentSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFieldError(null);
    setSubmitError(null);

    const parsedAmount = Number.parseInt(amountInput.replace(/,/g, "").trim(), 10);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFieldError(t("drawerInvalidAmount"));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/daily-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PAY",
          vehicleId: currentVehicle.id,
          date: selectedDate,
          paidAmount: parsedAmount,
          method,
          handedOverById: handedOverById || undefined,
          note: note.trim() || undefined,
          idempotencyKey: makeClientIdempotencyKey("pay"),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(
          json?.fieldErrors?.paidAmount ??
            json?.message ??
            t("errorGeneric")
        );
        return;
      }

      onSuccess(
        t("drawerPaymentSuccess", {
          plate: currentVehicle.plateNumber,
          amount: formatTzsAmount(parsedAmount),
        })
      );
    } catch {
      setSubmitError(t("errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMissedSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/v1/daily-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "MARK_MISSED",
          vehicleId: currentVehicle.id,
          date: selectedDate,
          note: missedNote.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(json?.message ?? t("errorGeneric"));
        return;
      }

      onSuccess(
        t("drawerMissedSuccess", { plate: currentVehicle.plateNumber })
      );
    } catch {
      setSubmitError(t("errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-stretch lg:justify-end">
      <div
        className="fixed inset-0 bg-[#0B0F19]/45 backdrop-blur-[1px]"
        onClick={() => {
          if (!submitting) onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("drawerTitle")}
        className="relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#E2E8F0] bg-white shadow-2xl lg:h-full lg:max-h-none lg:max-w-md lg:rounded-none lg:rounded-l-2xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F4] text-[#0F766E]">
              <Bus className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#0B0F19]">
                {currentVehicle.plateNumber}
              </h2>
              <p className="text-xs text-[#64748B]">
                {driver?.name ?? t("unassignedDriver")} &bull;{" "}
                {formatDisplayDate(selectedDate)}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label={t("cancelBtn")}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0B0F19]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Obligation Financial Summary Strip */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center">
            <div>
              <p className="text-[11px] font-medium text-[#64748B]">
                {t("expectedLabel")}
              </p>
              <p className="font-financial mt-0.5 text-sm font-bold text-[#0B0F19]">
                {formatTzsAmount(currentVehicle.expectedAmount)}
              </p>
            </div>
            <div className="border-x border-[#E2E8F0]">
              <p className="text-[11px] font-medium text-[#64748B]">
                {t("paidLabel")}
              </p>
              <p className="font-financial mt-0.5 text-sm font-bold text-[#059669]">
                {formatTzsAmount(currentVehicle.paidAmount)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#64748B]">
                {t("remainingLabel")}
              </p>
              <p className="font-financial mt-0.5 text-sm font-bold text-[#0B0F19]">
                {formatTzsAmount(currentVehicle.remainingAmount)}
              </p>
            </div>
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
            >
              {submitError}
            </div>
          )}

          {/* Mode Tabs when viewing Receipt or switching Record/Missed */}
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2">
            <button
              type="button"
              onClick={() => setActiveMode("record")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeMode === "record"
                  ? "bg-[#E6F7F4] text-[#0F766E]"
                  : "text-[#64748B] hover:text-[#0B0F19]"
              }`}
            >
              {t("drawerTabRecord")}
            </button>
            {currentVehicle.paidAmount === 0 &&
              currentVehicle.expectedAmount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveMode("missed")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeMode === "missed"
                      ? "bg-[#FEF2F2] text-[#DC2626]"
                      : "text-[#64748B] hover:text-[#0B0F19]"
                  }`}
                >
                  {t("drawerTabMissed")}
                </button>
              )}
            {currentVehicle.payments.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveMode("receipt")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeMode === "receipt"
                    ? "bg-[#E6F7F4] text-[#0F766E]"
                    : "text-[#64748B] hover:text-[#0B0F19]"
                }`}
              >
                {t("drawerTabReceipts")} ({currentVehicle.payments.length})
              </button>
            )}
          </div>

          {activeMode === "record" && (
            <form onSubmit={handlePaymentSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="drawer-amount">{t("amountInputLabel")}</Label>
                  {currentVehicle.remainingAmount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setAmountInput(String(currentVehicle.remainingAmount))
                      }
                      className="text-xs font-semibold text-[#0F766E] hover:underline"
                    >
                      {t("fillRemainingBtn", {
                        amount: formatTzsAmount(currentVehicle.remainingAmount),
                      })}
                    </button>
                  )}
                </div>
                <Input
                  id="drawer-amount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="font-financial h-12 text-base font-bold"
                />
                {fieldError && (
                  <p className="text-xs font-medium text-[#DC2626]">
                    {fieldError}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>{t("methodLabel")}</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMethod("CASH")}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors ${
                      method === "CASH"
                        ? "border-[#0F766E] bg-[#E6F7F4] text-[#0F766E]"
                        : "border-[#E2E8F0] bg-white text-[#0B0F19]"
                    }`}
                  >
                    <Wallet className="h-4 w-4" />
                    <span>{t("cashLabel")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod("MOBILE_MONEY")}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors ${
                      method === "MOBILE_MONEY"
                        ? "border-[#0F766E] bg-[#E6F7F4] text-[#0F766E]"
                        : "border-[#E2E8F0] bg-white text-[#0B0F19]"
                    }`}
                  >
                    <Smartphone className="h-4 w-4" />
                    <span>{t("mobileMoneyLabel")}</span>
                  </button>
                </div>
              </div>

              {currentVehicle.activeCrew.length > 0 && (
                <div className="space-y-1.5">
                  <Label htmlFor="drawer-crew">{t("handedOverLabel")}</Label>
                  <select
                    id="drawer-crew"
                    value={handedOverById}
                    onChange={(e) => setHandedOverById(e.target.value)}
                    className="h-12 w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-sm text-[#0B0F19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  >
                    {currentVehicle.activeCrew.map((crew) => (
                      <option key={crew.personId} value={crew.personId}>
                        {crew.name} ({tFleet(`roles.${crew.role}`)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="drawer-note">{t("noteLabel")}</Label>
                <Input
                  id="drawer-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t("notePlaceholder")}
                  className="h-11"
                />
              </div>

              <div className="flex flex-col gap-2 pt-2 sm:flex-row-reverse">
                <Button
                  type="submit"
                  disabled={submitting}
                  className="h-12 flex-1 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#115E59]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t("submittingBtn")}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      {t("confirmPaymentBtn")}
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={onClose}
                  className="h-12 rounded-xl border-[#E2E8F0]"
                >
                  {t("cancelBtn")}
                </Button>
              </div>
            </form>
          )}

          {activeMode === "missed" && (
            <form onSubmit={handleMissedSubmit} className="space-y-4">
              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#DC2626]">
                {t("missedExplain")}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="drawer-missed-note">{t("missedNoteLabel")}</Label>
                <Input
                  id="drawer-missed-note"
                  value={missedNote}
                  onChange={(e) => setMissedNote(e.target.value)}
                  placeholder={t("missedNotePlaceholder")}
                  className="h-11"
                />
              </div>

              <div className="flex flex-col gap-2 pt-2 sm:flex-row-reverse">
                <Button
                  type="submit"
                  disabled={submitting}
                  variant="destructive"
                  className="h-12 flex-1 rounded-xl bg-[#DC2626] text-white hover:bg-red-700"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  {t("confirmMissedBtn")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={onClose}
                  className="h-12 rounded-xl border-[#E2E8F0]"
                >
                  {t("cancelBtn")}
                </Button>
              </div>
            </form>
          )}

          {activeMode === "receipt" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#64748B]">
                  {t("colStatus")}
                </span>
                <PaymentStatusBadge
                  status={currentVehicle.obligationStatus}
                  label={tFleet(
                    `obligationStatuses.${currentVehicle.obligationStatus}`
                  )}
                />
              </div>

              {currentVehicle.payments.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#64748B]">
                  {t("noPaymentsForDay")}
                </p>
              ) : (
                <div className="space-y-2">
                  {currentVehicle.payments.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-financial text-sm font-bold text-[#0B0F19]">
                          TZS {formatTzsAmount(p.effectiveAmount)}
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-[#0F766E] border border-[#E2E8F0]">
                          {p.method === "MOBILE_MONEY"
                            ? t("mobileMoneyLabel")
                            : t("cashLabel")}
                        </span>
                      </div>
                      <p className="mt-1 text-[#64748B]">
                        {p.handedOverByName ?? t("unassignedDriver")}
                        {p.note ? ` • ${p.note}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <Link
                href={`/app/vehicles/${currentVehicle.id}`}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#0F766E] hover:bg-[#F8FAFC]"
              >
                {t("viewVehicleLedgerLink")}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
