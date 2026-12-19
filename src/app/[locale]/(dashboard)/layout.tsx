import { redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { db } from "@/lib/db";
import { getTodayInDar, parseDateOnly, toDateOnlyString } from "@/lib/dates";
import { getTranslations } from "next-intl/server";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { MobileBottomNavigation } from "@/components/dashboard/mobile-bottom-nav";

export default async function DashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const owner = await getAuthenticatedOwnerFromCookies();

  if (!owner) {
    redirect({ href: "/login", locale });
  }

  const activeOwner = owner!;
  const todayDateObj = parseDateOnly(getTodayInDar());
  const [tNav, unloggedRows] = await Promise.all([
    getTranslations("dashboard.nav"),
    db.dailyObligation.findMany({
      where: {
        vehicle: { ownerId: activeOwner.id },
        date: { lt: todayDateObj },
        expectedAmount: { gt: 0 },
        status: "PENDING",
      },
      distinct: ["date"],
      orderBy: { date: "desc" },
      take: 5,
      select: { date: true },
    }),
  ]);

  const unloggedPastDates = unloggedRows.map((r) => toDateOnlyString(r.date));

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0B0F19]">
      <DashboardSidebar
        ownerName={activeOwner.name}
        ownerRoleLabel={tNav("fleetOwner")}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          ownerName={activeOwner.name}
          unloggedPastDates={unloggedPastDates}
        />

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-5 pb-28 sm:px-6 lg:px-8 lg:py-7 lg:pb-10">
          {children}
        </main>
      </div>

      <MobileBottomNavigation />
    </div>
  );
}
