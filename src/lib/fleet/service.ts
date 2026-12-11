import { db } from "@/lib/db";
import {
  addCalendarDays,
  getTodayInDar,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/dates";
import { resolveScheduledObligation } from "@/domain/ledger/calculate-obligation";
import { getFleetVehicleBalancesSql } from "@/lib/ledger/balance-sql";
import { reconcileOwnerObligationsLight } from "@/lib/ledger/service";

export type FleetErrorCode =
  | "VEHICLE_NOT_FOUND"
  | "DUPLICATE_PLATE_NUMBER"
  | "EFFECTIVE_DATE_BEFORE_CURRENT_AGREEMENT"
  | "SAME_DAY_AGREEMENT_HAS_PAYMENTS"
  | "CONDUCTOR_NOT_ALLOWED_FOR_VEHICLE_TYPE"
  | "ASSIGNMENT_NOT_FOUND";

export type FleetResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: FleetErrorCode; status: number };

export function supportsConductorRole(
  vehicleType: "BODA" | "BAJAJI" | "DALADALA" | "OTHER"
): boolean {
  return vehicleType === "DALADALA" || vehicleType === "OTHER";
}

export async function listOwnerVehicles(ownerId: string, now: Date = new Date()) {
  const { todayStr } = await reconcileOwnerObligationsLight(ownerId, now);

  const [vehicles, balancesMap] = await Promise.all([
    db.vehicle.findMany({
      where: { ownerId },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: {
        agreements: {
          where: { effectiveTo: null },
          orderBy: { effectiveFrom: "desc" },
          take: 1,
        },
        assignments: {
          where: { endDate: null },
          include: { person: true },
          orderBy: { role: "asc" },
        },
      },
    }),
    getFleetVehicleBalancesSql({ ownerId, todayStr }),
  ]);

  return vehicles.map((v) => {
    const activeAgreement = v.agreements[0] ?? null;
    const balances = balancesMap.get(v.id) ?? {
      todayPending: 0,
      totalVehicleArrears: Math.max(0, v.openingArrearsBalance),
      overdueDaysCount: 0,
    };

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
      totalArrears: balances.totalVehicleArrears,
      todayPending: balances.todayPending,
      overdueDaysCount: balances.overdueDaysCount,
      activeAgreement: activeAgreement
        ? {
            id: activeAgreement.id,
            agreedAmount: activeAgreement.agreedAmount,
            frequency: activeAgreement.frequency,
            restDays: activeAgreement.restDays,
            dueDayOfWeek: activeAgreement.dueDayOfWeek,
            dueDayOfMonth: activeAgreement.dueDayOfMonth,
            effectiveFrom: toDateOnlyString(activeAgreement.effectiveFrom),
          }
        : null,
      activeDriver: driver
        ? { id: driver.id, name: driver.name, phone: driver.phone }
        : null,
      activeConductor: conductor
        ? { id: conductor.id, name: conductor.name, phone: conductor.phone }
        : null,
      createdAt: v.createdAt.toISOString(),
    };
  });
}

export async function getOwnerVehicleDetail(
  ownerId: string,
  vehicleId: string,
  now: Date = new Date()
): Promise<FleetResult<Awaited<ReturnType<typeof buildVehicleDetailPayload>>>> {
  const { todayStr } = await reconcileOwnerObligationsLight(ownerId, now);
  const [vehicle, balancesMap] = await Promise.all([
    fetchVehicleForDetail(ownerId, vehicleId),
    getFleetVehicleBalancesSql({ ownerId, vehicleId, todayStr }),
  ]);
  if (!vehicle) {
    return { ok: false, code: "VEHICLE_NOT_FOUND", status: 404 };
  }
  const balances = balancesMap.get(vehicle.id) ?? {
    todayPending: 0,
    totalVehicleArrears: Math.max(0, vehicle.openingArrearsBalance),
    overdueDaysCount: 0,
  };
  return {
    ok: true,
    data: buildVehicleDetailPayload(vehicle, todayStr, balances),
  };
}

