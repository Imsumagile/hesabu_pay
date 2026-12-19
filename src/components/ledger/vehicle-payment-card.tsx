"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Bus, MoreHorizontal } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { formatTzsAmount } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { PaymentStatusBadge } from "@/components/dashboard/payment-status-badge";
import type { DailyEntryVehicleCard } from "./daily-entry-view";
import type { PaymentDrawerMode } from "./payment-drawer";

export function VehiclePaymentCard({
  vehicle,
  onOpenDrawer,
}: {
  vehicle: DailyEntryVehicleCard;
  onOpenDrawer: (vehicle: DailyEntryVehicleCard, mode: PaymentDrawerMode) => void;
}) {
  const t = useTranslations("daily");
  const tFleet = useTranslations("fleet");
  const [menuOpen, setMenuOpen] = useState(false);

  const driver = vehicle.activeCrew.find((c) => c.role === "DRIVER");
  const pct =
    vehicle.expectedAmount > 0
      ? Math.min(100, Math.round((vehicle.paidAmount / vehicle.expectedAmount) * 100))
      : 0;

  const isDueDay = vehicle.expectedAmount > 0;
  const isPaid = vehicle.obligationStatus === "PAID";
  const isPending = vehicle.obligationStatus === "PENDING";

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
      {/* Top Row: Vehicle Icon, Plate, Driver, Status Badge */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F4] text-[#0F766E]">
            <Bus className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-base font-extrabold text-[#0B0F19]">
              {vehicle.plateNumber}
            </p>
            <p className="truncate text-xs text-[#64748B]">
              {driver?.name ?? t("unassignedDriver")}
            </p>
          </div>
        </div>

        <PaymentStatusBadge
          status={vehicle.obligationStatus}
          label={tFleet(`obligationStatuses.${vehicle.obligationStatus}`)}
        />
      </div>

      {/* Expected | Paid | Remaining */}
      {isDueDay ? (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#E2E8F0] pt-3">
            <div>
              <p className="text-[11px] font-medium text-[#64748B]">
                {t("expectedLabel")}
              </p>
              <p className="font-financial mt-0.5 text-sm font-bold text-[#0B0F19]">
                {formatTzsAmount(vehicle.expectedAmount)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#64748B]">
                {t("paidLabel")}
              </p>
              <p className="font-financial mt-0.5 text-sm font-bold text-[#0B0F19]">
                {formatTzsAmount(vehicle.paidAmount)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[#64748B]">
                {t("remainingLabel")}
              </p>
              <p className="font-financial mt-0.5 text-sm font-bold text-[#0B0F19]">
                {formatTzsAmount(vehicle.remainingAmount)}
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          {vehicle.paidAmount > 0 && !isPaid && (
            <div className="mt-3 flex items-center gap-2.5">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full rounded-full bg-[#0F766E] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="font-financial text-xs font-semibold text-[#64748B]">
                {pct}%
              </span>
            </div>
          )}

          {/* Actions Row */}
          <div className="relative mt-3.5 flex items-center gap-2">
            {isPaid ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenDrawer(vehicle, "receipt")}
                className="h-11 flex-1 rounded-xl border-[#E2E8F0] text-sm font-semibold text-[#0B0F19]"
              >
                {t("viewReceiptBtn")}
              </Button>
            ) : isPending ? (
              <>
                <Button
                  type="button"
                  onClick={() => onOpenDrawer(vehicle, "record")}
                  className="h-11 flex-1 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#115E59]"
                >
                  {t("recordPaymentBtn")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenDrawer(vehicle, "missed")}
                  className="h-11 rounded-xl border-[#E2E8F0] px-4 text-sm font-semibold text-[#0B0F19]"
                >
                  {t("missedShortBtn")}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  onClick={() => onOpenDrawer(vehicle, "record")}
                  className="h-11 flex-1 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#115E59]"
                >
                  {t("recordAmountBtn", {
                    amount: formatTzsAmount(vehicle.remainingAmount),
                  })}
                </Button>
                <button
                  type="button"
                  onClick={() => setMenuOpen((p) => !p)}
                  aria-label={t("moreActionsAria")}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#0B0F19] hover:bg-[#F8FAFC]"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </>
            )}

            {menuOpen && (
              <div className="absolute bottom-12 right-0 z-20 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                {vehicle.payments.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenDrawer(vehicle, "receipt");
                    }}
                    className="flex min-h-[40px] w-full items-center rounded-lg px-3 text-left text-xs font-semibold text-[#0B0F19] hover:bg-[#F8FAFC]"
                  >
                    {t("viewReceiptBtn")}
                  </button>
                )}
                <Link
                  href={`/app/vehicles/${vehicle.id}`}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[40px] items-center rounded-lg px-3 text-xs font-semibold text-[#0F766E] hover:bg-[#F8FAFC]"
                >
                  {t("viewVehicleLedgerLink")}
                </Link>
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="mt-3 border-t border-[#E2E8F0] pt-2.5 text-xs text-[#64748B]">
          {t("noPaymentDueToday")}
        </p>
      )}
    </div>
  );
}
