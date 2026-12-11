import { redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { dateOnlySchema, expenseCategorySchema } from "@/domain/validation/schemas";
import { listOwnerExpenses } from "@/lib/reports/service";
import { ExpensesView } from "@/components/expenses/expenses-view";

export default async function ExpensesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    vehicleId?: string;
    category?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const owner = await getAuthenticatedOwnerFromCookies();

  if (!owner) {
    redirect({ href: "/login", locale });
  }

  const activeOwner = owner!;
  const category =
    query.category && expenseCategorySchema.safeParse(query.category).success
      ? expenseCategorySchema.parse(query.category)
      : undefined;
  const fromDate =
    query.from && dateOnlySchema.safeParse(query.from).success
      ? query.from
      : undefined;
  const toDate =
    query.to && dateOnlySchema.safeParse(query.to).success ? query.to : undefined;

  const data = await listOwnerExpenses(activeOwner.id, {
    vehicleId: query.vehicleId,
    category,
    fromDate,
    toDate,
  });

  return (
    <ExpensesView
      todayInDar={data.todayInDar}
      fromDate={data.fromDate}
      toDate={data.toDate}
      totalAmount={data.totalAmount}
      selectedVehicleId={query.vehicleId}
      selectedCategory={category}
      vehicles={data.vehicles}
      expenses={data.expenses}
    />
  );
}