async function fetchVehicleForDetail(ownerId: string, vehicleId: string) {
  return db.vehicle.findFirst({
    where: { id: vehicleId, ownerId },
    include: {
      agreements: {
        orderBy: { effectiveFrom: "desc" },
      },
      assignments: {
        include: { person: true },
        orderBy: [{ endDate: "asc" }, { startDate: "desc" }, { createdAt: "desc" }],
      },
      obligations: {
        orderBy: { date: "desc" },
        take: 90,
        include: {
          payments: {
            orderBy: { createdAt: "asc" },
            include: {
              handedOverBy: true,
              adjustments: {
                orderBy: { createdAt: "asc" },
              },
            },
          },
        },
      },
      expenses: {
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 90,
      },
    },
  });
}

function buildVehicleDetailPayload(
  v: NonNullable<Awaited<ReturnType<typeof fetchVehicleForDetail>>>,
  todayStr: string,
  balances: {
    todayPending: number;
    totalVehicleArrears: number;
    overdueDaysCount: number;
  }
) {

  const activeAgreement = v.agreements.find((a) => a.effectiveTo === null) ?? null;
  const activeAssignments = v.assignments.filter((a) => a.endDate === null);
  const archivedAssignments = v.assignments.filter((a) => a.endDate !== null);

  const totalExpenses = v.expenses.reduce((sum, e) => sum + e.amount, 0);

  return {
    id: v.id,
    type: v.type,
    plateNumber: v.plateNumber,
    nickname: v.nickname,
    status: v.status,
    supportsConductor: supportsConductorRole(v.type),
    openingArrearsBalance: v.openingArrearsBalance,
    totalArrears: balances.totalVehicleArrears,
    todayPending: balances.todayPending,
    overdueDaysCount: balances.overdueDaysCount,
    totalExpenses,
    activeAgreement: activeAgreement
      ? {
          id: activeAgreement.id,
          agreedAmount: activeAgreement.agreedAmount,
          frequency: activeAgreement.frequency,
          restDays: activeAgreement.restDays,
          dueDayOfWeek: activeAgreement.dueDayOfWeek,
          dueDayOfMonth: activeAgreement.dueDayOfMonth,
          effectiveFrom: toDateOnlyString(activeAgreement.effectiveFrom),
          effectiveTo: null,
          notes: activeAgreement.notes,
        }
      : null,
    agreementsHistory: v.agreements.map((a) => ({
      id: a.id,
      agreedAmount: a.agreedAmount,
      frequency: a.frequency,
      restDays: a.restDays,
      dueDayOfWeek: a.dueDayOfWeek,
      dueDayOfMonth: a.dueDayOfMonth,
      effectiveFrom: toDateOnlyString(a.effectiveFrom),
      effectiveTo: a.effectiveTo ? toDateOnlyString(a.effectiveTo) : null,
      notes: a.notes,
    })),
    activeCrew: activeAssignments.map((a) => ({
      assignmentId: a.id,
      role: a.role,
      startDate: toDateOnlyString(a.startDate),
      person: {
        id: a.person.id,
        name: a.person.name,
        phone: a.person.phone,
        nationalId: a.person.nationalId,
      },
    })),
    archivedCrew: archivedAssignments.map((a) => ({
      assignmentId: a.id,
      role: a.role,
      startDate: toDateOnlyString(a.startDate),
      endDate: a.endDate ? toDateOnlyString(a.endDate) : null,
      endedAt: a.endedAt ? a.endedAt.toISOString() : null,
      person: {
        id: a.person.id,
        name: a.person.name,
        phone: a.person.phone,
        nationalId: a.person.nationalId,
      },
    })),
    obligations: v.obligations.map((ob) => ({
      id: ob.id,
      date: toDateOnlyString(ob.date),
      expectedAmount: ob.expectedAmount,
      status: ob.status,
      note: ob.note,
      markedMissedAt: ob.markedMissedAt ? ob.markedMissedAt.toISOString() : null,
      payments: ob.payments.map((p) => ({
        id: p.id,
        paidAmount: p.paidAmount,
        method: p.method,
        note: p.note,
        handedOverByName: p.handedOverBy?.name ?? null,
        createdAt: p.createdAt.toISOString(),
        adjustments: p.adjustments.map((adj) => ({
          id: adj.id,
          deltaAmount: adj.deltaAmount,
          reason: adj.reason,
          createdAt: adj.createdAt.toISOString(),
        })),
      })),
    })),
    expenses: v.expenses.map((e) => ({
      id: e.id,
      category: e.category,
      amount: e.amount,
      date: toDateOnlyString(e.date),
      note: e.note,
    })),
  };
}

