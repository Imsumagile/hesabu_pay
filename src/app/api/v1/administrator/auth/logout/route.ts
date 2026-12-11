import { NextRequest } from "next/server";
import { enforcePostSecurity, jsonNoStore } from "@/app/api/v1/auth/_helpers";
import { recordAdminAuditLog } from "@/lib/admin/audit";
import {
  clearAdminSessionCookie,
  getAuthenticatedAdminFromRequest,
} from "@/lib/admin/session";

export async function POST(request: NextRequest) {
  const csrfError = enforcePostSecurity(request);
  if (csrfError) return csrfError;

  const admin = await getAuthenticatedAdminFromRequest(request);
  if (admin) {
    await recordAdminAuditLog({
      adminId: admin.id,
      adminEmail: admin.email,
      action: "ADMIN_LOGOUT",
      targetType: "ADMIN_USER",
      targetId: admin.id,
      outcome: "SUCCESS",
    });
  }

  const response = jsonNoStore({ ok: true });
  clearAdminSessionCookie(response);
  return response;
}
