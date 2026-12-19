import { redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { getOwnerDashboardSummary } from "@/lib/ledger/service";
import { DashboardOverviewClient } from "@/components/dashboard/dashboard-overview-client";

function getDarGreetingAndDate(locale: "sw" | "en", now: Date = new Date()) {
  const hourStr = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    hour12: false,
    timeZone: "Africa/Dar_es_Salaam",
  }).format(now);
  const hour = Number.parseInt(hourStr, 10) || 12;

  const greetingKey: "morning" | "afternoon" | "evening" =
    hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";

  const localizedDate = new Intl.DateTimeFormat(
    locale === "sw" ? "sw-TZ" : "en-GB",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "Africa/Dar_es_Salaam",
    }
  ).format(now);

  return { greetingKey, localizedDate };
}

export default async function DashboardHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale === "en" ? "en" : "sw";
  const owner = await getAuthenticatedOwnerFromCookies();

  if (!owner) {
    redirect({ href: "/login", locale: rawLocale });
  }

  const activeOwner = owner!;
  const summary = await getOwnerDashboardSummary(activeOwner.id);
  const { greetingKey, localizedDate } = getDarGreetingAndDate(locale);

  return (
    <DashboardOverviewClient
      ownerName={activeOwner.name}
      locale={locale}
      greetingKey={greetingKey}
      localizedDate={localizedDate}
      summary={summary}
    />
  );
}
