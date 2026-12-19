import { redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { isValidDateOnlyString } from "@/lib/dates";
import { getDailyEntryData } from "@/lib/ledger/service";
import { DailyEntryView } from "@/components/ledger/daily-entry-view";

export default async function DailyHesabuEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ date?: string; vehicleId?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const owner = await getAuthenticatedOwnerFromCookies();

  if (!owner) {
    redirect({ href: "/login", locale });
  }

  const activeOwner = owner!;
  const requestedDate =
    query.date && isValidDateOnlyString(query.date) ? query.date : undefined;

  const data = await getDailyEntryData(activeOwner.id, requestedDate);

  return (
    <DailyEntryView
      selectedDate={data.selectedDate}
      todayInDar={data.todayInDar}
      unloggedPastDates={data.unloggedPastDates}
      summary={data.summary}
      vehicles={data.vehicles}
      initialVehicleId={query.vehicleId}
    />
  );
}
