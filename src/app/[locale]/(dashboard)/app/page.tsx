import { getTranslations } from "next-intl/server";
import { CheckCircle2, ShieldCheck, Smartphone } from "lucide-react";
import { redirect } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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

  // Strictly scope all fleet queries by authenticated owner.id
  const vehicleCount = await db.vehicle.count({
    where: { ownerId: activeOwner.id },
  });

  const t = await getTranslations("dashboard.home");

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#1F2937] bg-[#0B0F19] p-6 text-white sm:p-8">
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

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
              {t("kpiExpected")}
            </p>
          </CardHeader>
          <CardContent>
            <p className="font-financial text-2xl font-extrabold text-[#0B0F19]">
              TZS 0/=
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
              TZS 0/=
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
              {vehicleCount}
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
            <p className="font-financial text-2xl font-extrabold text-[#0B0F19]">
              TZS 0/=
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Authenticated Account Status */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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

        <Card className="border-[#0F766E]/30 bg-[#0F766E]/5">
          <CardHeader className="pb-2">
            <span className="inline-flex w-fit rounded-md bg-[#0F766E] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
              {t("nextMilestoneBadge")}
            </span>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed text-[#374151]">
              {t("nextMilestoneDesc")}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
