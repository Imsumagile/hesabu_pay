import { redirect } from "next/navigation";
import { getAuthenticatedAdminFromCookies } from "@/lib/admin/session";
import { listPlatformVehicles } from "@/lib/admin/vehicles-service";
import { VehiclesClient } from "@/components/admin/vehicles-client";

export const dynamic = "force-dynamic";

export default async function AdministratorVehiclesPage() {
  const admin = await getAuthenticatedAdminFromCookies();
  if (!admin) {
    redirect("/administrator/login");
  }

  const initialData = await listPlatformVehicles({ page: 1, pageSize: 25 });

  return (
    <VehiclesClient
      admin={{
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      }}
      initialData={initialData}
    />
  );
}
