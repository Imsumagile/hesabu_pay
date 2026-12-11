import { NextRequest } from "next/server";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";
import { getPlatformOverviewData } from "@/lib/admin/overview-service";
import { requireAdminApiSession } from "@/lib/admin/session";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiSession(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  const data = await getPlatformOverviewData({
    preset: searchParams.get("preset") ?? undefined,
    fromDate: searchParams.get("from") ?? undefined,
    toDate: searchParams.get("to") ?? undefined,
  });

  return jsonNoStore({ ok: true, data });
}
