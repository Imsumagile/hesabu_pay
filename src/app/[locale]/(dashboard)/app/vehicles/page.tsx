import { redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { getTodayInDar } from "@/lib/dates";
import { listOwnerVehicles } from "@/lib/fleet/service";
import { FleetListView } from "@/components/fleet/fleet-list-view";

export default async function VehiclesPage({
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
  const vehicles = await listOwnerVehicles(activeOwner.id);
  const todayInDar = getTodayInDar();

  return <FleetListView initialVehicles={vehicles} todayInDar={todayInDar} />;
}