export async function createVehicleWithAgreement(params: {
  ownerId: string;
  type: "BODA" | "BAJAJI" | "DALADALA" | "OTHER";
  plateNumber: string;
  nickname?: string;
  status: "ACTIVE" | "MAINTENANCE" | "INACTIVE";
  openingArrearsBalance: number;
  agreement: {
    agreedAmount: number;
    frequency: "DAILY" | "WEEKLY" | "MONTHLY";
    restDays: number[];
    dueDayOfWeek?: number | null;
    dueDayOfMonth?: number | null;
    effectiveFrom?: string;
    notes?: string;
  };
  now?: Date;
}): Promise<FleetResult<{ id: string; plateNumber: string }>> {
  const now = params.now ?? new Date();
  const todayStr = getTodayInDar(now);
  const effectiveFromStr = params.agreement.effectiveFrom ?? todayStr;

  const duplicate = await db.vehicle.findUnique({
    where: {
      ownerId_plateNumber: {
        ownerId: params.ownerId,
        plateNumber: params.plateNumber,
      },
    },
    select: { id: true },
  });

  if (duplicate) {
    return { ok: false, code: "DUPLICATE_PLATE_NUMBER", status: 409 };
  }

  const created = await db.$transaction(async (tx) => {
    const vehicle = await tx.vehicle.create({
      data: {
        ownerId: params.ownerId,
        type: params.type,
        plateNumber: params.plateNumber,
        nickname: params.nickname ?? null,
        status: params.status,
        openingArrearsBalance: params.openingArrearsBalance,
      },
      select: { id: true, plateNumber: true },
    });

    await tx.agreement.create({
      data: {
        vehicleId: vehicle.id,
        agreedAmount: params.agreement.agreedAmount,
        frequency: params.agreement.frequency,
        restDays:
          params.agreement.frequency === "DAILY"
            ? params.agreement.restDays
            : [],
        dueDayOfWeek:
          params.agreement.frequency === "WEEKLY"
            ? params.agreement.dueDayOfWeek ?? 7
            : null,
        dueDayOfMonth:
          params.agreement.frequency === "MONTHLY"
            ? params.agreement.dueDayOfMonth ?? 30
            : null,
        effectiveFrom: parseDateOnly(effectiveFromStr),
        effectiveTo: null,
        notes: params.agreement.notes ?? null,
      },
    });

    return vehicle;
  }, { maxWait: 10000, timeout: 20000 });

  return { ok: true, data: created };
}

