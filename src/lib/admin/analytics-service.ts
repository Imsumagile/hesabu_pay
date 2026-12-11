import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { addCalendarDays, getTodayInDar } from "@/lib/dates";
import { maskPhoneForAdmin } from "./privacy";

export async function getPlatformAnalyticsData(params?: {
  days?: number;
  now?: Date;
}) {
  const now = params?.now ?? new Date();
  const days = Math.min(365, Math.max(7, params?.days ?? 30));
  const todayStr = getTodayInDar(now);
  const fromStr = addCalendarDays(todayStr, -(days - 1));
  const fromUtc = new Date(`${fromStr}T00:00:00.000+03:00`);

  const [
    fleetBucketsRaw,
    engagementRaw,
    activityTotalsRaw,
    regTrendsRaw,
    vehTrendsRaw,
    recentlyActiveOwners,
    dormantOwners,
  ] = await Promise.all([
    db.$queryRaw<
      Array<{
        bucket: string;
        customer_count: bigint;
      }>
    >(Prisma.sql`
      WITH owner_fleets AS (
        SELECT
          o."id",
          COUNT(v."id")::int AS vcount
        FROM "Owner" o
        LEFT JOIN "Vehicle" v ON v."ownerId" = o."id"
        GROUP BY o."id"
      )
      SELECT
        CASE
          WHEN vcount = 0 THEN '0'
          WHEN vcount = 1 THEN '1'
          WHEN vcount BETWEEN 2 AND 5 THEN '2-5'
          WHEN vcount BETWEEN 6 AND 10 THEN '6-10'
          WHEN vcount BETWEEN 11 AND 30 THEN '11-30'
          WHEN vcount BETWEEN 31 AND 100 THEN '31-100'
          ELSE '100+'
        END AS bucket,
        COUNT(*)::bigint AS customer_count
      FROM owner_fleets
      GROUP BY 1
    `),
    db.$queryRaw<
      Array<{
        total_customers: bigint;
        with_fleet: bigint;
        engaged_in_period: bigint;
        dormant_in_period: bigint;
      }>
    >(Prisma.sql`
      SELECT
        COUNT(*)::bigint AS total_customers,
        COUNT(*) FILTER (
          WHERE EXISTS (SELECT 1 FROM "Vehicle" v WHERE v."ownerId" = o."id")
        )::bigint AS with_fleet,
        COUNT(*) FILTER (
          WHERE o."lastActivityAt" IS NOT NULL AND o."lastActivityAt" >= ${fromUtc}
        )::bigint AS engaged_in_period,
        COUNT(*) FILTER (
          WHERE o."lastActivityAt" IS NULL OR o."lastActivityAt" < ${fromUtc}
        )::bigint AS dormant_in_period
      FROM "Owner" o
    `),
    db.$queryRaw<
      Array<{
        payments_in_period: bigint;
        expenses_in_period: bigint;
        sms_in_period: bigint;
      }>
    >(Prisma.sql`
      SELECT
        (SELECT COUNT(*) FROM "Payment" WHERE "createdAt" >= ${fromUtc})::bigint AS payments_in_period,
        (SELECT COUNT(*) FROM "Expense" WHERE "createdAt" >= ${fromUtc})::bigint AS expenses_in_period,
        (SELECT COUNT(*) FROM "Notification" WHERE "createdAt" >= ${fromUtc})::bigint AS sms_in_period
    `),
    db.$queryRaw<Array<{ day: string; count: bigint }>>(Prisma.sql`
      SELECT
        to_char("createdAt" AT TIME ZONE 'Africa/Dar_es_Salaam', 'YYYY-MM-DD') AS day,
        COUNT(*)::bigint AS count
      FROM "Owner"
      WHERE "createdAt" >= ${fromUtc}
      GROUP BY 1
      ORDER BY 1 ASC
    `),
    db.$queryRaw<Array<{ day: string; count: bigint }>>(Prisma.sql`
      SELECT
        to_char("createdAt" AT TIME ZONE 'Africa/Dar_es_Salaam', 'YYYY-MM-DD') AS day,
        COUNT(*)::bigint AS count
      FROM "Vehicle"
      WHERE "createdAt" >= ${fromUtc}
      GROUP BY 1
      ORDER BY 1 ASC
    `),
    db.owner.findMany({
      where: { lastActivityAt: { gte: fromUtc } },
      orderBy: { lastActivityAt: "desc" },
      take: 8,
      select: {
        id: true,
        name: true,
        phone: true,
        lastActivityAt: true,
        _count: { select: { vehicles: true } },
      },
    }),
    db.owner.findMany({
      where: {
        OR: [{ lastActivityAt: null }, { lastActivityAt: { lt: fromUtc } }],
      },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        name: true,
        phone: true,
        createdAt: true,
        lastActivityAt: true,
        _count: { select: { vehicles: true } },
      },
    }),
  ]);

  const bucketOrder = ["0", "1", "2-5", "6-10", "11-30", "31-100", "100+"];
  const bucketMap = new Map(
    fleetBucketsRaw.map((b) => [b.bucket, Number(b.customer_count)])
  );

  const eng = engagementRaw[0];
  const act = activityTotalsRaw[0];
  const totalCustomers = Number(eng?.total_customers ?? 0);
  const withFleet = Number(eng?.with_fleet ?? 0);

  return {
    periodDays: days,
    fromDate: fromStr,
    toDate: todayStr,
    metricDefinition:
      "Engaged customers are owners with recorded application activity (login, payment, expense, or vehicle action) within the selected window, distinct from registration.",
    engagement: {
      totalCustomers,
      withFleet,
      withoutFleet: Math.max(0, totalCustomers - withFleet),
      engagedInPeriod: Number(eng?.engaged_in_period ?? 0),
      dormantInPeriod: Number(eng?.dormant_in_period ?? 0),
    },
    activityInPeriod: {
      payments: Number(act?.payments_in_period ?? 0),
      expenses: Number(act?.expenses_in_period ?? 0),
      smsNotifications: Number(act?.sms_in_period ?? 0),
    },
    fleetSizeDistribution: bucketOrder.map((bucket) => ({
      bucket:
        bucket === "0"
          ? "0 vehicles"
          : bucket === "1"
            ? "1 vehicle"
            : `${bucket} vehicles`,
      count: bucketMap.get(bucket) ?? 0,
    })),
    registrationTrends: regTrendsRaw.map((r) => ({
      date: r.day,
      count: Number(r.count),
    })),
    vehicleTrends: vehTrendsRaw.map((r) => ({
      date: r.day,
      count: Number(r.count),
    })),
    recentlyActiveCustomers: recentlyActiveOwners.map((o) => ({
      id: o.id,
      name: o.name,
      maskedPhone: maskPhoneForAdmin(o.phone),
      vehicleCount: o._count.vehicles,
      lastActivityAt: o.lastActivityAt?.toISOString() ?? null,
    })),
    dormantCustomers: dormantOwners.map((o) => ({
      id: o.id,
      name: o.name,
      maskedPhone: maskPhoneForAdmin(o.phone),
      vehicleCount: o._count.vehicles,
      createdAt: o.createdAt.toISOString(),
      lastActivityAt: o.lastActivityAt?.toISOString() ?? null,
    })),
  };
}
