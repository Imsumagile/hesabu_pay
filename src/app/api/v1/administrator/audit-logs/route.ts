import { NextRequest } from "next/server";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";
import { listAdminAuditLogs } from "@/lib/admin/audit-query-service";
import { requireAdminApiSession } from "@/lib/admin/session";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiSession(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  const page = Number.parseInt(searchParams.get("page") || "1", 10) || 1;
  const pageSize = Number.parseInt(searchParams.get("pageSize") || "25", 10) || 25;

  const data = await listAdminAuditLogs({
    search: searchParams.get("search") ?? undefined,
    action: searchParams.get("action") ?? undefined,
    adminId: searchParams.get("adminId") ?? undefined,
    fromDate: searchParams.get("fromDate") ?? undefined,
    toDate: searchParams.get("toDate") ?? undefined,
    page,
    pageSize,
  });

  return jsonNoStore({ ok: true, data });
}