export async function updateOwnerVehicle(params: {
  ownerId: string;
  vehicleId: string;
  type?: "BODA" | "BAJAJI" | "DALADALA" | "OTHER";
  plateNumber?: string;
  nickname?: string | null;
  status?: "ACTIVE" | "MAINTENANCE" | "INACTIVE";
  openingArrearsBalance?: number;
  now?: Date;
}): Promise<FleetResult<{ id: string; status: string }>> {
  const now = params.now ?? new Date();
  const todayStr = getTodayInDar(now);
  const todayDate = parseDateOnly(todayStr);

  const existing = await db.vehicle.findFirst({
    where: { id: params.vehicleId, ownerId: params.ownerId },
    include: {
      agreements: true,
    },
  });

  if (!existing) {
    return { ok: false, code: "VEHICLE_NOT_FOUND", status: 404 };
  }

  if (params.plateNumber && params.plateNumber !== existing.plateNumber) {
    const conflict = await db.vehicle.findUnique({
      where: {
        ownerId_plateNumber: {
          ownerId: params.ownerId,
          plateNumber: params.plateNumber,
        },
      },
      select: { id: true },
    });

    if (conflict) {
      return { ok: false, code: "DUPLICATE_PLATE_NUMBER", status: 409 };
    }
  }

  const nextStatus = params.status ?? existing.status;
  const statusChanged = nextStatus !== existing.status;

  const updated = await db.$transaction(async (tx) => {
    const vehicle = await tx.vehicle.update({
      where: { id: existing.id },
      data: {
        ...(params.type !== undefined ? { type: params.type } : {}),
        ...(params.plateNumber !== undefined
          ? { plateNumber: params.plateNumber }
          : {}),
        ...(params.nickname !== undefined ? { nickname: params.nickname } : {}),
        ...(params.status !== undefined ? { status: params.status } : {}),
        ...(params.openingArrearsBalance !== undefined
          ? { openingArrearsBalance: params.openingArrearsBalance }
          : {}),
      },
      select: { id: true, status: true },
    });

    // Sync ONLY today's unlogged (zero-payment, unmarked) obligation on status toggle
    if (statusChanged) {
      const todayObligation = await tx.dailyObligation.findUnique({
        where: {
          vehicleId_date: {
            vehicleId: existing.id,
            date: todayDate,
          },
        },
        include: {
          _count: { select: { payments: true } },
        },
      });

      if (
        todayObligation &&
        todayObligation._count.payments === 0 &&
        todayObligation.markedMissedAt === null
      ) {
        if (nextStatus !== "ACTIVE") {
          await tx.dailyObligation.update({
            where: { id: todayObligation.id },
            data: {
              expectedAmount: 0,
              status: "INACTIVE_GARAGE",
            },
          });
        } else {
          const resolved = resolveScheduledObligation({
            vehicleStatus: "ACTIVE",
            agreements: existing.agreements,
            dateStr: todayStr,
          });

          if (resolved.shouldExist) {
            await tx.dailyObligation.update({
              where: { id: todayObligation.id },
              data: {
                expectedAmount: resolved.expectedAmount,
                status: resolved.initialStatus,
              },
            });
          } else {
            await tx.dailyObligation.delete({
              where: { id: todayObligation.id },
            });
          }
        }
      }
    }

    return vehicle;
  }, { maxWait: 10000, timeout: 20000 });

  return { ok: true, data: updated };
}

