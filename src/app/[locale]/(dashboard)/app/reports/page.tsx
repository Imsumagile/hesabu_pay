import { redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { dateOnlySchema } from "@/domain/validation/schemas";
import { getOwnerFinancialReport } from "@/lib/reports/service";
import { ReportsView } from "@/components/reports/reports-view";

export default async function ReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const owner = await getAuthenticatedOwnerFromCookies();

  if (!owner) {
    redirect({ href: "/login", locale });
  }

  const activeOwner = owner!;
  const fromDate =
    query.from && dateOnlySchema.safeParse(query.from).success
      ? query.from
      : undefined;
  const toDate =
    query.to && dateOnlySchema.safeParse(query.to).success ? query.to : undefined;

  const report = await getOwnerFinancialReport(activeOwner.id, {
    fromDate,
    toDate,
  });

  return (
    <ReportsView
      todayInDar={report.todayInDar}
      fromDate={report.fromDate}
      toDate={report.toDate}
      totals={report.totals}
      vehicles={report.vehicles}
    />
  );
}
