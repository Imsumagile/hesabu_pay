import { db } from "@/lib/db";
import { getSmsProvider } from "./provider";

export const MAX_SMS_DELIVERY_ATTEMPTS = 3;

export async function dispatchQueuedNotificationsByIds(
  notificationIds: string[]
): Promise<{ sent: number; failed: number }> {
  if (notificationIds.length === 0) {
    return { sent: 0, failed: 0 };
  }

  const rows = await db.notification.findMany({
    where: {
      id: { in: notificationIds },
      status: { in: ["QUEUED", "FAILED"] },
      attempts: { lt: MAX_SMS_DELIVERY_ATTEMPTS },
    },
  });

  const provider = getSmsProvider();
  let sent = 0;
  let failed = 0;

  for (const row of rows) {
    const res = await provider.sendSms({
      to: row.recipientPhone,
      message: row.message,
    });

    if (res.ok) {
      sent += 1;
      await db.notification.update({
        where: { id: row.id },
        data: {
          status: "SENT",
          providerRef: res.providerRef ?? null,
          sentAt: new Date(),
          lastError: null,
          attempts: { increment: 1 },
        },
      });
    } else {
      failed += 1;
      await db.notification.update({
        where: { id: row.id },
        data: {
          status: "FAILED",
          lastError: res.error ?? "SMS send failed",
          attempts: { increment: 1 },
        },
      });
    }
  }

  return { sent, failed };
}

export async function processPendingSmsOutboxBatch(
  limit: number = 50
): Promise<{ processed: number; sent: number; failed: number }> {
  const pending = await db.notification.findMany({
    where: {
      status: { in: ["QUEUED", "FAILED"] },
      attempts: { lt: MAX_SMS_DELIVERY_ATTEMPTS },
    },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true },
  });

  if (pending.length === 0) {
    return { processed: 0, sent: 0, failed: 0 };
  }

  const ids = pending.map((p) => p.id);
  const { sent, failed } = await dispatchQueuedNotificationsByIds(ids);
  return { processed: ids.length, sent, failed };
}
