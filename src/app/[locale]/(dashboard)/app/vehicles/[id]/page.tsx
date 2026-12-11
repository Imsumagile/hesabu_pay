import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { getTodayInDar } from "@/lib/dates";
import { getOwnerVehicleDetail } from "@/lib/fleet/service";
import { VehicleDetailView } from "@/components/fleet/vehicle-detail-view";

export default async function VehicleDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const owner = await getAuthenticatedOwnerFromCookies();

  if (!owner) {
    redirect({ href: "/login", locale });
  }

  const activeOwner = owner!;
  const detailResult = await getOwnerVehicleDetail(activeOwner.id, id);

  if (!detailResult.ok) {
    notFound();
  }

  return (
    <VehicleDetailView
      vehicle={detailResult.data}
      todayInDar={getTodayInDar()}
    />
  );
}
