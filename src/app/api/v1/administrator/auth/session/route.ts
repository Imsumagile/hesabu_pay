import { NextRequest } from "next/server";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";
import { getAuthenticatedAdminFromRequest } from "@/lib/admin/session";

export async function GET(request: NextRequest) {
  const admin = await getAuthenticatedAdminFromRequest(request);
  if (!admin) {
    return jsonNoStore({ ok: false, code: "ADMIN_UNAUTHENTICATED" }, 401);
  }

  return jsonNoStore({
    ok: true,
    admin: {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      mfaEnabled: admin.mfaEnabled,
      lastLoginAt: admin.lastLoginAt?.toISOString() ?? null,
      issuedAt: admin.issuedAt,
      expiresAt: admin.expiresAt,
    },
  });
}
