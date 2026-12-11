import { NextRequest } from "next/server";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";
import { requireAdminApiSession } from "@/lib/admin/session";
import { listPlatformVehicles } from "@/lib/admin/vehicles-service";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiSession(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  const page = Number.parseInt(searchParams.get("page") || "1", 10) || 1;
  const pageSize = Number.parseInt(searchParams.get("pageSize") || "25", 10) || 25;

  const data = await listPlatformVehicles({
    search: searchParams.get("search") ?? undefined,
    category: searchParams.get("category") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    ownerId: searchParams.get("ownerId") ?? undefined,
    page,
    pageSize,
  });

  return jsonNoStore({ ok: true, data });
}
