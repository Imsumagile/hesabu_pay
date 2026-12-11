import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { maskPhoneForAdmin, sanitizeErrorSummary } from "./privacy";

export async function getAdminNotificationsOverview(params: {
  status?: string;
  type?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));
  const skip = (page - 1) * pageSize;

  const where: Prisma.NotificationWhereInput = {};
  if (
    params.status === "QUEUED" ||
    params.status === "SENT" ||
    params.status === "FAILED"
  ) {
    where.status = params.status;
  }
  if (
    params.type === "CREW_RECEIPT" ||
    params.type === "ADJUSTMENT_NOTICE" ||
    params.type === "OWNER_REMINDER"
  ) {
    where.type = params.type;
  }

  const [
    statusGroups,
    typeGroups,
    retryCount,
    dailyRows,
    totalFiltered,
    items,
  ] = await Promise.all([
    db.notification.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    db.notification.groupBy({
      by: ["type"],
      _count: { _all: true },
    }),
    db.notification.count({
      where: { attempts: { gt: 1 } },
    }),
    db.$queryRaw<Array<{ day: string; total: bigint; failed: bigint }>>(Prisma.sql`
      SELECT
        to_char("createdAt" AT TIME ZONE 'Africa/Dar_es_Salaam', 'YYYY-MM-DD') AS day,
        COUNT(*)::bigint AS total,
        COUNT(*) FILTER (WHERE "status" = 'FAILED')::bigint AS failed
      FROM "Notification"
      GROUP BY 1
      ORDER BY 1 DESC
      LIMIT 14
    `),
    db.notification.count({ where }),
    db.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      select: {
        id: true,
        type: true,
        status: true,
        attempts: true,
        recipientPhone: true,
        lastError: true,
        sentAt: true,
        createdAt: true,
        owner: {
          select: { id: true, name: true },
        },
      },
    }),
  ]);

  const statusMap = new Map(
    statusGroups.map((s) => [s.status, s._count._all])
  );
  const typeMap = new Map(typeGroups.map((t) => [t.type, t._count._all]));

  const queued = statusMap.get("QUEUED") ?? 0;
  const sent = statusMap.get("SENT") ?? 0;
  const failed = statusMap.get("FAILED") ?? 0;

  return {
    page,
    pageSize,
    total: totalFiltered,
    totalPages: Math.max(1, Math.ceil(totalFiltered / pageSize)),
    summary: {
      total: queued + sent + failed,
      pending: queued,
      sent,
      failed,
      retriedCount: retryCount,
      byType: {
        CREW_RECEIPT: typeMap.get("CREW_RECEIPT") ?? 0,
        ADJUSTMENT_NOTICE: typeMap.get("ADJUSTMENT_NOTICE") ?? 0,
        OWNER_REMINDER: typeMap.get("OWNER_REMINDER") ?? 0,
      },
    },
    dailyActivity: dailyRows
      .map((r) => ({
        date: r.day,
        total: Number(r.total),
        failed: Number(r.failed),
      }))
      .reverse(),
    items: items.map((n) => ({
      id: n.id,
      type: n.type,
      status: n.status,
      attempts: n.attempts,
      maskedRecipient: maskPhoneForAdmin(n.recipientPhone),
      customerId: n.owner?.id ?? null,
      customerName: n.owner?.name ?? "Unknown",
      sanitizedError: sanitizeErrorSummary(n.lastError),
      createdAt: n.createdAt.toISOString(),
      sentAt: n.sentAt?.toISOString() ?? null,
    })),
  };
}
