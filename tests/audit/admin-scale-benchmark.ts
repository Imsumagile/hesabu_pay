import { afterAll, describe, expect, it } from "vitest";
import { db, measureDbOperation } from "@/lib/db";
import { getPlatformOverviewData } from "@/lib/admin/overview-service";
import {
  getPlatformCustomerDetail,
  listPlatformCustomers,
} from "@/lib/admin/customers-service";
import { listPlatformVehicles } from "@/lib/admin/vehicles-service";
import { getPlatformAnalyticsData } from "@/lib/admin/analytics-service";

const ADMIN_BENCH_PREFIX = "+255747";

async function cleanupAdminBenchOwners() {
  const scope = { vehicle: { owner: { phone: { startsWith: ADMIN_BENCH_PREFIX } } } };
  await db.adjustment.deleteMany({ where: { payment: scope } });
  await db.notification.deleteMany({
    where: { owner: { phone: { startsWith: ADMIN_BENCH_PREFIX } } },
  });
  await db.payment.deleteMany({ where: scope });
  await db.expense.deleteMany({ where: scope });
  await db.dailyObligation.deleteMany({ where: scope });
  await db.assignment.deleteMany({ where: scope });
  await db.agreement.deleteMany({ where: scope });
  await db.person.deleteMany({
    where: { owner: { phone: { startsWith: ADMIN_BENCH_PREFIX } } },
  });
  await db.vehicle.deleteMany({
    where: { owner: { phone: { startsWith: ADMIN_BENCH_PREFIX } } },
  });
  await db.owner.deleteMany({
    where: { phone: { startsWith: ADMIN_BENCH_PREFIX } },
  });
}

async function seedCustomersSql(customerCount: number) {
  await cleanupAdminBenchOwners();

  await db.$executeRawUnsafe(
    `INSERT INTO "Owner" ("id", "name", "phone", "passwordHash", "sessionVersion", "status", "language", "smsEnabled", "pdpaConsentAt", "lastActivityAt", "createdAt", "updatedAt")
     SELECT
       'adm_o_' || ${customerCount} || '_' || g.i,
       'Bench Owner ' || g.i,
       '${ADMIN_BENCH_PREFIX}' || lpad(g.i::text, 6, '0'),
       '$argon2id$v=19$m=65536,t=3,p=4$c2FsdA$hash',
       0,
       (CASE WHEN g.i % 20 = 0 THEN 'SUSPENDED' ELSE 'ACTIVE' END)::"OwnerStatus",
       'sw'::"Locale",
       true,
       NOW() - ((g.i % 90) || ' days')::interval,
       CASE WHEN g.i % 3 = 0 THEN NOW() - ((g.i % 15) || ' days')::interval ELSE NULL END,
       NOW() - ((g.i % 90) || ' days')::interval,
       NOW()
     FROM generate_series(1, ${customerCount}) AS g(i)`
  );

  // Give ~70% of customers 1-3 vehicles
  await db.$executeRawUnsafe(
    `INSERT INTO "Vehicle" ("id", "ownerId", "type", "plateNumber", "openingArrearsBalance", "status", "createdAt", "updatedAt")
     SELECT
       'adm_v_' || ${customerCount} || '_' || g.i || '_' || v.k,
       'adm_o_' || ${customerCount} || '_' || g.i,
       (CASE (g.i + v.k) % 4 WHEN 0 THEN 'BODA' WHEN 1 THEN 'BAJAJI' WHEN 2 THEN 'DALADALA' ELSE 'OTHER' END)::"VehicleType",
       'T' || lpad(g.i::text, 4, '0') || 'A' || v.k,
       0,
       (CASE WHEN (g.i + v.k) % 10 = 0 THEN 'MAINTENANCE' ELSE 'ACTIVE' END)::"VehicleStatus",
       NOW() - ((g.i % 60) || ' days')::interval,
       NOW()
     FROM generate_series(1, ${customerCount}) AS g(i)
     CROSS JOIN generate_series(1, 3) AS v(k)
     WHERE g.i % 10 <> 0 AND v.k <= ((g.i % 3) + 1)`
  );

  return `adm_o_${customerCount}_1`;
}

describe("Stage 9 — Admin Portal Scalability Benchmark (100, 1000, 5000 Customers on Neon)", () => {
  afterAll(async () => {
    await cleanupAdminBenchOwners();
    await db.$disconnect();
  });

  for (const count of [100, 1000, 5000]) {
    it(`benchmarks admin portal queries for ${count} synthetic customers on Neon`, async () => {
      const sampleOwnerId = await seedCustomersSql(count);
      const memBefore = process.memoryUsage().heapUsed;

      const ops: Array<{ name: string; fn: () => Promise<unknown> }> = [
        { name: "getPlatformOverviewData", fn: () => getPlatformOverviewData({ preset: "30d" }) },
        { name: "listPlatformCustomers (p1)", fn: () => listPlatformCustomers({ page: 1, pageSize: 20 }) },
        {
          name: "listPlatformCustomers (search)",
          fn: () => listPlatformCustomers({ search: "Bench Owner 50", page: 1, pageSize: 20 }),
        },
        {
          name: "getPlatformCustomerDetail",
          fn: () => getPlatformCustomerDetail(sampleOwnerId),
        },
        { name: "listPlatformVehicles (p1)", fn: () => listPlatformVehicles({ page: 1, pageSize: 25 }) },
        { name: "getPlatformAnalyticsData", fn: () => getPlatformAnalyticsData({ days: 30 }) },
      ];

      const rows: Array<Record<string, unknown>> = [];
      for (const op of ops) {
        const m = await measureDbOperation(op.fn);
        rows.push({
          operation: op.name,
          queries: m.queryCount,
          totalMs: Math.round(m.totalMs * 10) / 10,
          dbTimeMs: Math.round(m.dbTimeMs * 10) / 10,
        });
      }

      const memAfter = process.memoryUsage().heapUsed;
      console.log(
        `\n=== ADMIN PORTAL BENCHMARK (${count} customers | heapDelta=${((memAfter - memBefore) / (1024 * 1024)).toFixed(1)}MB) ===`
      );
      console.table(rows);
      expect(rows.length).toBe(6);
    }, 300000);
  }
});
