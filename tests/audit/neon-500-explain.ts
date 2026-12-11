import { afterAll, describe, expect, it } from "vitest";
import { db, measureDbOperation } from "@/lib/db";
import { addCalendarDays, getTodayInDar, parseDateOnly } from "@/lib/dates";
import { listOwnerVehicles, getOwnerVehicleDetail } from "@/lib/fleet/service";
import {
  getDailyEntryData,
  getOwnerArrearsOverview,
  getOwnerDashboardSummary,
  reconcileOwnerObligationsLight,
  recordDailyPayment,
} from "@/lib/ledger/service";
import { getOwnerFinancialReport } from "@/lib/reports/service";

const BENCH_PHONE = "+255749990002";

async function cleanupBench500() {
  const scope = { vehicle: { owner: { phone: BENCH_PHONE } } };
  await db.adjustment.deleteMany({ where: { payment: scope } });
  await db.notification.deleteMany({
    where: { owner: { phone: BENCH_PHONE } },
  });
  await db.payment.deleteMany({ where: scope });
  await db.expense.deleteMany({ where: scope });
  await db.dailyObligation.deleteMany({ where: scope });
  await db.assignment.deleteMany({ where: scope });
  await db.agreement.deleteMany({ where: scope });
  await db.person.deleteMany({ where: { owner: { phone: BENCH_PHONE } } });
  await db.vehicle.deleteMany({ where: { owner: { phone: BENCH_PHONE } } });
  await db.owner.deleteMany({ where: { phone: BENCH_PHONE } });
}

