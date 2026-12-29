import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getFleetVehicleBalancesSql } from "./balance-sql";
import {
  addCalendarDays,
  getTodayInDar,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/dates";
import { dispatchQueuedNotificationsByIds } from "@/lib/sms/outbox";
import {
  calculateEffectivePaymentAmount,
  calculateObligationTotalPaid,
  resolveObligationStatus,
} from "@/domain/ledger/calculate-balance";
import {
  planMissingObligationsForVehicle,
  resolveScheduledObligation,
} from "@/domain/ledger/calculate-obligation";
import {
  formatCrewAdjustmentSms,
  formatCrewPaymentReceiptSms,
} from "@/domain/ledger/sms-formatter";

export type LedgerErrorCode =
  | "VEHICLE_NOT_FOUND"
  | "PAYMENT_NOT_FOUND"
  | "FUTURE_DATE_NOT_ALLOWED"
  | "DUPLICATE_IDEMPOTENCY_KEY"
  | "INVALID_CREW_PERSON"
  | "CANNOT_MARK_ZERO_OBLIGATION_MISSED"
  | "OBLIGATION_ALREADY_HAS_PAYMENTS"
  | "ADJUSTMENT_EXCEEDS_PAYMENT_AMOUNT";

export type LedgerResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: LedgerErrorCode; status: number };

/**
 * Ensures all scheduled DailyObligation rows exist from each vehicle's earliest agreement
 * up through todayInDar without auto-marking unlogged past days PAID or MISSED.
 */
export async function ensureOwnerFleetObligations(
  ownerId: string,
  now: Date = new Date()
): Promise<{ createdCount: number; todayStr: string }> {
  const todayStr = getTodayInDar(now);

  const vehicles = await db.vehicle.findMany({
    where: { ownerId },
    select: {
      id: true,
      status: true,
      agreements: true,
      obligations: {
        select: { date: true },
      },
    },
  });

  const rowsToCreate: Array<{
    vehicleId: string;
    date: Date;
    expectedAmount: number;
    status: "PENDING" | "REST_DAY" | "INACTIVE_GARAGE";
  }> = [];

  for (const v of vehicles) {
    const existingDates = v.obligations.map((o) => toDateOnlyString(o.date));
    const planned = planMissingObligationsForVehicle({
      vehicleStatus: v.status,
      agreements: v.agreements,
      existingDateStrings: existingDates,
      todayStr,
    });

    for (const item of planned) {
      rowsToCreate.push({
        vehicleId: v.id,
        date: parseDateOnly(item.dateStr),
        expectedAmount: item.expectedAmount,
        status: item.status,
      });
    }
  }

  if (rowsToCreate.length > 0) {
    const created = await db.dailyObligation.createMany({
      data: rowsToCreate,
      skipDuplicates: true,
    });
    return { createdCount: created.count, todayStr };
  }

  return { createdCount: 0, todayStr };
}

const RECONCILE_CACHE_TTL_MS = 60_000;
const reconcileLightCache = new Map<string, number>();

export function invalidateOwnerReconcileCache(ownerId?: string): void {
  if (!ownerId) {
    reconcileLightCache.clear();
    return;
  }
  for (const key of reconcileLightCache.keys()) {
    if (key.startsWith(`${ownerId}:`)) {
      reconcileLightCache.delete(key);
    }
  }
}

/**
 * Lightweight page-load reconciliation: checks with a single indexed EXISTS query
 * whether any active-agreement vehicle is missing today's DailyObligation row.
 * When routine cron generation already ran, skips loading historical obligations.
 */
