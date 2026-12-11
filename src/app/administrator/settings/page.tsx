import { redirect } from "next/navigation";
import { getAuthenticatedAdminFromCookies } from "@/lib/admin/session";
import { SettingsClient } from "@/components/admin/settings-client";

export const dynamic = "force-dynamic";

export default async function AdministratorSettingsPage() {
  const admin = await getAuthenticatedAdminFromCookies();
  if (!admin) {
    redirect("/administrator/login");
  }

  return (
    <SettingsClient
      admin={{
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      }}
      sessionInfo={{
        mfaEnabled: admin.mfaEnabled,
        lastLoginAt: admin.lastLoginAt?.toISOString() ?? null,
        expiresAt: admin.expiresAt,
        sessionVersion: admin.sessionVersion,
      }}
    />
  );
}