export async function renegotiateVehicleAgreement(params: {
  ownerId: string;
  vehicleId: string;
  agreedAmount: number;
  frequency: "DAILY" | "WEEKLY" | "MONTHLY";
  restDays: number[];
  dueDayOfWeek?: number | null;
  dueDayOfMonth?: number | null;
  effectiveFrom?: string;
  notes?: string;
  now?: Date;
}): Promise<FleetResult<{ agreementId: string }>> {
  const now = params.now ?? new Date();
  const todayStr = getTodayInDar(now);
  const newFromStr = params.effectiveFrom ?? todayStr;

  const vehicle = await db.vehicle.findFirst({
    where: { id: params.vehicleId, ownerId: params.ownerId },
    include: {
      agreements: {
        where: { effectiveTo: null },
        orderBy: { effectiveFrom: "desc" },
        take: 1,
      },
    },
  });

  if (!vehicle) {
    return { ok: false, code: "VEHICLE_NOT_FOUND", status: 404 };
  }

  const currentActive = vehicle.agreements[0] ?? null;

  if (currentActive) {
    const currentFromStr = toDateOnlyString(currentActive.effectiveFrom);
    if (newFromStr < currentFromStr) {
      return {
        ok: false,
        code: "EFFECTIVE_DATE_BEFORE_CURRENT_AGREEMENT",
        status: 400,
      };
    }

    if (newFromStr === currentFromStr) {
      const existingPaymentsCount = await db.payment.count({
        where: {
          vehicleId: vehicle.id,
          date: { gte: parseDateOnly(newFromStr) },
        },
      });
      if (existingPaymentsCount > 0) {
        return {
          ok: false,
          code: "SAME_DAY_AGREEMENT_HAS_PAYMENTS",
          status: 400,
        };
      }
    }
  }

  const normalizedRestDays =
    params.frequency === "DAILY" ? params.restDays : [];
  const normalizedDueDayOfWeek =
    params.frequency === "WEEKLY" ? params.dueDayOfWeek ?? 7 : null;
  const normalizedDueDayOfMonth =
    params.frequency === "MONTHLY" ? params.dueDayOfMonth ?? 30 : null;

  const newAgreement = await db.$transaction(async (tx) => {
    let resultAgreement: { id: string };

    if (
      currentActive &&
      toDateOnlyString(currentActive.effectiveFrom) === newFromStr
    ) {
      // Same-day correction before any payments were recorded on that start date
      resultAgreement = await tx.agreement.update({
        where: { id: currentActive.id },
        data: {
          agreedAmount: params.agreedAmount,
          frequency: params.frequency,
          restDays: normalizedRestDays,
          dueDayOfWeek: normalizedDueDayOfWeek,
          dueDayOfMonth: normalizedDueDayOfMonth,
          notes: params.notes ?? null,
        },
        select: { id: true },
      });
    } else {
      if (currentActive) {
        const previousDayStr = addCalendarDays(newFromStr, -1);
        await tx.agreement.update({
          where: { id: currentActive.id },
          data: {
            effectiveTo: parseDateOnly(previousDayStr),
          },
        });
      }

      resultAgreement = await tx.agreement.create({
        data: {
          vehicleId: vehicle.id,
          agreedAmount: params.agreedAmount,
          frequency: params.frequency,
          restDays: normalizedRestDays,
          dueDayOfWeek: normalizedDueDayOfWeek,
          dueDayOfMonth: normalizedDueDayOfMonth,
          effectiveFrom: parseDateOnly(newFromStr),
          effectiveTo: null,
          notes: params.notes ?? null,
        },
        select: { id: true },
      });
    }

    // If the new agreement is effective today, sync today's unlogged zero-payment obligation
    if (newFromStr <= todayStr) {
      const todayDate = parseDateOnly(todayStr);
      const todayOb = await tx.dailyObligation.findUnique({
        where: {
          vehicleId_date: {
            vehicleId: vehicle.id,
            date: todayDate,
          },
        },
        include: {
          _count: { select: { payments: true } },
        },
      });

      if (
        todayOb &&
        todayOb._count.payments === 0 &&
        todayOb.markedMissedAt === null
      ) {
        const updatedAgreements = await tx.agreement.findMany({
          where: { vehicleId: vehicle.id },
        });
        const resolved = resolveScheduledObligation({
          vehicleStatus: vehicle.status,
          agreements: updatedAgreements,
          dateStr: todayStr,
        });

        if (resolved.shouldExist) {
          await tx.dailyObligation.update({
            where: { id: todayOb.id },
            data: {
              expectedAmount: resolved.expectedAmount,
              status: resolved.initialStatus,
            },
          });
        } else {
          await tx.dailyObligation.delete({ where: { id: todayOb.id } });
        }
      }
    }

    return resultAgreement;
  }, { maxWait: 10000, timeout: 20000 });

  return { ok: true, data: { agreementId: newAgreement.id } };
}

