"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Bus, ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { formatTzsAmount } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { PaymentStatusBadge } from "@/components/dashboard/payment-status-badge";
import { cn } from "@/lib/utils";
import type { DailyEntryVehicleCard } from "./daily-entry-view";
import type { PaymentDrawerMode } from "./payment-drawer";

export function DailyPaymentsTable({
  vehicles,
  page,
  pageSize,
  onPageChange,
  onOpenDrawer,
}: {
  vehicles: DailyEntryVehicleCard[];
  page: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onOpenDrawer: (vehicle: DailyEntryVehicleCard, mode: PaymentDrawerMode) => void;
}) {
  const t = useTranslations("daily");
  const tFleet = useTranslations("fleet");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const total = vehicles.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const visible = vehicles.slice(startIdx, startIdx + pageSize);

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
              <th className="py-3 pr-4">{t("colVehicleDriver")}</th>
              <th className="py-3 pr-4">{t("expectedLabel")}</th>
              <th className="py-3 pr-4">{t("paidLabel")}</th>
              <th className="py-3 pr-4">{t("remainingLabel")}</th>
              <th className="py-3 pr-4">{t("colStatus")}</th>
              <th className="py-3 text-right">{t("colAction")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {visible.map((v) => {
              const driver = v.activeCrew.find((c) => c.role === "DRIVER");
              const isPaid = v.obligationStatus === "PAID";
              const isDueDay = v.expectedAmount > 0;

              return (
                <tr
                  key={v.id}
                  className="transition-colors hover:bg-[#F8FAFC]"
                >
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F4] text-[#0F766E]">
                        <Bus className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="font-bold text-[#0B0F19]">
                          {v.plateNumber}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {driver?.name ?? t("unassignedDriver")}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="font-financial py-3.5 pr-4 font-semibold text-[#0B0F19]">
                    TZS {formatTzsAmount(v.expectedAmount)}
                  </td>

                  <td className="font-financial py-3.5 pr-4 font-semibold text-[#0B0F19]">
                    TZS {formatTzsAmount(v.paidAmount)}
                  </td>

                  <td className="font-financial py-3.5 pr-4 font-semibold text-[#0B0F19]">
                    TZS {formatTzsAmount(v.remainingAmount)}
                  </td>

                  <td className="py-3.5 pr-4">
                    <PaymentStatusBadge
                      status={v.obligationStatus}
                      label={tFleet(
                        `obligationStatuses.${v.obligationStatus}`
                      )}
                    />
                  </td>

                  <td className="py-3.5 text-right">
                    <div className="relative inline-flex items-center justify-end gap-2">
                      {!isDueDay ? (
                        <span className="text-xs text-[#64748B]">
                          {t("noPaymentDueShort")}
                        </span>
                      ) : isPaid ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => onOpenDrawer(v, "receipt")}
                          className="h-9 min-w-[124px] rounded-xl border-[#E2E8F0] text-xs font-semibold text-[#0B0F19] hover:bg-[#F8FAFC]"
                        >
                          {t("viewReceiptBtn")}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => onOpenDrawer(v, "record")}
                          className="h-9 min-w-[124px] rounded-xl bg-[#0F766E] text-xs font-semibold text-white hover:bg-[#115E59]"
                        >
                          {t("recordPaymentBtn")}
                        </Button>
                      )}

                      <button
                        type="button"
                        aria-label={t("moreActionsAria")}
                        onClick={() =>
                          setOpenMenuId((cur) => (cur === v.id ? null : v.id))
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0B0F19]"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>

                      {openMenuId === v.id && (
                        <div className="absolute right-0 top-10 z-20 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 text-left shadow-lg">
                          {isDueDay && v.paidAmount === 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onOpenDrawer(v, "missed");
                              }}
                              className="flex min-h-[38px] w-full items-center rounded-lg px-3 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                            >
                              {t("markMissedMenuAction")}
                            </button>
                          )}
                          {v.payments.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                onOpenDrawer(v, "receipt");
                              }}
                              className="flex min-h-[38px] w-full items-center rounded-lg px-3 text-xs font-semibold text-[#0B0F19] hover:bg-[#F8FAFC]"
                            >
                              {t("viewReceiptBtn")}
                            </button>
                          )}
                          <Link
                            href={`/app/vehicles/${v.id}`}
                            onClick={() => setOpenMenuId(null)}
                            className="flex min-h-[38px] items-center rounded-lg px-3 text-xs font-semibold text-[#0F766E] hover:bg-[#F8FAFC]"
                          >
                            {t("viewVehicleLedgerLink")}
                          </Link>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      {total > pageSize && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B]">
          <span>
            {t("paginationSummary", {
              from: startIdx + 1,
              to: Math.min(startIdx + pageSize, total),
              total,
            })}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              aria-label="Previous page"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0B0F19] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                className={cn(
                  "font-financial flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-semibold transition-colors",
                  p === safePage
                    ? "border-[#0F766E] bg-[#0F766E] text-white"
                    : "border-[#E2E8F0] bg-white text-[#0B0F19] hover:bg-[#F8FAFC]"
                )}
              >
                {p}
              </button>
            ))}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              aria-label="Next page"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0B0F19] disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
