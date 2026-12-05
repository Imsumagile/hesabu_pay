"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, MessageSquare, Minus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { AppLocale } from "@/i18n/routing";

type DemoStatus = "PAID" | "PARTIAL" | "MISSED";

interface DemoVehicle {
  id: string;
  category: string;
  plateNumber: string;
  expectedAmount: number;
  partialAmount: number;
  openingArrears: number;
  status: DemoStatus;
  crew: string[];
}

const INITIAL_VEHICLES: DemoVehicle[] = [
  {
    id: "bajaji",
    category: "Bajaji",
    plateNumber: "MC 712 DKA",
    expectedAmount: 30000,
    partialAmount: 20000,
    openingArrears: 0,
    status: "PAID",
    crew: ["Dereva: Juma K."],
  },
  {
    id: "boda",
    category: "Boda",
    plateNumber: "MC 109 CXY",
    expectedAmount: 12000,
    partialAmount: 8000,
    openingArrears: 0,
    status: "PARTIAL",
    crew: ["Dereva: Hassan M."],
  },
  {
    id: "daladala",
    category: "Daladala",
    plateNumber: "T 440 DXP",
    expectedAmount: 95000,
    partialAmount: 65000,
    openingArrears: 0,
    status: "PAID",
    crew: ["Dereva: Ally S.", "Kondakta: Musa R."],
  },
];

function formatTzs(amount: number): string {
  return amount.toLocaleString("en-US");
}

function getPaidForStatus(v: DemoVehicle): number {
  if (v.status === "PAID") return v.expectedAmount;
  if (v.status === "PARTIAL") return v.partialAmount;
  return 0;
}

