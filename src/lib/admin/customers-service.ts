import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { recordAdminAuditLog } from "./audit";
import { maskPhoneForAdmin } from "./privacy";
import type { AuthenticatedAdmin } from "./session";

export type CustomerSortBy =
  | "newest"
  | "oldest"
  | "vehicles_desc"
  | "vehicles_asc";

export type CustomerFleetFilter =
  | "ALL"
  | "NONE"
  | "SINGLE"
  | "2_5"
  | "6_10"
  | "11_PLUS";

export interface PlatformCustomerListItem {
  id: string;
  name: string;
  maskedPhone: string;
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  lastActivityAt: string | null;
  vehicleCount: number;
  activeVehicleCount: number;
  subscriptionStatus: "NOT_IMPLEMENTED";
}

function buildFleetBucketSql(fleetSize: CustomerFleetFilter): Prisma.Sql {
  switch (fleetSize) {
    case "NONE":
      return Prisma.sql`AND COALESCE(vc.total_vehicles, 0) = 0`;
    case "SINGLE":
      return Prisma.sql`AND COALESCE(vc.total_vehicles, 0) = 1`;
    case "2_5":
      return Prisma.sql`AND COALESCE(vc.total_vehicles, 0) BETWEEN 2 AND 5`;
    case "6_10":
      return Prisma.sql`AND COALESCE(vc.total_vehicles, 0) BETWEEN 6 AND 10`;
    case "11_PLUS":
      return Prisma.sql`AND COALESCE(vc.total_vehicles, 0) >= 11`;
    default:
      return Prisma.empty;
  }
}

