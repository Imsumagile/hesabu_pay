import { redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { getOwnerArrearsOverview } from "@/lib/ledger/service";
import { ArrearsView } from "@/components/ledger/arrears-view";

export default async function ArrearsPage({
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
  const overview = await getOwnerArrearsOverview(activeOwner.id);

  return (
    <ArrearsView
      todayInDar={overview.todayInDar}
      totalFleetArrears={overview.totalFleetArrears}
      vehiclesInArrearsCount={overview.vehiclesInArrearsCount}
      vehicles={overview.vehicles}
    />
  );
}
