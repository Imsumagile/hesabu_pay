import { toDateOnlyString } from "@/lib/dates";
import type { DomainObligationStatus } from "./calculate-obligation";

export interface DomainAdjustment {
  deltaAmount: number;
}

export interface DomainPayment {
  paidAmount: number;
  date: Date | string;
  adjustments?: DomainAdjustment[];
}

export interface DomainObligationRecord {
  date: Date | string;
  expectedAmount: number;
  status: DomainObligationStatus;
  markedMissedAt: Date | null;
  payments: DomainPayment[];
}

export interface DomainExpenseRecord {
  amount: number;
  date: Date | string;
}

export function calculateEffectivePaymentAmount(payment: DomainPayment): number {
  const adjustmentsDelta = (payment.adjustments ?? []).reduce(
    (sum, adj) => sum + adj.deltaAmount,
    0
  );
  return payment.paidAmount + adjustmentsDelta;
}

export function calculateObligationTotalPaid(
  obligation: Pick<DomainObligationRecord, "payments">
): number {
  return obligation.payments.reduce(
    (sum, p) => sum + calculateEffectivePaymentAmount(p),
    0
  );
}

export function resolveObligationStatus(params: {
  expectedAmount: number;
  currentStatus: DomainObligationStatus;
  markedMissedAt: Date | null;
  totalPaid: number;
}): DomainObligationStatus {
  if (params.expectedAmount === 0) {
    return params.currentStatus === "INACTIVE_GARAGE"
      ? "INACTIVE_GARAGE"
      : "REST_DAY";
  }

  if (params.totalPaid >= params.expectedAmount) {
    return "PAID";
  }

  if (params.totalPaid > 0 && params.totalPaid < params.expectedAmount) {
    return "PARTIAL";
  }

  if (params.totalPaid === 0 && params.markedMissedAt !== null) {
    return "MISSED";
  }

  return "PENDING";
}

function normDate(d: Date | string): string {
  return typeof d === "string" ? d : toDateOnlyString(d);
}

/**
 * Separates Today's Pending Hesabu from Overdue Vehicle Arrears (Section 6.4):
 *  - Today's unacted PENDING obligation stays in `todayPending` (not overdue debt).
 *  - Once midnight passes (date < todayStr) OR today is acted on (PAID, PARTIAL, MISSED),
 *    its expectedAmount enters settled/past obligations and any surplus payment reduces prior arrears.
 */
export function calculateVehicleBalances(params: {
  openingArrearsBalance: number;
  obligations: DomainObligationRecord[];
  todayStr: string;
}): {
  todayPending: number;
  totalVehicleArrears: number;
  overdueDaysCount: number;
} {
  let todayPending = 0;
  let settledOrPastExpected = 0;
  let totalEffectivePaid = 0;
  let overdueDaysCount = 0;

  for (const ob of params.obligations) {
    const dStr = normDate(ob.date);
    const paidForOb = calculateObligationTotalPaid(ob);
    totalEffectivePaid += paidForOb;

    const effectiveStatus = resolveObligationStatus({
      expectedAmount: ob.expectedAmount,
      currentStatus: ob.status,
      markedMissedAt: ob.markedMissedAt,
      totalPaid: paidForOb,
    });

    if (dStr === params.todayStr) {
      if (effectiveStatus === "PENDING") {
        todayPending += Math.max(0, ob.expectedAmount - paidForOb);
      } else if (
        effectiveStatus === "PAID" ||
        effectiveStatus === "PARTIAL" ||
        effectiveStatus === "MISSED"
      ) {
        settledOrPastExpected += ob.expectedAmount;
        if (effectiveStatus === "PARTIAL" || effectiveStatus === "MISSED") {
          overdueDaysCount += 1;
        }
      }
    } else if (dStr < params.todayStr) {
      settledOrPastExpected += ob.expectedAmount;
      if (
        ob.expectedAmount > 0 &&
        paidForOb < ob.expectedAmount
      ) {
        overdueDaysCount += 1;
      }
    }
  }

  const rawArrears =
    params.openingArrearsBalance + settledOrPastExpected - totalEffectivePaid;

  return {
    todayPending,
    totalVehicleArrears: Math.max(0, rawArrears),
    overdueDaysCount,
  };
}

export function calculateNetVehicleProfit(params: {
  payments: DomainPayment[];
  expenses: DomainExpenseRecord[];
  fromDateStr: string;
  toDateStr: string;
}): {
  totalCollected: number;
  totalExpenses: number;
  netProfit: number;
} {
  const totalCollected = params.payments.reduce((sum, p) => {
    const d = normDate(p.date);
    if (d >= params.fromDateStr && d <= params.toDateStr) {
      return sum + calculateEffectivePaymentAmount(p);
    }
    return sum;
  }, 0);

  const totalExpenses = params.expenses.reduce((sum, e) => {
    const d = normDate(e.date);
    if (d >= params.fromDateStr && d <= params.toDateStr) {
      return sum + e.amount;
    }
    return sum;
  }, 0);

  return {
    totalCollected,
    totalExpenses,
    netProfit: totalCollected - totalExpenses,
  };
}
