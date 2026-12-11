import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getTodayInDar, parseDateOnly } from "@/lib/dates";
import { formatOwnerReminderSms } from "@/domain/ledger/sms-formatter";
import { dispatchQueuedNotificationsByIds } from "@/lib/sms/outbox";
import { ensureAllFleetObligationsForCron } from "@/lib/ledger/service";
import { verifyCronBearer } from "@/lib/cron/auth";
import { trackJobExecution } from "@/lib/admin/system-service";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";

async function handleOwnerReminders(request: NextRequest) {
  if (!verifyCronBearer(request)) {
    return jsonNoStore({ ok: false, code: "UNAUTHORIZED_CRON" }, 401);
  }

  const payload = await trackJobExecution("owner-reminders", async () => {
    const now = new Date();
    const todayStr = getTodayInDar(now);
    const todayDate = parseDateOnly(todayStr);

    // Ensure all past obligations exist before scanning for unlogged days
    await ensureAllFleetObligationsForCron(now);

    const owners = await db.owner.findMany({
      where: { smsEnabled: true, status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        phone: true,
        language: true,
        vehicles: {
          select: {
            plateNumber: true,
            obligations: {
              where: {
                date: { lt: todayDate },
                expectedAmount: { gt: 0 },
                status: "PENDING",
                markedMissedAt: null,
                payments: { none: {} },
              },
              select: { id: true },
            },
          },
        },
      },
    });

    const queuedIds: string[] = [];

    for (const owner of owners) {
      const platesWithUnlogged: string[] = [];
      let unloggedObligationsCount = 0;

      for (const v of owner.vehicles) {
        if (v.obligations.length > 0) {
          platesWithUnlogged.push(v.plateNumber);
          unloggedObligationsCount += v.obligations.length;
        }
      }

      if (unloggedObligationsCount === 0) continue;

      const idempotencyKey = `owner_reminder:${owner.id}:${todayStr}`;
      const existing = await db.notification.findUnique({
        where: { idempotencyKey },
        select: { id: true },
      });
      if (existing) continue;

      const message = formatOwnerReminderSms({
        locale: owner.language,
        ownerName: owner.name,
        unloggedCount: platesWithUnlogged.length,
        plateNumbers: platesWithUnlogged,
      });

      const notif = await db.notification.create({
        data: {
          type: "OWNER_REMINDER",
          ownerId: owner.id,
          recipientPhone: owner.phone,
          message,
          idempotencyKey,
          status: "QUEUED",
        },
        select: { id: true },
      });

      queuedIds.push(notif.id);
    }

    const dispatchResult = await dispatchQueuedNotificationsByIds(queuedIds);

    return {
      todayStr,
      ownersNotified: queuedIds.length,
      ...dispatchResult,
    };
  });

  return jsonNoStore({
    ok: true,
    ...payload,
  });
}

export async function POST(request: NextRequest) {
  return handleOwnerReminders(request);
}

export async function GET(request: NextRequest) {
  return handleOwnerReminders(request);
}
