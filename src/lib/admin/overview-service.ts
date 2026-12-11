import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { addCalendarDays, getTodayInDar } from "@/lib/dates";
import { maskPhoneForAdmin } from "./privacy";

export type OverviewRangePreset = "7d" | "30d" | "90d" | "ytd" | "custom";

export interface PlatformOverviewData {
  range: {
    preset: OverviewRangePreset;
    fromDate: string;
    toDate: string;
  };
  customers: {
    total: number;
    active: number;
    suspended: number;
    newToday: number;
    newThisWeek: number;
    newThisMonth: number;
    withVehicles: number;
    withoutVehicles: number;
  };
  fleet: {
    total: number;
    active: number;
    maintenance: number;
    inactive: number;
    avgPerRegisteredCustomer: number;
    avgPerFleetCustomer: number;
    byCategory: {
      BODA: number;
      BAJAJI: number;
      DALADALA: number;
      OTHER: number;
    };
  };
  activity: {
    paymentsToday: number;
    paymentsThisWeek: number;
    paymentsThisMonth: number;
    totalObligations: number;
    totalExpenses: number;
    totalNotifications: number;
  };
  recentRegistrations: Array<{
    id: string;
    name: string;
    maskedPhone: string;
    status: string;
    vehicleCount: number;
    createdAt: string;
  }>;
  trends: {
    customerGrowth: Array<{ date: string; count: number }>;
    vehicleGrowth: Array<{ date: string; count: number }>;
    activityTrends: Array<{ date: string; payments: number; expenses: number }>;
  };
}

