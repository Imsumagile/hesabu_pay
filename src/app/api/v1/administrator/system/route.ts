import { NextRequest } from "next/server";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";
import { requireAdminApiSession } from "@/lib/admin/session";
import { getSystemHealthOverview } from "@/lib/admin/system-service";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApiSession(request);
  if (!auth.ok) return auth.response;

  const data = await getSystemHealthOverview();
  return jsonNoStore({ ok: true, data });
}
