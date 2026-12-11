import { redirect } from "next/navigation";
import { getAuthenticatedAdminFromCookies } from "@/lib/admin/session";
import { getAdminNotificationsOverview } from "@/lib/admin/notifications-service";
import { NotificationsClient } from "@/components/admin/notifications-client";

export const dynamic = "force-dynamic";

export default async function AdministratorNotificationsPage() {
  const admin = await getAuthenticatedAdminFromCookies();
  if (!admin) {
    redirect("/administrator/login");
  }

  const initialData = await getAdminNotificationsOverview({
    page: 1,
    pageSize: 25,
  });

  return (
    <NotificationsClient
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