export async function assignVehicleCrew(params: {
  ownerId: string;
  vehicleId: string;
  role: "DRIVER" | "CONDUCTOR";
  name: string;
  phone: string;
  nationalId?: string;
  startDate?: string;
  now?: Date;
}): Promise<FleetResult<{ assignmentId: string }>> {
  const now = params.now ?? new Date();
  const todayStr = getTodayInDar(now);
  const startDateStr = params.startDate ?? todayStr;

  const vehicle = await db.vehicle.findFirst({
    where: { id: params.vehicleId, ownerId: params.ownerId },
    select: { id: true, type: true },
  });

  if (!vehicle) {
    return { ok: false, code: "VEHICLE_NOT_FOUND", status: 404 };
  }

  if (params.role === "CONDUCTOR" && !supportsConductorRole(vehicle.type)) {
    return {
      ok: false,
      code: "CONDUCTOR_NOT_ALLOWED_FOR_VEHICLE_TYPE",
      status: 400,
    };
  }

  const createdAssignment = await db.$transaction(async (tx) => {
    const person = await tx.person.upsert({
      where: {
        ownerId_phone: {
          ownerId: params.ownerId,
          phone: params.phone,
        },
      },
      create: {
        ownerId: params.ownerId,
        name: params.name.trim(),
        phone: params.phone,
        nationalId: params.nationalId ?? null,
      },
      update: {
        name: params.name.trim(),
        ...(params.nationalId !== undefined
          ? { nationalId: params.nationalId }
          : {}),
      },
    });

    // Archive any currently active assignment for this role (or same person on this vehicle)
    await tx.assignment.updateMany({
      where: {
        vehicleId: vehicle.id,
        endDate: null,
        OR: [{ role: params.role }, { personId: person.id }],
      },
      data: {
        endDate: parseDateOnly(startDateStr),
        endedAt: now,
      },
    });

    return tx.assignment.create({
      data: {
        vehicleId: vehicle.id,
        personId: person.id,
        role: params.role,
        startDate: parseDateOnly(startDateStr),
        endDate: null,
        endedAt: null,
      },
      select: { id: true },
    });
  }, { maxWait: 10000, timeout: 20000 });

  return { ok: true, data: { assignmentId: createdAssignment.id } };
}

export async function archiveCrewAssignment(params: {
  ownerId: string;
  vehicleId: string;
  assignmentId: string;
  now?: Date;
}): Promise<FleetResult<{ archived: true }>> {
  const now = params.now ?? new Date();
  const todayStr = getTodayInDar(now);

  const assignment = await db.assignment.findFirst({
    where: {
      id: params.assignmentId,
      vehicleId: params.vehicleId,
      endDate: null,
      vehicle: { ownerId: params.ownerId },
    },
    select: { id: true },
  });

  if (!assignment) {
    return { ok: false, code: "ASSIGNMENT_NOT_FOUND", status: 404 };
  }

  await db.assignment.update({
    where: { id: assignment.id },
    data: {
      endDate: parseDateOnly(todayStr),
      endedAt: now,
    },
  });

  return { ok: true, data: { archived: true } };
}

export async function addVehicleExpense(params: {
  ownerId: string;
  vehicleId: string;
  category: "FUEL" | "REPAIR" | "FINE" | "INSURANCE_LICENSE" | "OTHER";
  amount: number;
  date?: string;
  note?: string;
  now?: Date;
}): Promise<FleetResult<{ expenseId: string }>> {
  const now = params.now ?? new Date();
  const dateStr = params.date ?? getTodayInDar(now);

  const vehicle = await db.vehicle.findFirst({
    where: { id: params.vehicleId, ownerId: params.ownerId },
    select: { id: true },
  });

  if (!vehicle) {
    return { ok: false, code: "VEHICLE_NOT_FOUND", status: 404 };
  }

  const expense = await db.expense.create({
    data: {
      vehicleId: vehicle.id,
      category: params.category,
      amount: params.amount,
      date: parseDateOnly(dateStr),
      note: params.note ?? null,
    },
    select: { id: true },
  });

  return { ok: true, data: { expenseId: expense.id } };
}
