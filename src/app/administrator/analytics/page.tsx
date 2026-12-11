import { redirect } from "next/navigation";
import { getAuthenticatedAdminFromCookies } from "@/lib/admin/session";
import { getPlatformAnalyticsData } from "@/lib/admin/analytics-service";
import { AnalyticsClient } from "@/components/admin/analytics-client";

export const dynamic = "force-dynamic";

export default async function AdministratorAnalyticsPage() {
  const admin = await getAuthenticatedAdminFromCookies();
  if (!admin) {
    redirect("/administrator/login");
  }

  const initialData = await getPlatformAnalyticsData({ days: 30 });

  return (
    <AnalyticsClient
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
