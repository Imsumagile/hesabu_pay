import { NextRequest } from "next/server";
import { processPendingSmsOutboxBatch } from "@/lib/sms/outbox";
import { verifyCronBearer } from "@/lib/cron/auth";
import { trackJobExecution } from "@/lib/admin/system-service";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";

async function handleProcessNotifications(request: NextRequest) {
  if (!verifyCronBearer(request)) {
    return jsonNoStore({ ok: false, code: "UNAUTHORIZED_CRON" }, 401);
  }

  const result = await trackJobExecution("retry-sms", () =>
    processPendingSmsOutboxBatch(50)
  );
  return jsonNoStore({ ok: true, ...result });
}

export async function POST(request: NextRequest) {
  return handleProcessNotifications(request);
}

export async function GET(request: NextRequest) {
  return handleProcessNotifications(request);
}