export function InteractiveLedgerPreview() {
  const t = useTranslations("preview");
  const locale = useLocale() as AppLocale;
  const [vehicles, setVehicles] = useState<DemoVehicle[]>(INITIAL_VEHICLES);
  const [selectedId, setSelectedId] = useState<string>("boda");

  const totalExpected = vehicles.reduce((sum, v) => sum + v.expectedAmount, 0);
  const totalCollected = vehicles.reduce(
    (sum, v) => sum + getPaidForStatus(v),
    0
  );
  const totalArrears = Math.max(0, totalExpected - totalCollected);

  const selectedVehicle =
    vehicles.find((v) => v.id === selectedId) ?? vehicles[0];
  const selectedPaid = getPaidForStatus(selectedVehicle);
  const selectedArrears = Math.max(
    0,
    selectedVehicle.openingArrears +
      selectedVehicle.expectedAmount -
      selectedPaid
  );

  const handleStatusChange = (id: string, nextStatus: DemoStatus) => {
    setVehicles((prev) =>
      prev.map((v) => (v.id === id ? { ...v, status: nextStatus } : v))
    );
    setSelectedId(id);
  };

  const smsText =
    locale === "sw"
      ? `HESABU PAY: Hesabu ya ${selectedVehicle.plateNumber} (03/12/2026) imepokelewa: TZS ${formatTzs(
          selectedPaid
        )}/= (Kati ya ${formatTzs(
          selectedVehicle.expectedAmount
        )}/=). Deni lililobaki: TZS ${formatTzs(
          selectedArrears
        )}/=. Asante, Mzee Juma.`
      : `HESABU PAY: Hesabu for ${selectedVehicle.plateNumber} (03/12/2026) received: TZS ${formatTzs(
          selectedPaid
        )}/= (of ${formatTzs(
          selectedVehicle.expectedAmount
        )}/=). Remaining arrears: TZS ${formatTzs(
          selectedArrears
        )}/=. Thank you, Mzee Juma.`;

  return (
    <div
      id="preview"
      className="scroll-mt-24 rounded-2xl border border-[#1F2937] bg-[#0B0F19] p-4 text-white shadow-2xl sm:p-5"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] pb-3.5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#10B981]">
            {t("headerTitle")}
          </p>
          <p className="font-financial mt-0.5 text-xs text-slate-400">
            {t("headerDate")}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 text-[11px] font-semibold text-[#10B981]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
          LIVE LEDGER
        </span>
      </div>

      {/* Live Totals Strip */}
      <div className="mt-3.5 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-3">
          <p className="text-[11px] font-medium text-slate-400">
            {t("summaryExpected")}
          </p>
          <p className="font-financial mt-1 text-sm font-bold text-white sm:text-base">
            {formatTzs(totalExpected)}/=
          </p>
        </div>
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-3">
          <p className="text-[11px] font-medium text-slate-400">
            {t("summaryCollected")}
          </p>
          <p className="font-financial mt-1 text-sm font-bold text-[#10B981] sm:text-base">
            {formatTzs(totalCollected)}/=
          </p>
        </div>
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-3">
          <p className="text-[11px] font-medium text-slate-400">
            {t("summaryArrears")}
          </p>
          <p className="font-financial mt-1 text-sm font-bold text-amber-400 sm:text-base">
            {formatTzs(totalArrears)}/=
          </p>
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-400">{t("tapHint")}</p>

      {/* Interactive Vehicle Rows */}
      <div className="mt-2.5 space-y-2.5">
        {vehicles.map((vehicle) => {
          const isSelected = vehicle.id === selectedVehicle.id;
          const badgeVariant =
            vehicle.status === "PAID"
              ? "paid"
              : vehicle.status === "PARTIAL"
                ? "partial"
                : "missed";

          return (
            <div
              key={vehicle.id}
              onClick={() => setSelectedId(vehicle.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedId(vehicle.id);
                }
              }}
              className={cn(
                "cursor-pointer rounded-xl border p-3.5 transition-all",
                isSelected
                  ? "border-[#0F766E] bg-[#111827] ring-1 ring-[#0F766E]/60"
                  : "border-[#1F2937] bg-[#111827]/70 hover:border-slate-700"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                    {vehicle.category}
                  </span>
                  <span className="font-financial text-sm font-bold tracking-tight text-white">
                    {vehicle.plateNumber}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-financial text-sm font-semibold text-slate-200">
                    {formatTzs(vehicle.expectedAmount)}/=
                  </span>
                  <Badge variant={badgeVariant}>
                    {t(`status.${vehicle.status}`)}
                  </Badge>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-400">
                  {vehicle.crew.join(" • ")}
                </p>
                <div
                  className="flex items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => handleStatusChange(vehicle.id, "PAID")}
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors",
                      vehicle.status === "PAID"
                        ? "bg-[#10B981] text-[#0B0F19]"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    )}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {t("actions.markPaid")}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(vehicle.id, "PARTIAL")}
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors",
                      vehicle.status === "PARTIAL"
                        ? "bg-amber-400 text-[#0B0F19]"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    )}
                  >
                    <Minus className="h-3.5 w-3.5" />
                    {t("actions.markPartial")}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(vehicle.id, "MISSED")}
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors",
                      vehicle.status === "MISSED"
                        ? "bg-rose-500 text-white"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    )}
                  >
                    <X className="h-3.5 w-3.5" />
                    {t("actions.markMissed")}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Swahili / English SMS Receipt Preview Bubble */}
      <div className="mt-3.5 rounded-xl border border-[#0F766E]/40 bg-[#0F766E]/15 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
            <MessageSquare className="h-3.5 w-3.5" />
            {t("smsHeader")}
          </div>
          <span className="font-financial text-[11px] text-slate-300">
            {selectedVehicle.plateNumber}
          </span>
        </div>

        {selectedVehicle.status === "MISSED" ? (
          <p className="mt-2 text-xs leading-relaxed text-amber-200">
            {t("smsNoteMissed")}
          </p>
        ) : (
          <p className="font-financial mt-2 rounded-lg border border-white/10 bg-[#0B0F19]/80 p-2.5 text-xs leading-relaxed text-slate-100">
            {smsText}
          </p>
        )}

        <p className="mt-2 text-[11px] text-slate-400">
          {t("smsRecipientsLabel")}:{" "}
          <span className="font-medium text-slate-200">
            {selectedVehicle.crew.join(" & ")}
          </span>
        </p>
      </div>
    </div>
  );
}
