import {
  addCalendarDays,
  getDaysInMonth,
  getIsoWeekday,
  toDateOnlyString,
} from "@/lib/dates";

export type DomainVehicleStatus = "ACTIVE" | "MAINTENANCE" | "INACTIVE";
export type DomainAgreementFrequency = "DAILY" | "WEEKLY" | "MONTHLY";
export type DomainObligationStatus =
  | "PENDING"
  | "PAID"
  | "PARTIAL"
  | "MISSED"
  | "REST_DAY"
  | "INACTIVE_GARAGE";

export interface DomainAgreement {
  id: string;
  agreedAmount: number;
  frequency: DomainAgreementFrequency;
  restDays: number[];
  dueDayOfWeek: number | null;
  dueDayOfMonth: number | null;
  effectiveFrom: Date | string;
  effectiveTo: Date | string | null;
}

export interface ObligationResolution {
  shouldExist: boolean;
  expectedAmount: number;
  initialStatus: "PENDING" | "REST_DAY" | "INACTIVE_GARAGE";
  matchedAgreementId: string | null;
}

export interface PlannedObligation {
  dateStr: string;
  expectedAmount: number;
  status: "PENDING" | "REST_DAY" | "INACTIVE_GARAGE";
}

function normalizeBoundary(d: Date | string): string {
  return typeof d === "string" ? d : toDateOnlyString(d);
}

export function findEffectiveAgreementForDate(
  agreements: DomainAgreement[],
  dateStr: string
): DomainAgreement | null {
  for (const ag of agreements) {
    const fromStr = normalizeBoundary(ag.effectiveFrom);
    const toStr = ag.effectiveTo ? normalizeBoundary(ag.effectiveTo) : null;

    if (fromStr <= dateStr && (toStr === null || toStr >= dateStr)) {
      return ag;
    }
  }
  return null;
}

/**
 * Pure obligation resolution for a given vehicle status, effective-dated agreements, and "YYYY-MM-DD" date.
 */
export function resolveScheduledObligation(params: {
  vehicleStatus: DomainVehicleStatus;
  agreements: DomainAgreement[];
  dateStr: string;
}): ObligationResolution {
  const agreement = findEffectiveAgreementForDate(
    params.agreements,
    params.dateStr
  );

  if (!agreement) {
    return {
      shouldExist: false,
      expectedAmount: 0,
      initialStatus: "REST_DAY",
      matchedAgreementId: null,
    };
  }

  if (params.vehicleStatus !== "ACTIVE") {
    return {
      shouldExist: true,
      expectedAmount: 0,
      initialStatus: "INACTIVE_GARAGE",
      matchedAgreementId: agreement.id,
    };
  }

  if (agreement.frequency === "DAILY") {
    const weekday = getIsoWeekday(params.dateStr);
    if (agreement.restDays.includes(weekday)) {
      return {
        shouldExist: true,
        expectedAmount: 0,
        initialStatus: "REST_DAY",
        matchedAgreementId: agreement.id,
      };
    }

    return {
      shouldExist: true,
      expectedAmount: agreement.agreedAmount,
      initialStatus: "PENDING",
      matchedAgreementId: agreement.id,
    };
  }

  if (agreement.frequency === "WEEKLY") {
    const weekday = getIsoWeekday(params.dateStr);
    const dueWeekday = agreement.dueDayOfWeek ?? 7;
    if (weekday !== dueWeekday) {
      return {
        shouldExist: false,
        expectedAmount: 0,
        initialStatus: "REST_DAY",
        matchedAgreementId: agreement.id,
      };
    }

    return {
      shouldExist: true,
      expectedAmount: agreement.agreedAmount,
      initialStatus: "PENDING",
      matchedAgreementId: agreement.id,
    };
  }

  // MONTHLY
  const [, , dayStr] = params.dateStr.split("-");
  const dayOfMonth = Number(dayStr);
  const maxDay = getDaysInMonth(params.dateStr);
  const configuredDueDay = agreement.dueDayOfMonth ?? 30;
  const effectiveDueDay = Math.min(configuredDueDay, maxDay);

  if (dayOfMonth !== effectiveDueDay) {
    return {
      shouldExist: false,
      expectedAmount: 0,
      initialStatus: "REST_DAY",
      matchedAgreementId: agreement.id,
    };
  }

  return {
    shouldExist: true,
    expectedAmount: agreement.agreedAmount,
    initialStatus: "PENDING",
    matchedAgreementId: agreement.id,
  };
}

/**
 * Computes all missing scheduled DailyObligation rows from the vehicle's earliest agreement
 * start date up to min(upToDateStr, todayStr). Never auto-marks past days PAID or MISSED.
 */
export function planMissingObligationsForVehicle(params: {
  vehicleStatus: DomainVehicleStatus;
  agreements: DomainAgreement[];
  existingDateStrings: Iterable<string>;
  todayStr: string;
  upToDateStr?: string;
  maxBackfillDays?: number;
}): PlannedObligation[] {
  if (params.agreements.length === 0) return [];

  const endStr =
    params.upToDateStr && params.upToDateStr < params.todayStr
      ? params.upToDateStr
      : params.todayStr;

  const earliestAgreementStr = params.agreements
    .map((a) => normalizeBoundary(a.effectiveFrom))
    .sort()[0]!;

  if (earliestAgreementStr > endStr) {
    return [];
  }

  const maxBackfill = params.maxBackfillDays ?? 366;
  const floorDateStr = addCalendarDays(endStr, -maxBackfill);
  const startStr =
    earliestAgreementStr > floorDateStr ? earliestAgreementStr : floorDateStr;

  const existingSet = new Set(params.existingDateStrings);
  const planned: PlannedObligation[] = [];

  let cursor = startStr;
  while (cursor <= endStr) {
    if (!existingSet.has(cursor)) {
      // Only apply non-ACTIVE garage status to today; past unlogged dates evaluate as ACTIVE
      const effectiveVehicleStatus: DomainVehicleStatus =
        cursor === params.todayStr ? params.vehicleStatus : "ACTIVE";

      const resolved = resolveScheduledObligation({
        vehicleStatus: effectiveVehicleStatus,
        agreements: params.agreements,
        dateStr: cursor,
      });

      if (resolved.shouldExist) {
        planned.push({
          dateStr: cursor,
          expectedAmount: resolved.expectedAmount,
          status: resolved.initialStatus,
        });
      }
    }
    cursor = addCalendarDays(cursor, 1);
  }

  return planned;
}
