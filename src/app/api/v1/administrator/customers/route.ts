import { NextRequest } from "next/server";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";
import { listPlatformCustomers } from "@/lib/admin/customers-service";
import { requireAdminApiSession } from "@/lib/admin/session";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiSession(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  const page = Number.parseInt(searchParams.get("page") || "1", 10) || 1;
  const pageSize = Number.parseInt(searchParams.get("pageSize") || "20", 10) || 20;

  const data = await listPlatformCustomers({
    search: searchParams.get("search") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    registeredFrom: searchParams.get("registeredFrom") ?? undefined,
    registeredTo: searchParams.get("registeredTo") ?? undefined,
    fleetSize: searchParams.get("fleetSize") ?? undefined,
    sortBy: searchParams.get("sortBy") ?? undefined,
    page,
    pageSize,
  });

  return jsonNoStore({ ok: true, data });
}
