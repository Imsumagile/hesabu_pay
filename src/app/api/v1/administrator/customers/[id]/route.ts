import { NextRequest } from "next/server";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";
import { getPlatformCustomerDetail } from "@/lib/admin/customers-service";
import { requireAdminApiSession } from "@/lib/admin/session";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApiSession(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const detail = await getPlatformCustomerDetail(id);
  if (!detail) {
    return jsonNoStore({ ok: false, code: "CUSTOMER_NOT_FOUND" }, 404);
  }

  return jsonNoStore({ ok: true, data: detail });
}
