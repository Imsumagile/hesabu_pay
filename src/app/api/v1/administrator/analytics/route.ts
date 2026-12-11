import { NextRequest } from "next/server";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";
import { getPlatformAnalyticsData } from "@/lib/admin/analytics-service";
import { requireAdminApiSession } from "@/lib/admin/session";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiSession(request);
  if (!auth.ok) return auth.response;

  const days =
    Number.parseInt(request.nextUrl.searchParams.get("days") || "30", 10) || 30;
  const data = await getPlatformAnalyticsData({ days });

  return jsonNoStore({ ok: true, data });
}
