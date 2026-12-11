import { NextRequest } from "next/server";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";
import { getAdminNotificationsOverview } from "@/lib/admin/notifications-service";
import { requireAdminApiSession } from "@/lib/admin/session";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiSession(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  const page = Number.parseInt(searchParams.get("page") || "1", 10) || 1;
  const pageSize = Number.parseInt(searchParams.get("pageSize") || "25", 10) || 25;

  const data = await getAdminNotificationsOverview({
    status: searchParams.get("status") ?? undefined,
    type: searchParams.get("type") ?? undefined,
    page,
    pageSize,
  });

  return jsonNoStore({ ok: true, data });
}