function resolveDateRange(params: {
  preset?: string;
  fromDate?: string;
  toDate?: string;
  todayStr: string;
}): { preset: OverviewRangePreset; fromDate: string; toDate: string } {
  const { todayStr } = params;
  const presetRaw = params.preset ?? "30d";
  const preset: OverviewRangePreset =
    presetRaw === "7d" ||
    presetRaw === "30d" ||
    presetRaw === "90d" ||
    presetRaw === "ytd" ||
    presetRaw === "custom"
      ? presetRaw
      : "30d";

  if (
    preset === "custom" &&
    params.fromDate &&
    params.toDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(params.fromDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(params.toDate) &&
    params.fromDate <= params.toDate
  ) {
    const cappedTo = params.toDate > todayStr ? todayStr : params.toDate;
    return {
      preset: "custom",
      fromDate: params.fromDate <= cappedTo ? params.fromDate : cappedTo,
      toDate: cappedTo,
    };
  }

  if (preset === "7d") {
    return { preset: "7d", fromDate: addCalendarDays(todayStr, -6), toDate: todayStr };
  }
  if (preset === "90d") {
    return { preset: "90d", fromDate: addCalendarDays(todayStr, -89), toDate: todayStr };
  }
  if (preset === "ytd") {
    return { preset: "ytd", fromDate: `${todayStr.slice(0, 4)}-01-01`, toDate: todayStr };
  }
  return { preset: "30d", fromDate: addCalendarDays(todayStr, -29), toDate: todayStr };
}

/**
 * Converts an Africa/Dar_es_Salaam YYYY-MM-DD boundary to UTC instant
 * (EAT is UTC+3 with no DST).
 */
function eatStartOfDayUtc(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000+03:00`);
}

function eatEndOfDayUtc(dateStr: string): Date {
  return new Date(`${dateStr}T23:59:59.999+03:00`);
}

export async function getPlatformOverviewData(params?: {
  preset?: string;
  fromDate?: string;
  toDate?: string;
  now?: Date;
}): Promise<PlatformOverviewData> {
  const now = params?.now ?? new Date();
  const todayStr = getTodayInDar(now);
  const range = resolveDateRange({
    preset: params?.preset,
    fromDate: params?.fromDate,
    toDate: params?.toDate,
    todayStr,
  });

  const todayStart = eatStartOfDayUtc(todayStr);
  const weekStart = eatStartOfDayUtc(addCalendarDays(todayStr, -6));
  const monthStart = eatStartOfDayUtc(addCalendarDays(todayStr, -29));
  const rangeStart = eatStartOfDayUtc(range.fromDate);
  const rangeEnd = eatEndOfDayUtc(range.toDate);

  const [
    ownerCountsRaw,
    vehicleStatusRows,
    vehicleTypeRows,
    activityCountsRaw,
    recentOwners,
    customerTrendRows,
    vehicleTrendRows,
    paymentTrendRows,
    expenseTrendRows,
  ] = await Promise.all([
    db.$queryRaw<
      Array<{
        total: bigint;
        active: bigint;
        suspended: bigint;
        new_today: bigint;
        new_week: bigint;
        new_month: bigint;
        with_vehicles: bigint;
      }>
    >(Prisma.sql`
      SELECT
        COUNT(*)::bigint AS total,
        COUNT(*) FILTER (WHERE o."status" = 'ACTIVE')::bigint AS active,
        COUNT(*) FILTER (WHERE o."status" = 'SUSPENDED')::bigint AS suspended,
        COUNT(*) FILTER (WHERE o."createdAt" >= ${todayStart})::bigint AS new_today,
        COUNT(*) FILTER (WHERE o."createdAt" >= ${weekStart})::bigint AS new_week,
        COUNT(*) FILTER (WHERE o."createdAt" >= ${monthStart})::bigint AS new_month,
        COUNT(*) FILTER (
          WHERE EXISTS (SELECT 1 FROM "Vehicle" v WHERE v."ownerId" = o."id")
        )::bigint AS with_vehicles
      FROM "Owner" o
    `),
    db.vehicle.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    db.vehicle.groupBy({
      by: ["type"],
      _count: { _all: true },
    }),
    db.$queryRaw<
      Array<{
        payments_today: bigint;
        payments_week: bigint;
        payments_month: bigint;
        total_obligations: bigint;
        total_expenses: bigint;
        total_notifications: bigint;
      }>
    >(Prisma.sql`
      SELECT
        (SELECT COUNT(*) FROM "Payment" WHERE "createdAt" >= ${todayStart})::bigint AS payments_today,
        (SELECT COUNT(*) FROM "Payment" WHERE "createdAt" >= ${weekStart})::bigint AS payments_week,
        (SELECT COUNT(*) FROM "Payment" WHERE "createdAt" >= ${monthStart})::bigint AS payments_month,
        (SELECT COUNT(*) FROM "DailyObligation")::bigint AS total_obligations,
        (SELECT COUNT(*) FROM "Expense")::bigint AS total_expenses,
        (SELECT COUNT(*) FROM "Notification")::bigint AS total_notifications
    `),
    db.owner.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        phone: true,
        status: true,
        createdAt: true,
        _count: { select: { vehicles: true } },
      },
    }),
    db.$queryRaw<Array<{ day: string; count: bigint }>>(Prisma.sql`
      SELECT
        to_char("createdAt" AT TIME ZONE 'Africa/Dar_es_Salaam', 'YYYY-MM-DD') AS day,
        COUNT(*)::bigint AS count
      FROM "Owner"
      WHERE "createdAt" >= ${rangeStart} AND "createdAt" <= ${rangeEnd}
      GROUP BY 1
      ORDER BY 1 ASC
    `),
    db.$queryRaw<Array<{ day: string; count: bigint }>>(Prisma.sql`
      SELECT
        to_char("createdAt" AT TIME ZONE 'Africa/Dar_es_Salaam', 'YYYY-MM-DD') AS day,
        COUNT(*)::bigint AS count
      FROM "Vehicle"
      WHERE "createdAt" >= ${rangeStart} AND "createdAt" <= ${rangeEnd}
      GROUP BY 1
      ORDER BY 1 ASC
    `),
    db.$queryRaw<Array<{ day: string; count: bigint }>>(Prisma.sql`
      SELECT
        to_char("createdAt" AT TIME ZONE 'Africa/Dar_es_Salaam', 'YYYY-MM-DD') AS day,
        COUNT(*)::bigint AS count
      FROM "Payment"
      WHERE "createdAt" >= ${rangeStart} AND "createdAt" <= ${rangeEnd}
      GROUP BY 1
      ORDER BY 1 ASC
    `),
    db.$queryRaw<Array<{ day: string; count: bigint }>>(Prisma.sql`
      SELECT
        to_char("createdAt" AT TIME ZONE 'Africa/Dar_es_Salaam', 'YYYY-MM-DD') AS day,
        COUNT(*)::bigint AS count
      FROM "Expense"
      WHERE "createdAt" >= ${rangeStart} AND "createdAt" <= ${rangeEnd}
      GROUP BY 1
      ORDER BY 1 ASC
    `),
  ]);

  const oc = ownerCountsRaw[0];
  const totalCustomers = Number(oc?.total ?? 0);
  const withVehicles = Number(oc?.with_vehicles ?? 0);

  const statusMap = new Map(
    vehicleStatusRows.map((r) => [r.status, r._count._all])
  );
  const typeMap = new Map(vehicleTypeRows.map((r) => [r.type, r._count._all]));

  const activeVehicles = statusMap.get("ACTIVE") ?? 0;
  const maintenanceVehicles = statusMap.get("MAINTENANCE") ?? 0;
  const inactiveVehicles = statusMap.get("INACTIVE") ?? 0;
  const totalVehicles = activeVehicles + maintenanceVehicles + inactiveVehicles;

  const ac = activityCountsRaw[0];

  // Merge payment + expense trends by date
  const activityByDay = new Map<string, { payments: number; expenses: number }>();
  for (const row of paymentTrendRows) {
    const cur = activityByDay.get(row.day) ?? { payments: 0, expenses: 0 };
    cur.payments = Number(row.count);
    activityByDay.set(row.day, cur);
  }
  for (const row of expenseTrendRows) {
    const cur = activityByDay.get(row.day) ?? { payments: 0, expenses: 0 };
    cur.expenses = Number(row.count);
    activityByDay.set(row.day, cur);
  }

  return {
    range,
    customers: {
      total: totalCustomers,
      active: Number(oc?.active ?? 0),
      suspended: Number(oc?.suspended ?? 0),
      newToday: Number(oc?.new_today ?? 0),
      newThisWeek: Number(oc?.new_week ?? 0),
      newThisMonth: Number(oc?.new_month ?? 0),
      withVehicles,
      withoutVehicles: Math.max(0, totalCustomers - withVehicles),
    },
    fleet: {
      total: totalVehicles,
      active: activeVehicles,
      maintenance: maintenanceVehicles,
      inactive: inactiveVehicles,
      avgPerRegisteredCustomer:
        totalCustomers > 0
          ? Math.round((totalVehicles / totalCustomers) * 100) / 100
          : 0,
      avgPerFleetCustomer:
        withVehicles > 0
          ? Math.round((totalVehicles / withVehicles) * 100) / 100
          : 0,
      byCategory: {
        BODA: typeMap.get("BODA") ?? 0,
        BAJAJI: typeMap.get("BAJAJI") ?? 0,
        DALADALA: typeMap.get("DALADALA") ?? 0,
        OTHER: typeMap.get("OTHER") ?? 0,
      },
    },
    activity: {
      paymentsToday: Number(ac?.payments_today ?? 0),
      paymentsThisWeek: Number(ac?.payments_week ?? 0),
      paymentsThisMonth: Number(ac?.payments_month ?? 0),
      totalObligations: Number(ac?.total_obligations ?? 0),
      totalExpenses: Number(ac?.total_expenses ?? 0),
      totalNotifications: Number(ac?.total_notifications ?? 0),
    },
    recentRegistrations: recentOwners.map((o) => ({
      id: o.id,
      name: o.name,
      maskedPhone: maskPhoneForAdmin(o.phone),
      status: o.status,
      vehicleCount: o._count.vehicles,
      createdAt: o.createdAt.toISOString(),
    })),
    trends: {
      customerGrowth: customerTrendRows.map((r) => ({
        date: r.day,
        count: Number(r.count),
      })),
      vehicleGrowth: vehicleTrendRows.map((r) => ({
        date: r.day,
        count: Number(r.count),
      })),
      activityTrends: Array.from(activityByDay.entries())
        .sort((a, b) => (a[0] < b[0] ? -1 : 1))
        .map(([date, val]) => ({
          date,
          payments: val.payments,
          expenses: val.expenses,
        })),
    },
  };
}
