"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Printer } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { addCalendarDays, formatTzsAmount } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface ReportsViewProps {
  todayInDar: string;
  fromDate: string;
  toDate: string;
  totals: {
    expectedHesabu: number;
    collectedHesabu: number;
    collectionRatePct: number;
    totalExpenses: number;
    netProfit: number;
  };
  vehicles: Array<{
    vehicleId: string;
    plateNumber: string;
    type: string;
    nickname: string | null;
    expectedHesabu: number;
    collectedHesabu: number;
    collectionRatePct: number;
    totalExpenses: number;
    netProfit: number;
  }>;
}

export function ReportsView({
  todayInDar,
  fromDate,
  toDate,
  totals,
  vehicles,
}: ReportsViewProps) {
  const t = useTranslations("reports");
  const tFleet = useTranslations("fleet");
  const router = useRouter();

  const [fromInput, setFromInput] = useState(fromDate);
  const [toInput, setToInput] = useState(toDate);

  const applyRange = (nextFrom: string, nextTo: string) => {
    router.push(`/app/reports?from=${nextFrom}&to=${nextTo}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#1F2937] bg-[#0B0F19] p-6 text-white sm:flex-row sm:items-center print:border-[#E5E7EB] print:bg-white print:text-[#0B0F19]">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
            {t("eyebrow")}
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {t("title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-300 print:text-[#4B5563]">
            {t("subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 print:hidden">
          <Button asChild variant="secondary" className="h-11">
            <a href={`/api/v1/reports?from=${fromDate}&to=${toDate}&format=csv`}>
              <Download className="h-4 w-4" />
              {t("exportCsvBtn")}
            </a>
          </Button>
          <Button
            type="button"
            onClick={() => window.print()}
            className="h-11"
          >
            <Printer className="h-4 w-4" />
            {t("printPdfBtn")}
          </Button>
        </div>
      </div>

      {/* Presets & Date Range */}
      <Card className="print:hidden">
        <CardContent className="pt-5">
          <div className="flex flex-wrap items-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                applyRange(addCalendarDays(todayInDar, -6), todayInDar)
              }
              className="h-11"
            >
              {t("preset7d")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                applyRange(addCalendarDays(todayInDar, -29), todayInDar)
              }
              className="h-11"
            >
              {t("preset30d")}
            </Button>

            <div className="flex flex-wrap items-end gap-2">
              <div>
                <Label className="text-xs">{t("fromLabel")}</Label>
                <Input
                  type="date"
                  className="font-financial mt-1 h-11"
                  value={fromInput}
                  onChange={(e) => setFromInput(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-xs">{t("toLabel")}</Label>
                <Input
                  type="date"
                  className="font-financial mt-1 h-11"
                  value={toInput}
                  onChange={(e) => setToInput(e.target.value)}
                />
              </div>
              <Button
                type="button"
                onClick={() => applyRange(fromInput, toInput)}
                className="h-11"
              >
                {t("applyBtn")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Fleet Summary KPIs */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
        <Card>
          <CardHeader className="p-4 pb-1">
            <p className="text-[11px] font-semibold uppercase text-[#6B7280]">
              {t("kpiExpected")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="font-financial text-lg font-extrabold text-[#0B0F19]">
              {formatTzsAmount(totals.expectedHesabu)}/=
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-1">
            <p className="text-[11px] font-semibold uppercase text-[#6B7280]">
              {t("kpiCollected")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="font-financial text-lg font-extrabold text-[#0F766E]">
              {formatTzsAmount(totals.collectedHesabu)}/=
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-1">
            <p className="text-[11px] font-semibold uppercase text-[#6B7280]">
              {t("kpiCollectionRate")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="font-financial text-lg font-extrabold text-[#0B0F19]">
              {totals.collectionRatePct}%
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-4 pb-1">
            <p className="text-[11px] font-semibold uppercase text-[#6B7280]">
              {t("kpiExpenses")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="font-financial text-lg font-extrabold text-[#92400E]">
              {formatTzsAmount(totals.totalExpenses)}/=
            </p>
          </CardContent>
        </Card>

        <Card className="col-span-2 lg:col-span-1">
          <CardHeader className="p-4 pb-1">
            <p className="text-[11px] font-semibold uppercase text-[#6B7280]">
              {t("kpiNetProfit")}
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p
              className={cn(
                "font-financial text-lg font-extrabold",
                totals.netProfit >= 0 ? "text-[#065F46]" : "text-[#991B1B]"
              )}
            >
              {formatTzsAmount(totals.netProfit)}/=
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Per-Vehicle P&L Table */}
      <Card>
        <CardContent className="overflow-x-auto pt-6">
          {vehicles.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#6B7280]">
              {t("empty")}
            </p>
          ) : (
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-xs font-bold uppercase text-[#6B7280]">
                  <th className="pb-3">{t("colVehicle")}</th>
                  <th className="pb-3 text-right">{t("colExpected")}</th>
                  <th className="pb-3 text-right">{t("colCollected")}</th>
                  <th className="pb-3 text-right">{t("colRate")}</th>
                  <th className="pb-3 text-right">{t("colExpenses")}</th>
                  <th className="pb-3 text-right">{t("colNetProfit")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {vehicles.map((v) => (
                  <tr key={v.vehicleId}>
                    <td className="py-3.5">
                      <span className="font-financial font-bold text-[#0B0F19]">
                        {v.plateNumber}
                      </span>
                      <span className="ml-2 text-xs text-[#6B7280]">
                        {tFleet(`types.${v.type}`)}
                      </span>
                    </td>
                    <td className="font-financial py-3.5 text-right">
                      {formatTzsAmount(v.expectedHesabu)}/=
                    </td>
                    <td className="font-financial py-3.5 text-right font-semibold text-[#0F766E]">
                      {formatTzsAmount(v.collectedHesabu)}/=
                    </td>
                    <td className="font-financial py-3.5 text-right">
                      {v.collectionRatePct}%
                    </td>
                    <td className="font-financial py-3.5 text-right text-[#92400E]">
                      {formatTzsAmount(v.totalExpenses)}/=
                    </td>
                    <td
                      className={cn(
                        "font-financial py-3.5 text-right font-extrabold",
                        v.netProfit >= 0 ? "text-[#065F46]" : "text-[#991B1B]"
                      )}
                    >
                      {formatTzsAmount(v.netProfit)}/=
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