async function seed500(daysHistory = 365) {
  await cleanupBench500();

  const todayStr = getTodayInDar();
  const startStr = addCalendarDays(todayStr, -(daysHistory - 1));
  const startDate = parseDateOnly(startStr);

  const owner = await db.owner.create({
    data: {
      name: "Bench Tajiri (500)",
      phone: BENCH_PHONE,
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=4$c2FsdA$hash",
      language: "sw",
      pdpaConsentAt: new Date(),
    },
  });

  const types = ["BODA", "BAJAJI", "DALADALA", "OTHER"] as const;
  await db.vehicle.createMany({
    data: Array.from({ length: 500 }, (_, i) => ({
      ownerId: owner.id,
      type: types[i % 4],
      plateNumber: `T500B${String(i + 1).padStart(3, "0")}`,
      nickname: `Veh ${i + 1}`,
      openingArrearsBalance: i % 5 === 0 ? 30000 : 0,
      status: "ACTIVE",
    })),
  });

  await db.person.createMany({
    data: Array.from({ length: 500 }, (_, i) => ({
      ownerId: owner.id,
      name: `Driver ${i + 1}`,
      phone: `+25575500${String(i + 1).padStart(4, "0")}`,
    })),
  });

  const vehicles = await db.vehicle.findMany({
    where: { ownerId: owner.id },
    orderBy: { plateNumber: "asc" },
    select: { id: true, type: true },
  });
  const people = await db.person.findMany({
    where: { ownerId: owner.id },
    orderBy: { phone: "asc" },
    select: { id: true },
  });

  await db.agreement.createMany({
    data: vehicles.map((v) => ({
      vehicleId: v.id,
      agreedAmount:
        v.type === "BODA"
          ? 15000
          : v.type === "BAJAJI"
            ? 30000
            : v.type === "DALADALA"
              ? 90000
              : 50000,
      frequency: "DAILY",
      restDays: [],
      effectiveFrom: startDate,
      effectiveTo: null,
    })),
  });

  await db.assignment.createMany({
    data: vehicles.map((v, idx) => ({
      vehicleId: v.id,
      personId: people[idx].id,
      role: "DRIVER",
      startDate,
      endDate: null,
    })),
  });

  // Fast server-side SQL bulk seed (takes seconds instead of minutes over WAN)
  const totalObs = await db.$executeRawUnsafe(
    `INSERT INTO "DailyObligation" ("id", "vehicleId", "date", "expectedAmount", "status", "createdAt", "updatedAt")
     SELECT
       'ob_' || substr(md5(v."id" || '_' || g.d::text), 1, 20),
       v."id",
       ('${startStr}'::date + g.d),
       CASE v."type"
         WHEN 'BODA' THEN 15000
         WHEN 'BAJAJI' THEN 30000
         WHEN 'DALADALA' THEN 90000
         ELSE 50000
       END,
       (CASE
         WHEN g.d = ${daysHistory - 1} THEN 'PENDING'
         WHEN g.d % 20 = 0 THEN 'MISSED'
         WHEN g.d % 10 = 0 THEN 'PARTIAL'
         ELSE 'PAID'
       END)::"ObligationStatus",
       NOW(),
       NOW()
     FROM "Vehicle" v
     CROSS JOIN generate_series(0, ${daysHistory - 1}) AS g(d)
     WHERE v."ownerId" = $1
     ON CONFLICT ("vehicleId", "date") DO NOTHING`,
    owner.id
  );

  const totalPays = await db.$executeRawUnsafe(
    `INSERT INTO "Payment" ("id", "obligationId", "vehicleId", "date", "paidAmount", "method", "idempotencyKey", "createdById", "createdAt")
     SELECT
       'pay_' || substr(md5(o."id"), 1, 20),
       o."id",
       o."vehicleId",
       o."date",
       CASE WHEN o."status" = 'PARTIAL' THEN o."expectedAmount" / 2 ELSE o."expectedAmount" END,
       (CASE WHEN extract(day from o."date")::int % 4 = 0 THEN 'MOBILE_MONEY' ELSE 'CASH' END)::"PaymentMethod",
       'b500_' || o."id",
       $1,
       NOW()
     FROM "DailyObligation" o
     INNER JOIN "Vehicle" v ON v."id" = o."vehicleId"
     WHERE v."ownerId" = $1
       AND o."status" IN ('PAID', 'PARTIAL')
     ON CONFLICT ("idempotencyKey") DO NOTHING`,
    owner.id
  );

  const totalExps = await db.$executeRawUnsafe(
    `INSERT INTO "Expense" ("id", "vehicleId", "date", "category", "amount", "note", "createdAt")
     SELECT
       'exp_' || substr(md5(v."id" || '_' || m::text), 1, 20),
       v."id",
       ('${startStr}'::date + LEAST(${daysHistory - 1}, m * 30)),
       (CASE WHEN m % 2 = 0 THEN 'FUEL' ELSE 'REPAIR' END)::"ExpenseCategory",
       12000,
       'Synthetic expense',
       NOW()
     FROM "Vehicle" v
     CROSS JOIN generate_series(0, 11) AS m
     WHERE v."ownerId" = $1`,
    owner.id
  );

  return {
    ownerId: owner.id,
    sampleVehicleId: vehicles[0].id,
    todayStr,
    totalObs: Number(totalObs),
    totalPays: Number(totalPays),
    totalExps: Number(totalExps),
  };
}

