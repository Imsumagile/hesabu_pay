import { redirect } from "next/navigation";
import { getAuthenticatedAdminFromCookies } from "@/lib/admin/session";
import { getPlatformOverviewData } from "@/lib/admin/overview-service";
import { OverviewClient } from "@/components/admin/overview-client";

export const dynamic = "force-dynamic";

export default async function AdministratorOverviewPage() {
  const admin = await getAuthenticatedAdminFromCookies();
  if (!admin) {
    redirect("/administrator/login");
  }

  const initialData = await getPlatformOverviewData({ preset: "30d" });

  return (
    <OverviewClient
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