export async function reconcileOwnerObligationsLight(
  ownerId: string,
  now: Date = new Date()
): Promise<{ createdCount: number; todayStr: string }> {
  const todayStr = getTodayInDar(now);
  const cacheKey = `${ownerId}:${todayStr}`;
  const isLiveMode = process.env.NODE_ENV !== "test";

  if (isLiveMode) {
    const cachedUntil = reconcileLightCache.get(cacheKey);
    if (cachedUntil && Date.now() < cachedUntil) {
      return { createdCount: 0, todayStr };
    }
  }

  const missingToday = await db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT v."id"
    FROM "Vehicle" v
    WHERE v."ownerId" = ${ownerId}
      AND EXISTS (
        SELECT 1 FROM "Agreement" a
        WHERE a."vehicleId" = v."id" AND a."effectiveFrom" <= ${todayStr}::date
      )
      AND NOT EXISTS (
        SELECT 1 FROM "DailyObligation" o
        WHERE o."vehicleId" = v."id" AND o."date" = ${todayStr}::date
      )
    LIMIT 1
  `);

  if (missingToday.length === 0) {
    if (isLiveMode) {
      reconcileLightCache.set(cacheKey, Date.now() + RECONCILE_CACHE_TTL_MS);
    }
    return { createdCount: 0, todayStr };
  }

  const result = await ensureOwnerFleetObligations(ownerId, now);
  if (isLiveMode) {
    reconcileLightCache.set(cacheKey, Date.now() + RECONCILE_CACHE_TTL_MS);
  }
  return result;
}

export async function ensureAllFleetObligationsForCron(
  now: Date = new Date()
): Promise<{
  todayStr: string;
  vehiclesProcessed: number;
  obligationsCreated: number;
}> {
  const todayStr = getTodayInDar(now);

  const vehicles = await db.vehicle.findMany({
    where: {
      agreements: { some: {} },
    },
    select: {
      id: true,
      status: true,
      agreements: true,
      obligations: {
        select: { date: true },
      },
    },
  });

  const rowsToCreate: Array<{
    vehicleId: string;
    date: Date;
    expectedAmount: number;
    status: "PENDING" | "REST_DAY" | "INACTIVE_GARAGE";
  }> = [];

  for (const v of vehicles) {
    const existingDates = v.obligations.map((o) => toDateOnlyString(o.date));
    const planned = planMissingObligationsForVehicle({
      vehicleStatus: v.status,
      agreements: v.agreements,
      existingDateStrings: existingDates,
      todayStr,
    });

    for (const item of planned) {
      rowsToCreate.push({
        vehicleId: v.id,
        date: parseDateOnly(item.dateStr),
        expectedAmount: item.expectedAmount,
        status: item.status,
      });
    }
  }

  let obligationsCreated = 0;
  if (rowsToCreate.length > 0) {
    const created = await db.dailyObligation.createMany({
      data: rowsToCreate,
      skipDuplicates: true,
    });
    obligationsCreated = created.count;
  }

  return {
    todayStr,
    vehiclesProcessed: vehicles.length,
    obligationsCreated,
  };
}

export async function getDailyEntryData(
  ownerId: string,
  requestedDateStr?: string,
  now: Date = new Date()
) {
  const { todayStr } = await reconcileOwnerObligationsLight(ownerId, now);
  const selectedDate =
    requestedDateStr && requestedDateStr <= todayStr
      ? requestedDateStr
      : todayStr;

  const selectedDateObj = parseDateOnly(selectedDate);
  const todayDateObj = parseDateOnly(todayStr);

  const [vehicles, balancesMap, unloggedDateRows] = await Promise.all([
    db.vehicle.findMany({
      where: { ownerId },
      orderBy: [{ status: "asc" }, { plateNumber: "asc" }],
      include: {
        agreements: {
          orderBy: { effectiveFrom: "desc" },
        },
        assignments: {
          where: { endDate: null },
          include: { person: true },
          orderBy: { role: "asc" },
        },
        obligations: {
          where: { date: selectedDateObj },
          include: {
            payments: {
              orderBy: { createdAt: "asc" },
              include: {
                handedOverBy: true,
                adjustments: { orderBy: { createdAt: "asc" } },
              },
            },
          },
        },
      },
    }),
    getFleetVehicleBalancesSql({ ownerId, todayStr }),
    db.dailyObligation.findMany({
      where: {
        vehicle: { ownerId },
        date: { lt: todayDateObj },
        expectedAmount: { gt: 0 },
        status: "PENDING",
      },
      distinct: ["date"],
      orderBy: { date: "desc" },
      take: 10,
      select: { date: true },
    }),
  ]);

  let expectedForDate = 0;
  let collectedForDate = 0;
  let pendingVehiclesForDate = 0;
  let totalFleetArrears = 0;

  const vehicleCards = vehicles.map((v) => {
    const balances = balancesMap.get(v.id) ?? {
      todayPending: 0,
      totalVehicleArrears: Math.max(0, v.openingArrearsBalance),
      overdueDaysCount: 0,
    };
    totalFleetArrears += balances.totalVehicleArrears;

    const obForDate = v.obligations[0] ?? null;

    const scheduled = resolveScheduledObligation({
      vehicleStatus: selectedDate === todayStr ? v.status : "ACTIVE",
      agreements: v.agreements,
      dateStr: selectedDate,
    });

    const expectedAmt = obForDate
      ? obForDate.expectedAmount
      : scheduled.shouldExist
        ? scheduled.expectedAmount
        : 0;

    const paidAmt = obForDate ? calculateObligationTotalPaid(obForDate) : 0;

    const statusForDate = obForDate
      ? resolveObligationStatus({
          expectedAmount: obForDate.expectedAmount,
          currentStatus: obForDate.status,
          markedMissedAt: obForDate.markedMissedAt,
          totalPaid: paidAmt,
        })
      : scheduled.initialStatus;

    expectedForDate += expectedAmt;
    collectedForDate += paidAmt;
    if (statusForDate === "PENDING" && expectedAmt > 0) {
      pendingVehiclesForDate += 1;
    }

    const activeAgreement =
      v.agreements.find((a) => a.effectiveTo === null) ?? null;

    return {
      id: v.id,
      type: v.type,
      plateNumber: v.plateNumber,
      nickname: v.nickname,
      vehicleStatus: v.status,
      frequency: activeAgreement?.frequency ?? "DAILY",
      isScheduledDueDay: obForDate !== null || scheduled.shouldExist,
      expectedAmount: expectedAmt,
      paidAmount: paidAmt,
      remainingAmount: Math.max(0, expectedAmt - paidAmt),
      obligationStatus: statusForDate,
      obligationNote: obForDate?.note ?? null,
      totalVehicleArrears: balances.totalVehicleArrears,
      activeCrew: v.assignments.map((a) => ({
        role: a.role,
        personId: a.person.id,
        name: a.person.name,
        phone: a.person.phone,
      })),
      payments: (obForDate?.payments ?? []).map((p) => ({
        id: p.id,
        paidAmount: p.paidAmount,
        effectiveAmount: calculateEffectivePaymentAmount(p),
        method: p.method,
        handedOverByName: p.handedOverBy?.name ?? null,
        note: p.note,
        createdAt: p.createdAt.toISOString(),
      })),
    };
  });

  const unloggedPastDates = unloggedDateRows.map((row) =>
    toDateOnlyString(row.date)
  );

  return {
    selectedDate,
    todayInDar: todayStr,
    unloggedPastDates,
    summary: {
      expectedForDate,
      collectedForDate,
      pendingVehiclesForDate,
      totalFleetArrears,
    },
    vehicles: vehicleCards,
  };
}

export async function getOwnerCollectionTrend(
  ownerId: string,
  days: number = 30,
  now: Date = new Date()
): Promise<Array<{ date: string; collected: number }>> {
  const todayStr = getTodayInDar(now);
  const startStr = addCalendarDays(todayStr, -(days - 1));

  const rows = await db.$queryRaw<
    Array<{ day: string; collected: bigint }>
  >(Prisma.sql`
    WITH payment_effective AS (
      SELECT
        p."date",
        (p."paidAmount" + COALESCE(SUM(a."deltaAmount"), 0))::bigint AS effective_amount
      FROM "Payment" p
      INNER JOIN "Vehicle" v ON v."id" = p."vehicleId"
      LEFT JOIN "Adjustment" a ON a."paymentId" = p."id"
      WHERE v."ownerId" = ${ownerId}
        AND p."date" >= ${startStr}::date
        AND p."date" <= ${todayStr}::date
      GROUP BY p."id", p."date", p."paidAmount"
    )
    SELECT
      to_char("date", 'YYYY-MM-DD') AS day,
      COALESCE(SUM(effective_amount), 0)::bigint AS collected
    FROM payment_effective
    GROUP BY "date"
    ORDER BY "date" ASC
  `);

  const byDay = new Map(rows.map((r) => [r.day, Number(r.collected)]));
  const series: Array<{ date: string; collected: number }> = [];
  for (let i = 0; i < days; i++) {
    const dStr = addCalendarDays(startStr, i);
    series.push({
      date: dStr,
      collected: byDay.get(dStr) ?? 0,
    });
  }
  return series;
}

export async function getOwnerDashboardSummary(
  ownerId: string,
  now: Date = new Date()
) {
  const [dailyData, collectionTrend30d] = await Promise.all([
    getDailyEntryData(ownerId, undefined, now),
    getOwnerCollectionTrend(ownerId, 30, now),
  ]);

  const scheduledVehicles = dailyData.vehicles.filter(
    (v) => v.expectedAmount > 0
  );
  const paidInFullVehiclesCount = scheduledVehicles.filter(
    (v) => v.obligationStatus === "PAID"
  ).length;
  const todayOutstanding = scheduledVehicles.reduce(
    (sum, v) => sum + v.remainingAmount,
    0
  );

  const pendingTodayVehicles = dailyData.vehicles.filter(
    (v) =>
      v.expectedAmount > 0 &&
      (v.obligationStatus === "PENDING" || v.obligationStatus === "PARTIAL")
  );

  return {
    todayInDar: dailyData.todayInDar,
    totalVehiclesCount: dailyData.vehicles.length,
    scheduledVehiclesCount: scheduledVehicles.length,
    paidInFullVehiclesCount,
    todayExpected: dailyData.summary.expectedForDate,
    todayCollected: dailyData.summary.collectedForDate,
    todayOutstanding,
    todayPendingVehiclesCount: dailyData.summary.pendingVehiclesForDate,
    totalFleetArrears: dailyData.summary.totalFleetArrears,
    unloggedPastDates: dailyData.unloggedPastDates,
    pendingTodayVehicles,
    collectionTrend30d,
  };
}

export async function recordDailyPayment(params: {
  ownerId: string;
  vehicleId: string;
  dateStr: string;
  paidAmount: number;
  method: "CASH" | "MOBILE_MONEY";
  handedOverById?: string;
  note?: string;
  idempotencyKey: string;
  now?: Date;
}): Promise<
  LedgerResult<{
    paymentId: string;
    duplicate: boolean;
    obligationStatus: string;
    totalVehicleArrears: number;
    queuedNotifications: number;
  }>
> {
  const now = params.now ?? new Date();
  const todayStr = getTodayInDar(now);

  if (params.dateStr > todayStr) {
    return { ok: false, code: "FUTURE_DATE_NOT_ALLOWED", status: 400 };
  }

  // Idempotency fast-path for flaky 3G retries
  const existingPayment = await db.payment.findUnique({
    where: { idempotencyKey: params.idempotencyKey },
    select: {
      id: true,
      vehicleId: true,
      obligation: { select: { status: true } },
      vehicle: {
        select: { ownerId: true, openingArrearsBalance: true },
      },
    },
  });

  if (existingPayment) {
    if (
      existingPayment.vehicle.ownerId !== params.ownerId ||
      existingPayment.vehicleId !== params.vehicleId
    ) {
      return { ok: false, code: "DUPLICATE_IDEMPOTENCY_KEY", status: 409 };
    }

    const balancesMap = await getFleetVehicleBalancesSql({
      ownerId: params.ownerId,
      vehicleId: existingPayment.vehicleId,
      todayStr,
    });
    const balances = balancesMap.get(existingPayment.vehicleId) ?? {
      todayPending: 0,
      totalVehicleArrears: Math.max(
        0,
        existingPayment.vehicle.openingArrearsBalance
      ),
      overdueDaysCount: 0,
    };

    return {
      ok: true,
      data: {
        paymentId: existingPayment.id,
        duplicate: true,
        obligationStatus: existingPayment.obligation.status,
        totalVehicleArrears: balances.totalVehicleArrears,
        queuedNotifications: 0,
      },
    };
  }

  await reconcileOwnerObligationsLight(params.ownerId, now);

  const vehicle = await db.vehicle.findFirst({
    where: { id: params.vehicleId, ownerId: params.ownerId },
    include: {
      owner: {
        select: { id: true, name: true, language: true, smsEnabled: true },
      },
      agreements: true,
      assignments: {
        where: { endDate: null },
        include: { person: true },
      },
    },
  });

  if (!vehicle) {
    return { ok: false, code: "VEHICLE_NOT_FOUND", status: 404 };
  }

  let resolvedHandedOverById: string | null = null;
  if (params.handedOverById) {
    const validPerson = await db.person.findFirst({
      where: { id: params.handedOverById, ownerId: params.ownerId },
      select: { id: true },
    });
    if (!validPerson) {
      return { ok: false, code: "INVALID_CREW_PERSON", status: 400 };
    }
    resolvedHandedOverById = validPerson.id;
  } else {
    const activeDriver = vehicle.assignments.find((a) => a.role === "DRIVER");
    resolvedHandedOverById = activeDriver?.personId ?? null;
  }

  const targetDate = parseDateOnly(params.dateStr);

  const txResult = await db.$transaction(async (tx) => {
    let obligation = await tx.dailyObligation.findUnique({
      where: {
        vehicleId_date: {
          vehicleId: vehicle.id,
          date: targetDate,
        },
      },
    });

    if (!obligation) {
      const resolved = resolveScheduledObligation({
        vehicleStatus: params.dateStr === todayStr ? vehicle.status : "ACTIVE",
        agreements: vehicle.agreements,
        dateStr: params.dateStr,
      });

      obligation = await tx.dailyObligation.create({
        data: {
          vehicleId: vehicle.id,
          date: targetDate,
          expectedAmount: resolved.shouldExist ? resolved.expectedAmount : 0,
          status: resolved.initialStatus,
        },
      });
    }

    const payment = await tx.payment.create({
      data: {
        obligationId: obligation.id,
        vehicleId: vehicle.id,
        date: targetDate,
        paidAmount: params.paidAmount,
        method: params.method,
        handedOverById: resolvedHandedOverById,
        note: params.note ?? null,
        idempotencyKey: params.idempotencyKey,
        createdById: params.ownerId,
      },
    });

    const refreshedOb = await tx.dailyObligation.findUniqueOrThrow({
      where: { id: obligation.id },
      include: {
        payments: { include: { adjustments: true } },
      },
    });

    const totalPaidForOb = calculateObligationTotalPaid(refreshedOb);
    const nextStatus = resolveObligationStatus({
      expectedAmount: refreshedOb.expectedAmount,
      currentStatus: refreshedOb.status,
      markedMissedAt: null,
      totalPaid: totalPaidForOb,
    });

    await tx.dailyObligation.update({
      where: { id: obligation.id },
      data: {
        status: nextStatus,
        markedMissedAt: null,
      },
    });

    const balancesMap = await getFleetVehicleBalancesSql({
      ownerId: params.ownerId,
      vehicleId: vehicle.id,
      todayStr,
      executor: tx,
    });
    const balances = balancesMap.get(vehicle.id) ?? {
      todayPending: 0,
      totalVehicleArrears: Math.max(0, vehicle.openingArrearsBalance),
      overdueDaysCount: 0,
    };

    const notificationIds: string[] = [];
    if (vehicle.owner.smsEnabled && vehicle.assignments.length > 0) {
      const smsMessage = formatCrewPaymentReceiptSms({
        locale: vehicle.owner.language,
        plateNumber: vehicle.plateNumber,
        date: params.dateStr,
        paidAmount: payment.paidAmount,
        expectedAmount: refreshedOb.expectedAmount,
        totalVehicleArrears: balances.totalVehicleArrears,
        ownerName: vehicle.owner.name,
      });

      const seenPersonIds = new Set<string>();
      for (const assignment of vehicle.assignments) {
        if (seenPersonIds.has(assignment.personId)) continue;
        seenPersonIds.add(assignment.personId);

        const notif = await tx.notification.create({
          data: {
            type: "CREW_RECEIPT",
            ownerId: vehicle.ownerId,
            personId: assignment.personId,
            paymentId: payment.id,
            recipientPhone: assignment.person.phone,
            message: smsMessage,
            idempotencyKey: `receipt:${payment.id}:${assignment.personId}`,
            status: "QUEUED",
          },
          select: { id: true },
        });
        notificationIds.push(notif.id);
      }
    }

    return {
      paymentId: payment.id,
      obligationStatus: nextStatus,
      totalVehicleArrears: balances.totalVehicleArrears,
      notificationIds,
    };
  }, { maxWait: 10000, timeout: 20000 });

  // Immediate best-effort SMS delivery (failures stay FAILED/QUEUED for cron retry)
  if (txResult.notificationIds.length > 0) {
    await dispatchQueuedNotificationsByIds(txResult.notificationIds);
  }

  return {
    ok: true,
    data: {
      paymentId: txResult.paymentId,
      duplicate: false,
      obligationStatus: txResult.obligationStatus,
      totalVehicleArrears: txResult.totalVehicleArrears,
      queuedNotifications: txResult.notificationIds.length,
    },
  };
}

export async function markObligationMissed(params: {
  ownerId: string;
  vehicleId: string;
  dateStr: string;
  note?: string;
  now?: Date;
}): Promise<
  LedgerResult<{
    obligationId: string;
    status: "MISSED";
    totalVehicleArrears: number;
  }>
> {
  const now = params.now ?? new Date();
  const todayStr = getTodayInDar(now);

  if (params.dateStr > todayStr) {
    return { ok: false, code: "FUTURE_DATE_NOT_ALLOWED", status: 400 };
  }

  await reconcileOwnerObligationsLight(params.ownerId, now);

  const vehicle = await db.vehicle.findFirst({
    where: { id: params.vehicleId, ownerId: params.ownerId },
    include: { agreements: true },
  });

  if (!vehicle) {
    return { ok: false, code: "VEHICLE_NOT_FOUND", status: 404 };
  }

  const targetDate = parseDateOnly(params.dateStr);
  let obligation = await db.dailyObligation.findUnique({
    where: {
      vehicleId_date: {
        vehicleId: vehicle.id,
        date: targetDate,
      },
    },
    include: {
      payments: { include: { adjustments: true } },
    },
  });

  if (!obligation) {
    const resolved = resolveScheduledObligation({
      vehicleStatus: params.dateStr === todayStr ? vehicle.status : "ACTIVE",
      agreements: vehicle.agreements,
      dateStr: params.dateStr,
    });
    if (!resolved.shouldExist || resolved.expectedAmount === 0) {
      return {
        ok: false,
        code: "CANNOT_MARK_ZERO_OBLIGATION_MISSED",
        status: 400,
      };
    }
    obligation = await db.dailyObligation.create({
      data: {
        vehicleId: vehicle.id,
        date: targetDate,
        expectedAmount: resolved.expectedAmount,
        status: "PENDING",
      },
      include: {
        payments: { include: { adjustments: true } },
      },
    });
  }

  if (obligation.expectedAmount === 0) {
    return {
      ok: false,
      code: "CANNOT_MARK_ZERO_OBLIGATION_MISSED",
      status: 400,
    };
  }

  const totalPaid = calculateObligationTotalPaid(obligation);
  if (totalPaid > 0) {
    return {
      ok: false,
      code: "OBLIGATION_ALREADY_HAS_PAYMENTS",
      status: 400,
    };
  }

  const updatedOb = await db.dailyObligation.update({
    where: { id: obligation.id },
    data: {
      status: "MISSED",
      markedMissedAt: now,
      note: params.note ?? null,
    },
    select: { id: true },
  });

  const balancesMap = await getFleetVehicleBalancesSql({
    ownerId: params.ownerId,
    vehicleId: vehicle.id,
    todayStr,
  });
  const balances = balancesMap.get(vehicle.id) ?? {
    todayPending: 0,
    totalVehicleArrears: Math.max(0, vehicle.openingArrearsBalance),
    overdueDaysCount: 0,
  };

  return {
    ok: true,
    data: {
      obligationId: updatedOb.id,
      status: "MISSED",
      totalVehicleArrears: balances.totalVehicleArrears,
    },
  };
}

export async function createPaymentAdjustment(params: {
  ownerId: string;
  paymentId: string;
  deltaAmount: number;
  reason: string;
  notifyCrew: boolean;
  now?: Date;
}): Promise<
  LedgerResult<{
    adjustmentId: string;
    obligationStatus: string;
    totalVehicleArrears: number;
    queuedNotifications: number;
  }>
> {
  const now = params.now ?? new Date();
  const todayStr = getTodayInDar(now);

  const payment = await db.payment.findFirst({
    where: {
      id: params.paymentId,
      vehicle: { ownerId: params.ownerId },
    },
    include: {
      adjustments: true,
      obligation: true,
      vehicle: {
        include: {
          owner: {
            select: { id: true, name: true, language: true, smsEnabled: true },
          },
          assignments: {
            where: { endDate: null },
            include: { person: true },
          },
        },
      },
    },
  });

  if (!payment) {
    return { ok: false, code: "PAYMENT_NOT_FOUND", status: 404 };
  }

  const currentEffective = calculateEffectivePaymentAmount(payment);
  if (currentEffective + params.deltaAmount < 0) {
    return {
      ok: false,
      code: "ADJUSTMENT_EXCEEDS_PAYMENT_AMOUNT",
      status: 400,
    };
  }

  const txResult = await db.$transaction(async (tx) => {
    const adjustment = await tx.adjustment.create({
      data: {
        paymentId: payment.id,
        deltaAmount: params.deltaAmount,
        reason: params.reason.trim(),
        notifyCrew: params.notifyCrew,
        createdById: params.ownerId,
      },
    });

    const refreshedOb = await tx.dailyObligation.findUniqueOrThrow({
      where: { id: payment.obligationId },
      include: {
        payments: { include: { adjustments: true } },
      },
    });

    const totalPaidForOb = calculateObligationTotalPaid(refreshedOb);
    const nextStatus = resolveObligationStatus({
      expectedAmount: refreshedOb.expectedAmount,
      currentStatus: refreshedOb.status,
      markedMissedAt: refreshedOb.markedMissedAt,
      totalPaid: totalPaidForOb,
    });

    await tx.dailyObligation.update({
      where: { id: refreshedOb.id },
      data: { status: nextStatus },
    });

    const balancesMap = await getFleetVehicleBalancesSql({
      ownerId: params.ownerId,
      vehicleId: payment.vehicleId,
      todayStr,
      executor: tx,
    });
    const balances = balancesMap.get(payment.vehicleId) ?? {
      todayPending: 0,
      totalVehicleArrears: Math.max(0, payment.vehicle.openingArrearsBalance),
      overdueDaysCount: 0,
    };

    const notificationIds: string[] = [];
    if (
      params.notifyCrew &&
      payment.vehicle.owner.smsEnabled &&
      payment.vehicle.assignments.length > 0
    ) {
      const smsText = formatCrewAdjustmentSms({
        locale: payment.vehicle.owner.language,
        plateNumber: payment.vehicle.plateNumber,
        date: toDateOnlyString(payment.date),
        deltaAmount: params.deltaAmount,
        reason: params.reason.trim(),
        totalVehicleArrears: balances.totalVehicleArrears,
        ownerName: payment.vehicle.owner.name,
      });

      const seenPersonIds = new Set<string>();
      for (const assignment of payment.vehicle.assignments) {
        if (seenPersonIds.has(assignment.personId)) continue;
        seenPersonIds.add(assignment.personId);

        const notif = await tx.notification.create({
          data: {
            type: "ADJUSTMENT_NOTICE",
            ownerId: payment.vehicle.ownerId,
            personId: assignment.personId,
            paymentId: payment.id,
            recipientPhone: assignment.person.phone,
            message: smsText,
            idempotencyKey: `adj:${adjustment.id}:${assignment.personId}`,
            status: "QUEUED",
          },
          select: { id: true },
        });
        notificationIds.push(notif.id);
      }
    }

    return {
      adjustmentId: adjustment.id,
      obligationStatus: nextStatus,
      totalVehicleArrears: balances.totalVehicleArrears,
      notificationIds,
    };
  }, { maxWait: 10000, timeout: 20000 });

  if (txResult.notificationIds.length > 0) {
    await dispatchQueuedNotificationsByIds(txResult.notificationIds);
  }

  return {
    ok: true,
    data: {
      adjustmentId: txResult.adjustmentId,
      obligationStatus: txResult.obligationStatus,
      totalVehicleArrears: txResult.totalVehicleArrears,
      queuedNotifications: txResult.notificationIds.length,
    },
  };
}

export async function getOwnerArrearsOverview(
  ownerId: string,
  now: Date = new Date()
) {
  const { todayStr } = await reconcileOwnerObligationsLight(ownerId, now);
  const todayDateObj = parseDateOnly(todayStr);

  const [vehicles, balancesMap, arrearsObligations] = await Promise.all([
    db.vehicle.findMany({
      where: { ownerId },
      include: {
        assignments: {
          where: { endDate: null },
          include: { person: true },
        },
      },
    }),
    getFleetVehicleBalancesSql({ ownerId, todayStr }),
    db.dailyObligation.findMany({
      where: {
        vehicle: { ownerId },
        expectedAmount: { gt: 0 },
        OR: [
          {
            date: { lt: todayDateObj },
            status: { in: ["PENDING", "PARTIAL", "MISSED"] },
          },
          {
            date: todayDateObj,
            status: { in: ["PARTIAL", "MISSED"] },
          },
        ],
      },
      orderBy: { date: "desc" },
      select: {
        vehicleId: true,
        date: true,
        status: true,
      },
    }),
  ]);

  const obligationsByVehicle = new Map<
    string,
    Array<{ date: Date; status: string }>
  >();
  for (const ob of arrearsObligations) {
    const arr = obligationsByVehicle.get(ob.vehicleId) ?? [];
    arr.push({ date: ob.date, status: ob.status });
    obligationsByVehicle.set(ob.vehicleId, arr);
  }

  const ranked = vehicles
    .map((v) => {
      const balances = balancesMap.get(v.id) ?? {
        todayPending: 0,
        totalVehicleArrears: Math.max(0, v.openingArrearsBalance),
        overdueDaysCount: 0,
      };

      const unloggedDates: string[] = [];
      const shortfallDates: string[] = [];
      const vObs = obligationsByVehicle.get(v.id) ?? [];

      for (const ob of vObs) {
        const dStr = toDateOnlyString(ob.date);
        if (dStr < todayStr && ob.status === "PENDING") {
          if (unloggedDates.length < 8) unloggedDates.push(dStr);
        } else if (ob.status === "PARTIAL" || ob.status === "MISSED") {
          if (shortfallDates.length < 8) shortfallDates.push(dStr);
        }
      }

      const driver =
        v.assignments.find((a) => a.role === "DRIVER")?.person ?? null;
      const conductor =
        v.assignments.find((a) => a.role === "CONDUCTOR")?.person ?? null;

      return {
        id: v.id,
        type: v.type,
        plateNumber: v.plateNumber,
        nickname: v.nickname,
        status: v.status,
        openingArrearsBalance: v.openingArrearsBalance,
        totalVehicleArrears: balances.totalVehicleArrears,
        overdueDaysCount: balances.overdueDaysCount,
        unloggedDates: unloggedDates.slice(0, 8),
        shortfallDates: shortfallDates.slice(0, 8),
        activeDriver: driver
          ? { id: driver.id, name: driver.name, phone: driver.phone }
          : null,
        activeConductor: conductor
          ? { id: conductor.id, name: conductor.name, phone: conductor.phone }
          : null,
      };
    })
    .filter((item) => item.totalVehicleArrears > 0)
    .sort((a, b) => b.totalVehicleArrears - a.totalVehicleArrears);

  const totalFleetArrears = ranked.reduce(
    (sum, item) => sum + item.totalVehicleArrears,
    0
  );

  return {
    todayInDar: todayStr,
    totalFleetArrears,
    vehiclesInArrearsCount: ranked.length,
    vehicles: ranked,
  };
}