describe("Stage 4 & 7 — 500-Vehicle Post-Optimization Benchmark + EXPLAIN ANALYZE on Neon", () => {
  afterAll(async () => {
    await cleanupBench500();
    await db.$disconnect();
  });

  it("benchmarks 500 vehicles (182,500 obligations) and runs EXPLAIN (ANALYZE, BUFFERS)", async () => {
    const seeded = await seed500(365);

    const ops: Array<{
      name: string;
      fn: () => Promise<unknown>;
    }> = [
      {
        name: "reconcileOwnerObligationsLight",
        fn: () => reconcileOwnerObligationsLight(seeded.ownerId),
      },
      {
        name: "getOwnerDashboardSummary",
        fn: () => getOwnerDashboardSummary(seeded.ownerId),
      },
      {
        name: "listOwnerVehicles",
        fn: () => listOwnerVehicles(seeded.ownerId),
      },
      {
        name: "getOwnerVehicleDetail",
        fn: () => getOwnerVehicleDetail(seeded.ownerId, seeded.sampleVehicleId),
      },
      {
        name: "getDailyEntryData",
        fn: () => getDailyEntryData(seeded.ownerId),
      },
      {
        name: "getOwnerArrearsOverview",
        fn: () => getOwnerArrearsOverview(seeded.ownerId),
      },
      {
        name: "getOwnerFinancialReport (7d)",
        fn: () =>
          getOwnerFinancialReport(seeded.ownerId, {
            fromDate: addCalendarDays(seeded.todayStr, -6),
            toDate: seeded.todayStr,
          }),
      },
      {
        name: "getOwnerFinancialReport (30d)",
        fn: () =>
          getOwnerFinancialReport(seeded.ownerId, {
            fromDate: addCalendarDays(seeded.todayStr, -29),
            toDate: seeded.todayStr,
          }),
      },
      {
        name: "recordDailyPayment",
        fn: () =>
          recordDailyPayment({
            ownerId: seeded.ownerId,
            vehicleId: seeded.sampleVehicleId,
            dateStr: seeded.todayStr,
            paidAmount: 15000,
            method: "CASH",
            idempotencyKey: `b500_pay_${Date.now()}`,
          }),
      },
    ];

    const memBefore = process.memoryUsage().heapUsed;
    const summary: Array<Record<string, unknown>> = [];
    for (const op of ops) {
      const m = await measureDbOperation(op.fn);
      summary.push({
        name: op.name,
        queries: m.queryCount,
        totalMs: Math.round(m.totalMs * 10) / 10,
        dbTimeMs: Math.round(m.dbTimeMs * 10) / 10,
      });
    }
    const memAfter = process.memoryUsage().heapUsed;

    console.log(
      `\n=== NEON 500-VEHICLE BENCHMARK (${seeded.totalObs} obligations | ${seeded.totalPays} payments | ${seeded.totalExps} expenses | heapDelta=${((memAfter - memBefore) / (1024 * 1024)).toFixed(1)}MB) ===`
    );
    console.table(summary);

    // Run EXPLAIN (ANALYZE, BUFFERS) on the core SQL balance aggregation query
    const explainRows = await db.$queryRawUnsafe<Array<{ "QUERY PLAN": string }>>(
      `EXPLAIN (ANALYZE, BUFFERS)
      WITH payment_effective AS (
        SELECT p."id", p."obligationId", (p."paidAmount" + COALESCE(SUM(a."deltaAmount"), 0))::bigint AS effective_amount
        FROM "Payment" p
        INNER JOIN "Vehicle" v ON v."id" = p."vehicleId"
        LEFT JOIN "Adjustment" a ON a."paymentId" = p."id"
        WHERE v."ownerId" = '${seeded.ownerId}'
        GROUP BY p."id", p."obligationId", p."paidAmount"
      ),
      obligation_paid AS (
        SELECT o."id", o."vehicleId", o."date", o."expectedAmount", o."markedMissedAt",
               COALESCE(SUM(pe.effective_amount), 0)::bigint AS ob_paid
        FROM "DailyObligation" o
        INNER JOIN "Vehicle" v ON v."id" = o."vehicleId"
        LEFT JOIN payment_effective pe ON pe."obligationId" = o."id"
        WHERE v."ownerId" = '${seeded.ownerId}'
        GROUP BY o."id", o."vehicleId", o."date", o."expectedAmount", o."markedMissedAt"
      )
      SELECT v."id", v."openingArrearsBalance", COUNT(op."id") AS ob_count
      FROM "Vehicle" v
      LEFT JOIN obligation_paid op ON op."vehicleId" = v."id"
      WHERE v."ownerId" = '${seeded.ownerId}'
      GROUP BY v."id", v."openingArrearsBalance"`
    );
    console.log("\n=== EXPLAIN (ANALYZE, BUFFERS) — 500 VEHICLES x 365 DAYS SQL AGGREGATION ===");
    for (const r of explainRows) {
      console.log(r["QUERY PLAN"]);
    }

    expect(summary.length).toBe(9);
  });
});
