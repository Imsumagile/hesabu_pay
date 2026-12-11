import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export interface VehicleBalanceSqlResult {
  todayPending: number;
  totalVehicleArrears: number;
  overdueDaysCount: number;
}

type DbExecutor = Prisma.TransactionClient | typeof db;

interface BalanceRow {
  vehicleId: string;
  todayPending: bigint | number;
  totalVehicleArrears: bigint | number;
  overdueDaysCount: bigint | number;
}

/**
 * Computes `todayPending`, `totalVehicleArrears`, and `overdueDaysCount` directly
 * in PostgreSQL using CTE + SUM aggregation.
 *
 * Matches `calculateVehicleBalances` in `src/domain/ledger/calculate-balance.ts`
 * bit-for-bit without loading historical obligations, payments, or adjustments into memory.
 */
export async function getFleetVehicleBalancesSql(params: {
  ownerId: string;
  todayStr: string;
  vehicleId?: string;
  executor?: DbExecutor;
}): Promise<Map<string, VehicleBalanceSqlResult>> {
  const exec = params.executor ?? db;
  const vehicleFilter = params.vehicleId
    ? Prisma.sql`AND v."id" = ${params.vehicleId}`
    : Prisma.empty;

  const rows = await exec.$queryRaw<BalanceRow[]>(Prisma.sql`
    WITH payment_effective AS (
      SELECT
        p."id",
        p."obligationId",
        (p."paidAmount" + COALESCE(SUM(a."deltaAmount"), 0))::bigint AS effective_amount
      FROM "Payment" p
      INNER JOIN "Vehicle" v ON v."id" = p."vehicleId"
      LEFT JOIN "Adjustment" a ON a."paymentId" = p."id"
      WHERE v."ownerId" = ${params.ownerId}
        ${vehicleFilter}
      GROUP BY p."id", p."obligationId", p."paidAmount"
    ),
    obligation_paid AS (
      SELECT
        o."id",
        o."vehicleId",
        o."date",
        o."expectedAmount",
        o."markedMissedAt",
        COALESCE(SUM(pe.effective_amount), 0)::bigint AS ob_paid
      FROM "DailyObligation" o
      INNER JOIN "Vehicle" v ON v."id" = o."vehicleId"
      LEFT JOIN payment_effective pe ON pe."obligationId" = o."id"
      WHERE v."ownerId" = ${params.ownerId}
        ${vehicleFilter}
      GROUP BY o."id", o."vehicleId", o."date", o."expectedAmount", o."markedMissedAt"
    ),
    vehicle_agg AS (
      SELECT
        op."vehicleId",
        COALESCE(SUM(
          CASE
            WHEN op."date" = ${params.todayStr}::date
              AND op."expectedAmount" > 0
              AND op.ob_paid = 0
              AND op."markedMissedAt" IS NULL
            THEN op."expectedAmount"::bigint
            ELSE 0::bigint
          END
        ), 0)::bigint AS today_pending,
        COALESCE(SUM(
          CASE
            WHEN op."date" < ${params.todayStr}::date THEN op."expectedAmount"::bigint
            WHEN op."date" = ${params.todayStr}::date
              AND op."expectedAmount" > 0
              AND (op.ob_paid > 0 OR op."markedMissedAt" IS NOT NULL)
            THEN op."expectedAmount"::bigint
            ELSE 0::bigint
          END
        ), 0)::bigint AS settled_or_past_expected,
        COALESCE(SUM(op.ob_paid), 0)::bigint AS total_effective_paid,
        COALESCE(SUM(
          CASE
            WHEN op."date" < ${params.todayStr}::date
              AND op."expectedAmount" > 0
              AND op.ob_paid < op."expectedAmount"
            THEN 1::bigint
            WHEN op."date" = ${params.todayStr}::date
              AND op."expectedAmount" > 0
              AND (
                (op.ob_paid > 0 AND op.ob_paid < op."expectedAmount")
                OR (op.ob_paid = 0 AND op."markedMissedAt" IS NOT NULL)
              )
            THEN 1::bigint
            ELSE 0::bigint
          END
        ), 0)::bigint AS overdue_days_count
      FROM obligation_paid op
      GROUP BY op."vehicleId"
    )
    SELECT
      v."id" AS "vehicleId",
      COALESCE(va.today_pending, 0)::bigint AS "todayPending",
      GREATEST(
        0::bigint,
        v."openingArrearsBalance"::bigint
        + COALESCE(va.settled_or_past_expected, 0)
        - COALESCE(va.total_effective_paid, 0)
      )::bigint AS "totalVehicleArrears",
      COALESCE(va.overdue_days_count, 0)::bigint AS "overdueDaysCount"
    FROM "Vehicle" v
    LEFT JOIN vehicle_agg va ON va."vehicleId" = v."id"
    WHERE v."ownerId" = ${params.ownerId}
      ${vehicleFilter}
  `);

  const result = new Map<string, VehicleBalanceSqlResult>();
  for (const r of rows) {
    result.set(r.vehicleId, {
      todayPending: Number(r.todayPending),
      totalVehicleArrears: Number(r.totalVehicleArrears),
      overdueDaysCount: Number(r.overdueDaysCount),
    });
  }
  return result;
}
