import { afterAll, describe, expect, it } from "vitest";
import { db, measureDbOperation } from "@/lib/db";
import { addCalendarDays, getTodayInDar, parseDateOnly } from "@/lib/dates";
import {
  getOwnerVehicleDetail,
  listOwnerVehicles,
} from "@/lib/fleet/service";
import {
  ensureOwnerFleetObligations,
  getDailyEntryData,
  getOwnerArrearsOverview,
  getOwnerDashboardSummary,
  recordDailyPayment,
} from "@/lib/ledger/service";
import { getOwnerFinancialReport } from "@/lib/reports/service";

const BENCH_PHONE = "+255749990001";

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  );
  return Math.round(sorted[idx] * 10) / 10;
}

async function cleanupBenchOwner() {
  const scope = { vehicle: { owner: { phone: BENCH_PHONE } } };
  await db.adjustment.deleteMany({ where: { payment: scope } });
  await db.notification.deleteMany({
    where: {
      OR: [{ payment: scope }, { owner: { phone: BENCH_PHONE } }],
    },
  });
  await db.payment.deleteMany({ where: scope });
  await db.owner.deleteMany({ where: { phone: BENCH_PHONE } });
}

async function seedSyntheticFleet(vehicleCount: number, daysHistory: number) {
  await cleanupBenchOwner();
  const todayStr = getTodayInDar();
  const startStr = addCalendarDays(todayStr, -(daysHistory - 1));
  const startDate = parseDateOnly(startStr);

  const owner = await db.owner.create({
    data: {
      name: `Bench Tajiri (${vehicleCount})`,
      phone: BENCH_PHONE,
      passwordHash: "hash",
      language: "sw",
      smsEnabled: false,
      pdpaConsentAt: new Date(),
    },
  });

  const vehicleTypes = ["BODA", "BAJAJI", "DALADALA", "OTHER"] as const;

  const peopleData = Array.from({ length: vehicleCount }, (_, i) => ({
    ownerId: owner.id,
    name: `Driver ${i + 1}`,
    phone: `+25575${String(1000000 + i)}`,
  }));
  await db.person.createMany({ data: peopleData });
  const people = await db.person.findMany({
    where: { ownerId: owner.id },
    select: { id: true },
  });

  const vehiclesData = Array.from({ length: vehicleCount }, (_, i) => ({
    ownerId: owner.id,
    type: vehicleTypes[i % vehicleTypes.length],
    plateNumber: `T ${String(100 + i).padStart(3, "0")} SYN`,
    nickname: `Unit ${i + 1}`,
    status: "ACTIVE" as const,
    openingArrearsBalance: i % 5 === 0 ? 25000 : 0,
  }));
  await db.vehicle.createMany({ data: vehiclesData });
  const vehicles = await db.vehicle.findMany({
    where: { ownerId: owner.id },
    orderBy: { plateNumber: "asc" },
    select: { id: true, type: true },
  });

  await db.agreement.createMany({
    data: vehicles.map((v, idx) => ({
      vehicleId: v.id,
      agreedAmount:
        v.type === "BODA"
          ? 15000
          : v.type === "BAJAJI"
            ? 30000
            : v.type === "DALADALA"
              ? 90000
              : 50000,
      frequency: idx % 15 === 0 ? "WEEKLY" : "DAILY",
      restDays: idx % 15 === 0 ? [] : [7],
      dueDayOfWeek: idx % 15 === 0 ? 7 : null,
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

  const dateObjs: Date[] = [];
  for (let d = 0; d < daysHistory; d++) {
    dateObjs.push(parseDateOnly(addCalendarDays(startStr, d)));
  }

  // Insert obligations & payments in chunks of vehicles (50 vehicles per chunk) to stay well under PgBouncer limits
  let totalObs = 0;
  let totalPays = 0;
  let totalExps = 0;

  for (let vStart = 0; vStart < vehicles.length; vStart += 50) {
    const chunk = vehicles.slice(vStart, vStart + 50);
    const obRows: Array<{
      vehicleId: string;
      date: Date;
      expectedAmount: number;
      status: "PENDING" | "PAID" | "PARTIAL" | "MISSED";
    }> = [];

    for (const v of chunk) {
      const rate =
        v.type === "BODA"
          ? 15000
          : v.type === "BAJAJI"
            ? 30000
            : v.type === "DALADALA"
              ? 90000
              : 50000;
      for (let dIdx = 0; dIdx < dateObjs.length; dIdx++) {
        const isToday = dIdx === dateObjs.length - 1;
        const status = isToday
          ? "PENDING"
          : dIdx % 20 === 0
            ? "MISSED"
            : dIdx % 10 === 0
              ? "PARTIAL"
              : "PAID";
        obRows.push({
          vehicleId: v.id,
          date: dateObjs[dIdx],
          expectedAmount: rate,
          status,
        });
      }
    }

    for (let i = 0; i < obRows.length; i += 4000) {
      await db.dailyObligation.createMany({
        data: obRows.slice(i, i + 4000),
        skipDuplicates: true,
      });
    }
    totalObs += obRows.length;

    const chunkIds = chunk.map((c) => c.id);
    const createdObs = await db.dailyObligation.findMany({
      where: {
        vehicleId: { in: chunkIds },
        status: { in: ["PAID", "PARTIAL"] },
      },
      select: {
        id: true,
        vehicleId: true,
        date: true,
        expectedAmount: true,
        status: true,
      },
    });

    const payRows = createdObs.map((ob, idx) => ({
      obligationId: ob.id,
      vehicleId: ob.vehicleId,
      date: ob.date,
      paidAmount:
        ob.status === "PARTIAL"
          ? Math.floor(ob.expectedAmount / 2)
          : ob.expectedAmount,
      method: idx % 4 === 0 ? ("MOBILE_MONEY" as const) : ("CASH" as const),
      idempotencyKey: `bench_${vehicleCount}_${ob.id}`,
      createdById: owner.id,
    }));

    for (let i = 0; i < payRows.length; i += 4000) {
      await db.payment.createMany({
        data: payRows.slice(i, i + 4000),
        skipDuplicates: true,
      });
    }
    totalPays += payRows.length;

    const expRows: Array<{
      vehicleId: string;
      category: "FUEL" | "REPAIR";
      amount: number;
      date: Date;
      note: string;
    }> = [];
    for (const v of chunk) {
      for (let m = 0; m < 12; m++) {
        const d = addCalendarDays(startStr, Math.min(daysHistory - 1, m * 30));
        expRows.push({
          vehicleId: v.id,
          category: m % 3 === 0 ? "REPAIR" : "FUEL",
          amount: m % 3 === 0 ? 25000 : 12000,
          date: parseDateOnly(d),
          note: "Synthetic expense",
        });
      }
    }
    await db.expense.createMany({ data: expRows });
    totalExps += expRows.length;
  }

  return {
    ownerId: owner.id,
    sampleVehicleId: vehicles[0].id,
    todayStr,
    obligationCount: totalObs,
    paymentCount: totalPays,
    expenseCount: totalExps,
  };
}

async function benchOp(
  name: string,
  runs: number,
  fn: () => Promise<unknown>
) {
  const totals: number[] = [];
  const dbs: number[] = [];
  let qCount = 0;
  let errorMsg: string | null = null;

  for (let i = 0; i < runs; i++) {
    try {
      const m = await measureDbOperation(fn);
      totals.push(m.totalMs);
      dbs.push(m.dbTimeMs);
      qCount = m.queryCount;
    } catch (err) {
      errorMsg = err instanceof Error ? err.message.split("\n")[0] : String(err);
      break;
    }
  }

  const sortedTotal = [...totals].sort((a, b) => a - b);
  const sortedDb = [...dbs].sort((a, b) => a - b);
  return {
    name,
    queries: qCount,
    totalP50Ms: percentile(sortedTotal, 50),
    totalP95Ms: percentile(sortedTotal, 95),
    dbP50Ms: percentile(sortedDb, 50),
    dbP95Ms: percentile(sortedDb, 95),
    error: errorMsg ?? "OK",
  };
}

describe("Stage 3 & 4 — Neon Performance & Scalability Benchmark (30, 100, 500 Vehicles x 12 Months)", () => {
  afterAll(async () => {
    await cleanupBenchOwner();
    await db.$disconnect();
  });

  for (const fleetSize of [30, 100, 500]) {
    it(`benchmarks ${fleetSize} vehicles with 12 months (365 days) of history on Neon`, async () => {
      const seeded = await seedSyntheticFleet(fleetSize, 365);
      const runs = fleetSize >= 100 ? 2 : 3;
      const memBefore = process.memoryUsage().heapUsed;

      const results = [
        await benchOp("ensureOwnerFleetObligations", runs, () =>
          ensureOwnerFleetObligations(seeded.ownerId)
        ),
        await benchOp("getOwnerDashboardSummary", runs, () =>
          getOwnerDashboardSummary(seeded.ownerId)
        ),
        await benchOp("listOwnerVehicles", runs, () =>
          listOwnerVehicles(seeded.ownerId)
        ),
        await benchOp("getOwnerVehicleDetail", runs, () =>
          getOwnerVehicleDetail(seeded.ownerId, seeded.sampleVehicleId)
        ),
        await benchOp("getDailyEntryData", runs, () =>
          getDailyEntryData(seeded.ownerId)
        ),
        await benchOp("getOwnerArrearsOverview", runs, () =>
          getOwnerArrearsOverview(seeded.ownerId)
        ),
        await benchOp("getOwnerFinancialReport (7d)", runs, () =>
          getOwnerFinancialReport(seeded.ownerId, {
            fromDate: addCalendarDays(seeded.todayStr, -6),
            toDate: seeded.todayStr,
          })
        ),
        await benchOp("getOwnerFinancialReport (30d)", runs, () =>
          getOwnerFinancialReport(seeded.ownerId, {
            fromDate: addCalendarDays(seeded.todayStr, -29),
            toDate: seeded.todayStr,
          })
        ),
      ];

      let payResultStr = "OK";
      let payMetrics = { queryCount: 0, totalMs: 0, dbTimeMs: 0 };
      try {
        const payMetric = await measureDbOperation(() =>
          recordDailyPayment({
            ownerId: seeded.ownerId,
            vehicleId: seeded.sampleVehicleId,
            dateStr: seeded.todayStr,
            paidAmount: 15000,
            method: "CASH",
            idempotencyKey: `bench_pay_${fleetSize}_${Date.now()}`,
          })
        );
        payMetrics = {
          queryCount: payMetric.queryCount,
          totalMs: Math.round(payMetric.totalMs * 10) / 10,
          dbTimeMs: Math.round(payMetric.dbTimeMs * 10) / 10,
        };
        if (!payMetric.result.ok) payResultStr = payMetric.result.code;
      } catch (err) {
        payResultStr = err instanceof Error ? err.message.split("\n")[0] : String(err);
      }

      const memAfter = process.memoryUsage().heapUsed;
      const heapDeltaMb =
        Math.round(((memAfter - memBefore) / (1024 * 1024)) * 10) / 10;

      process.stdout.write(
        `\n=== NEON BENCHMARK (${fleetSize} vehicles | ${seeded.obligationCount} obligations | ${seeded.paymentCount} payments | ${seeded.expenseCount} expenses | heapDelta=${heapDeltaMb}MB) ===\n`
      );
      console.table(results);
      process.stdout.write(
        `recordDailyPayment (${payResultStr}): ${JSON.stringify(payMetrics)}\n`
      );

      if (fleetSize === 500) {
        const explainObligations = await db.$queryRawUnsafe<
          Array<{ "QUERY PLAN": string }>
        >(
          `EXPLAIN (ANALYZE, BUFFERS) SELECT "vehicleId", SUM("expectedAmount") FROM "DailyObligation" WHERE "vehicleId" = '${seeded.sampleVehicleId}' AND date < CURRENT_DATE GROUP BY "vehicleId"`
        );
        process.stdout.write("\n=== EXPLAIN ANALYZE (DailyObligation SQL SUM) ===\n");
        for (const r of explainObligations) {
          process.stdout.write(r["QUERY PLAN"] + "\n");
        }

        const explainReport = await db.$queryRawUnsafe<
          Array<{ "QUERY PLAN": string }>
        >(
          `EXPLAIN (ANALYZE, BUFFERS) SELECT "vehicleId", SUM("paidAmount") FROM "Payment" WHERE "vehicleId" = '${seeded.sampleVehicleId}' AND date >= CURRENT_DATE - INTERVAL '30 days' GROUP BY "vehicleId"`
        );
        process.stdout.write("\n=== EXPLAIN ANALYZE (Payment 30d Range) ===\n");
        for (const r of explainReport) {
          process.stdout.write(r["QUERY PLAN"] + "\n");
        }
      }

      expect(results.length).toBe(8);
    });
  }
});
