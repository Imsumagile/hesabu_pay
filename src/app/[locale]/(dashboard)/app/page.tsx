import { getTranslations } from "next-intl/server";
import {
  AlertTriangle,
  ArrowRight,
  CarFront,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Link, redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { formatTzsAmount } from "@/lib/dates";
import { getOwnerDashboardSummary } from "@/lib/ledger/service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default async function DashboardHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const owner = await getAuthenticatedOwnerFromCookies();

  if (!owner) {
    redirect({ href: "/login", locale });
  }

  const activeOwner = owner!;
  const summary = await getOwnerDashboardSummary(activeOwner.id);

  const t = await getTranslations("dashboard.home");
  const tFleet = await getTranslations("fleet");

  return (
    <div className="space-y-6">
      {/* Header Banner + Quick Action to /app/daily */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl border border-[#1F2937] bg-[#0B0F19] p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
            {t("welcomeEyebrow")}
          </span>
          <h1
            data-testid="dashboard-welcome-heading"
            className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
          >
            {t("welcomeTitle", { name: activeOwner.name })}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
            {t("welcomeSubtitle")}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:shrink-0">
          <Button asChild size="lg" className="h-12 px-6">
            <Link href="/app/daily">
              <ClipboardCheck className="h-4 w-4" />
              {t("recordTodayCta")}
            </Link>
          </Button>
          {summary.totalFleetArrears > 0 && (
            <Button
              asChild
              size="sm"
              variant="secondary"
              className="h-10 justify-center"
            >
              <Link href="/app/arrears">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                {t("viewArrearsCta")}
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Unlogged Past Dates Banner */}
      {summary.unloggedPastDates.length > 0 && (
        <Link
          href={`/app/daily?date=${summary.unloggedPastDates[0]}`}
          className="flex items-center justify-between gap-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 text-sm font-semibold text-[#92400E] transition-colors hover:bg-amber-100/80"
        >
          <span className="inline-flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {t("unloggedPastBanner", {
              count: summary.unloggedPastDates.length,
            })}
          </span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </Link>
      )}

      {/* Live KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("kpiExpected")}
            </p>
          </CardHeader>
          <CardContent>
            <p className="font-financial text-2xl font-extrabold text-[#0B0F19]">
              TZS {formatTzsAmount(summary.todayExpected)}/=
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("kpiCollected")}
            </p>
          </CardHeader>
          <CardContent>
            <p className="font-financial text-2xl font-extrabold text-[#0F766E]">
              TZS {formatTzsAmount(summary.todayCollected)}/=
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("kpiPending")}
            </p>
          </CardHeader>
          <CardContent>
            <p className="font-financial text-2xl font-extrabold text-[#0B0F19]">
              {summary.todayPendingVehiclesCount}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("kpiArrears")}
            </p>
          </CardHeader>
          <CardContent>
            <p
              className={cn(
                "font-financial text-2xl font-extrabold",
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

      {/* Vehicles Not Yet Paid Today */}
      {summary.totalVehiclesCount > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t("pendingListTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            {summary.pendingTodayVehicles.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-sm text-[#065F46]">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#10B981]" />
                <div>
                  <p className="font-bold">{t("allSettledTitle")}</p>
                  <p className="text-xs">{t("allSettledDesc")}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {summary.pendingTodayVehicles.map((v) => (
                  <div
                    key={v.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-financial text-sm font-extrabold text-[#0B0F19]">
                          {v.plateNumber}
                        </span>
                        <Badge
                          variant={
                            v.obligationStatus === "PARTIAL"
                              ? "partial"
                              : "neutral"
                          }
                        >
                          {tFleet(`obligationStatuses.${v.obligationStatus}`)}
                        </Badge>
                      </div>
                      <p className="font-financial mt-0.5 text-xs text-[#6B7280]">
                        TZS {formatTzsAmount(v.paidAmount)}/= /{" "}
                        {formatTzsAmount(v.expectedAmount)}/=
                      </p>
                    </div>

                    <Button asChild size="sm" className="h-10">
                      <Link href="/app/daily">
                        {t("logNowBtn")}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Fleet Quick Access & Account Security */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="border-[#0F766E]/30 bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CarFront className="h-5 w-5 text-[#0F766E]" />
              {t("manageFleetTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed text-[#4B5563]">
              {t("manageFleetDesc")}
            </p>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="h-12 w-full sm:w-auto"
            >
              <Link href="/app/vehicles">
                {summary.totalVehiclesCount === 0
                  ? t("addFirstVehicleCta")
                  : t("manageFleetCta")}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-5 w-5 text-[#0F766E]" />
              {t("accountCardTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5">
              <span className="inline-flex items-center gap-2 text-[#4B5563]">
                <Smartphone className="h-4 w-4 text-[#0F766E]" />
                {t("verifiedPhone")}
              </span>
              <span
                data-testid="dashboard-owner-phone"
                className="font-financial font-bold text-[#0B0F19]"
              >
                {activeOwner.phone}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#065F46]">
              <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
              <span>{t("sessionRule")}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
