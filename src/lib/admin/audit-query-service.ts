import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export async function listAdminAuditLogs(params: {
  search?: string;
  action?: string;
  adminId?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));
  const skip = (page - 1) * pageSize;

  const where: Prisma.AdminAuditLogWhereInput = {};

  if (params.action && params.action !== "ALL") {
    where.action = params.action;
  }
  if (params.adminId && params.adminId !== "ALL") {
    where.adminId = params.adminId;
  }

  if (params.fromDate || params.toDate) {
    where.createdAt = {};
    if (params.fromDate && /^\d{4}-\d{2}-\d{2}$/.test(params.fromDate)) {
      where.createdAt.gte = new Date(`${params.fromDate}T00:00:00.000+03:00`);
    }
    if (params.toDate && /^\d{4}-\d{2}-\d{2}$/.test(params.toDate)) {
      where.createdAt.lte = new Date(`${params.toDate}T23:59:59.999+03:00`);
    }
  }

  const search = params.search?.trim();
  if (search) {
    where.OR = [
      { id: { contains: search, mode: "insensitive" } },
      { adminEmail: { contains: search, mode: "insensitive" } },
      { targetId: { contains: search, mode: "insensitive" } },
      { reason: { contains: search, mode: "insensitive" } },
    ];
  }

  const [total, items, admins, actionGroups] = await Promise.all([
    db.adminAuditLog.count({ where }),
    db.adminAuditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      select: {
        id: true,
        adminId: true,
        adminEmail: true,
        action: true,
        targetType: true,
        targetId: true,
        outcome: true,
        reason: true,
        previousStatus: true,
        newStatus: true,
        createdAt: true,
      },
    }),
    db.adminUser.findMany({
      orderBy: { email: "asc" },
      select: { id: true, email: true, name: true },
    }),
    db.adminAuditLog.groupBy({
      by: ["action"],
      orderBy: { action: "asc" },
    }),
  ]);

  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    filters: {
      admins,
      actions: actionGroups.map((a) => a.action),
    },
    items: items.map((row) => ({
      id: row.id,
      adminId: row.adminId,
      adminEmail: row.adminEmail,
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      outcome: row.outcome,
      reason: row.reason,
      previousStatus: row.previousStatus,
      newStatus: row.newStatus,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}