export async function listPlatformCustomers(params: {
  search?: string;
  status?: string;
  registeredFrom?: string;
  registeredTo?: string;
  fleetSize?: string;
  sortBy?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const offset = (page - 1) * pageSize;

  const searchTerm = params.search?.trim() ?? "";
  const searchPattern = searchTerm ? `%${searchTerm}%` : null;
  const statusFilter =
    params.status === "ACTIVE" || params.status === "SUSPENDED"
      ? params.status
      : null;

  const fromDate =
    params.registeredFrom && /^\d{4}-\d{2}-\d{2}$/.test(params.registeredFrom)
      ? new Date(`${params.registeredFrom}T00:00:00.000+03:00`)
      : null;
  const toDate =
    params.registeredTo && /^\d{4}-\d{2}-\d{2}$/.test(params.registeredTo)
      ? new Date(`${params.registeredTo}T23:59:59.999+03:00`)
      : null;

  const fleetSize: CustomerFleetFilter =
    params.fleetSize === "NONE" ||
    params.fleetSize === "SINGLE" ||
    params.fleetSize === "2_5" ||
    params.fleetSize === "6_10" ||
    params.fleetSize === "11_PLUS"
      ? params.fleetSize
      : "ALL";

  const sortBy: CustomerSortBy =
    params.sortBy === "oldest" ||
    params.sortBy === "vehicles_desc" ||
    params.sortBy === "vehicles_asc"
      ? params.sortBy
      : "newest";

  const searchClause = searchPattern
    ? Prisma.sql`AND (o."name" ILIKE ${searchPattern} OR o."phone" ILIKE ${searchPattern} OR o."id" ILIKE ${searchPattern})`
    : Prisma.empty;

  const statusClause = statusFilter
    ? Prisma.sql`AND o."status" = ${statusFilter}::"OwnerStatus"`
    : Prisma.empty;

  const fromClause = fromDate
    ? Prisma.sql`AND o."createdAt" >= ${fromDate}`
    : Prisma.empty;

  const toClause = toDate
    ? Prisma.sql`AND o."createdAt" <= ${toDate}`
    : Prisma.empty;

  const fleetClause = buildFleetBucketSql(fleetSize);

  const orderClause =
    sortBy === "oldest"
      ? Prisma.sql`ORDER BY o."createdAt" ASC`
      : sortBy === "vehicles_desc"
        ? Prisma.sql`ORDER BY COALESCE(vc.total_vehicles, 0) DESC, o."createdAt" DESC`
        : sortBy === "vehicles_asc"
          ? Prisma.sql`ORDER BY COALESCE(vc.total_vehicles, 0) ASC, o."createdAt" DESC`
          : Prisma.sql`ORDER BY o."createdAt" DESC`;

  const [countRows, itemRows] = await Promise.all([
    db.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      WITH vehicle_counts AS (
        SELECT
          v."ownerId",
          COUNT(*)::bigint AS total_vehicles,
          COUNT(*) FILTER (WHERE v."status" = 'ACTIVE')::bigint AS active_vehicles
        FROM "Vehicle" v
        GROUP BY v."ownerId"
      )
      SELECT COUNT(*)::bigint AS total
      FROM "Owner" o
      LEFT JOIN vehicle_counts vc ON vc."ownerId" = o."id"
      WHERE 1 = 1
        ${searchClause}
        ${statusClause}
        ${fromClause}
        ${toClause}
        ${fleetClause}
    `),
    db.$queryRaw<
      Array<{
        id: string;
        name: string;
        phone: string;
        status: "ACTIVE" | "SUSPENDED";
        createdAt: Date;
        lastActivityAt: Date | null;
        vehicleCount: bigint;
        activeVehicleCount: bigint;
      }>
    >(Prisma.sql`
      WITH vehicle_counts AS (
        SELECT
          v."ownerId",
          COUNT(*)::bigint AS total_vehicles,
          COUNT(*) FILTER (WHERE v."status" = 'ACTIVE')::bigint AS active_vehicles
        FROM "Vehicle" v
        GROUP BY v."ownerId"
      )
      SELECT
        o."id",
        o."name",
        o."phone",
        o."status",
        o."createdAt",
        o."lastActivityAt",
        COALESCE(vc.total_vehicles, 0)::bigint AS "vehicleCount",
        COALESCE(vc.active_vehicles, 0)::bigint AS "activeVehicleCount"
      FROM "Owner" o
      LEFT JOIN vehicle_counts vc ON vc."ownerId" = o."id"
      WHERE 1 = 1
        ${searchClause}
        ${statusClause}
        ${fromClause}
        ${toClause}
        ${fleetClause}
      ${orderClause}
      LIMIT ${pageSize}
      OFFSET ${offset}
    `),
  ]);

  const total = Number(countRows[0]?.total ?? 0);

  return {
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    items: itemRows.map((row) => ({
      id: row.id,
      name: row.name,
      maskedPhone: maskPhoneForAdmin(row.phone),
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      lastActivityAt: row.lastActivityAt?.toISOString() ?? null,
      vehicleCount: Number(row.vehicleCount),
      activeVehicleCount: Number(row.activeVehicleCount),
      subscriptionStatus: "NOT_IMPLEMENTED" as const,
    })),
  };
}

export async function getPlatformCustomerDetail(customerId: string) {
  const owner = await db.owner.findUnique({
    where: { id: customerId },
    select: {
      id: true,
      name: true,
      phone: true,
      language: true,
      status: true,
      suspendedAt: true,
      suspendedReason: true,
      lastLoginAt: true,
      lastActivityAt: true,
      createdAt: true,
    },
  });

  if (!owner) return null;

  const [vehicles, usageRows] = await Promise.all([
    db.vehicle.findMany({
      where: { ownerId: owner.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        plateNumber: true,
        type: true,
        status: true,
        createdAt: true,
      },
    }),
    db.$queryRaw<
      Array<{
        payment_count: bigint;
        expense_count: bigint;
        obligation_count: bigint;
        notification_count: bigint;
        last_payment_at: Date | null;
        last_expense_at: Date | null;
      }>
    >(Prisma.sql`
      SELECT
        (SELECT COUNT(*) FROM "Payment" p INNER JOIN "Vehicle" v ON v."id" = p."vehicleId" WHERE v."ownerId" = ${owner.id})::bigint AS payment_count,
        (SELECT COUNT(*) FROM "Expense" e INNER JOIN "Vehicle" v ON v."id" = e."vehicleId" WHERE v."ownerId" = ${owner.id})::bigint AS expense_count,
        (SELECT COUNT(*) FROM "DailyObligation" o INNER JOIN "Vehicle" v ON v."id" = o."vehicleId" WHERE v."ownerId" = ${owner.id})::bigint AS obligation_count,
        (SELECT COUNT(*) FROM "Notification" n WHERE n."ownerId" = ${owner.id})::bigint AS notification_count,
        (SELECT MAX(p."createdAt") FROM "Payment" p INNER JOIN "Vehicle" v ON v."id" = p."vehicleId" WHERE v."ownerId" = ${owner.id}) AS last_payment_at,
        (SELECT MAX(e."createdAt") FROM "Expense" e INNER JOIN "Vehicle" v ON v."id" = e."vehicleId" WHERE v."ownerId" = ${owner.id}) AS last_expense_at
    `),
  ]);

  const byCategory = { BODA: 0, BAJAJI: 0, DALADALA: 0, OTHER: 0 };
  let activeCount = 0;
  let maintenanceCount = 0;
  let inactiveCount = 0;

  for (const v of vehicles) {
    byCategory[v.type] += 1;
    if (v.status === "ACTIVE") activeCount += 1;
    else if (v.status === "MAINTENANCE") maintenanceCount += 1;
    else inactiveCount += 1;
  }

  const usage = usageRows[0];

  return {
    account: {
      id: owner.id,
      name: owner.name,
      maskedPhone: maskPhoneForAdmin(owner.phone),
      language: owner.language,
      status: owner.status,
      suspendedAt: owner.suspendedAt?.toISOString() ?? null,
      suspendedReason: owner.suspendedReason,
      lastLoginAt: owner.lastLoginAt?.toISOString() ?? null,
      lastActivityAt: owner.lastActivityAt?.toISOString() ?? null,
      createdAt: owner.createdAt.toISOString(),
    },
    fleetSummary: {
      total: vehicles.length,
      active: activeCount,
      maintenance: maintenanceCount,
      inactive: inactiveCount,
      byCategory,
    },
    vehicles: vehicles.map((v) => ({
      id: v.id,
      plateNumber: v.plateNumber,
      type: v.type,
      status: v.status,
      createdAt: v.createdAt.toISOString(),
    })),
    usage: {
      paymentEntries: Number(usage?.payment_count ?? 0),
      recordedExpenses: Number(usage?.expense_count ?? 0),
      generatedObligations: Number(usage?.obligation_count ?? 0),
      smsNotifications: Number(usage?.notification_count ?? 0),
      lastPaymentAt: usage?.last_payment_at?.toISOString() ?? null,
      lastExpenseAt: usage?.last_expense_at?.toISOString() ?? null,
    },
    subscription: {
      implemented: false,
      message:
        "Subscription management is not yet implemented. No plan, billing cycle, or enforcement is active.",
    },
  };
}

export async function suspendCustomerAccount(params: {
  admin: AuthenticatedAdmin;
  customerId: string;
  reason: string;
}): Promise<
  | { ok: true; status: "SUSPENDED" }
  | { ok: false; code: "CUSTOMER_NOT_FOUND" | "ALREADY_SUSPENDED"; status: number }
> {
  const now = new Date();
  const reason = params.reason.trim();

  const existing = await db.owner.findUnique({
    where: { id: params.customerId },
    select: { id: true, status: true },
  });

  if (!existing) {
    return { ok: false, code: "CUSTOMER_NOT_FOUND", status: 404 };
  }
  if (existing.status === "SUSPENDED") {
    return { ok: false, code: "ALREADY_SUSPENDED", status: 409 };
  }

  await db.$transaction(
    async (tx) => {
      // Increment sessionVersion so all active customer JWT sessions are invalidated immediately.
      // Vehicles, agreements, obligations, payments, and expenses are preserved untouched.
      await tx.owner.update({
        where: { id: existing.id },
        data: {
          status: "SUSPENDED",
          suspendedAt: now,
          suspendedReason: reason,
          suspendedByAdminId: params.admin.id,
          sessionVersion: { increment: 1 },
        },
      });

      await recordAdminAuditLog(
        {
          adminId: params.admin.id,
          adminEmail: params.admin.email,
          action: "CUSTOMER_SUSPENDED",
          targetType: "OWNER",
          targetId: existing.id,
          outcome: "SUCCESS",
          reason,
          previousStatus: "ACTIVE",
          newStatus: "SUSPENDED",
        },
        tx
      );
    },
    { maxWait: 10000, timeout: 20000 }
  );

  return { ok: true, status: "SUSPENDED" };
}

export async function reactivateCustomerAccount(params: {
  admin: AuthenticatedAdmin;
  customerId: string;
  reason: string;
}): Promise<
  | { ok: true; status: "ACTIVE" }
  | { ok: false; code: "CUSTOMER_NOT_FOUND" | "ALREADY_ACTIVE"; status: number }
> {
  const reason = params.reason.trim();

  const existing = await db.owner.findUnique({
    where: { id: params.customerId },
    select: { id: true, status: true },
  });

  if (!existing) {
    return { ok: false, code: "CUSTOMER_NOT_FOUND", status: 404 };
  }
  if (existing.status === "ACTIVE") {
    return { ok: false, code: "ALREADY_ACTIVE", status: 409 };
  }

  await db.$transaction(
    async (tx) => {
      await tx.owner.update({
        where: { id: existing.id },
        data: {
          status: "ACTIVE",
          suspendedAt: null,
          suspendedReason: null,
          suspendedByAdminId: null,
        },
      });

      await recordAdminAuditLog(
        {
          adminId: params.admin.id,
          adminEmail: params.admin.email,
          action: "CUSTOMER_REACTIVATED",
          targetType: "OWNER",
          targetId: existing.id,
          outcome: "SUCCESS",
          reason,
          previousStatus: "SUSPENDED",
          newStatus: "ACTIVE",
        },
        tx
      );
    },
    { maxWait: 10000, timeout: 20000 }
  );

  return { ok: true, status: "ACTIVE" };
}
