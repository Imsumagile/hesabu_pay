import { NextRequest } from "next/server";
import { getAuthenticatedOwnerFromRequest } from "@/lib/auth";
import { getOwnerArrearsOverview } from "@/lib/ledger/service";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";

export async function GET(request: NextRequest) {
  const owner = await getAuthenticatedOwnerFromRequest(request);
  if (!owner) {
    return jsonNoStore({ ok: false, code: "UNAUTHORIZED" }, 401);
  }

  const overview = await getOwnerArrearsOverview(owner.id);
  return jsonNoStore({ ok: true, ...overview });
}
