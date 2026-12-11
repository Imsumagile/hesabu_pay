import { redirect } from "next/navigation";
import { getAuthenticatedAdminFromCookies } from "@/lib/admin/session";
import { listAdminAuditLogs } from "@/lib/admin/audit-query-service";
import { AuditLogsClient } from "@/components/admin/audit-logs-client";

export const dynamic = "force-dynamic";

export default async function AdministratorAuditLogsPage() {
  const admin = await getAuthenticatedAdminFromCookies();
  if (!admin) {
    redirect("/administrator/login");
  }

  const initialData = await listAdminAuditLogs({ page: 1, pageSize: 25 });

  return (
    <AuditLogsClient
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
