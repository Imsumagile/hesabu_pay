import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { ensureAllFleetObligationsForCron } from "@/lib/ledger/service";
import { trackJobExecution } from "@/lib/admin/system-service";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";

function verifyCronBearer(request: NextRequest): boolean {
  const expected = process.env.CRON_SECRET?.trim() ?? "";
  if (!expected || expected === "replace-with-cron-bearer-secret") {
    return false;
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return false;
  }

  const provided = authHeader.slice(7).trim();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) {
    return false;
  }

  return crypto.timingSafeEqual(a, b);
}

async function handleGenerateObligations(request: NextRequest) {
  if (!verifyCronBearer(request)) {
    return jsonNoStore({ ok: false, code: "UNAUTHORIZED_CRON" }, 401);
  }

  const summary = await trackJobExecution("generate-obligations", () =>
    ensureAllFleetObligationsForCron()
  );
  return jsonNoStore({
    ok: true,
    ...summary,
  });
}

export async function POST(request: NextRequest) {
  return handleGenerateObligations(request);
}

export async function GET(request: NextRequest) {
  return handleGenerateObligations(request);
}
