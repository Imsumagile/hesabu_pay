import { describe, expect, it } from "vitest";
import {
  calculateEffectivePaymentAmount,
  calculateNetVehicleProfit,
  calculateObligationTotalPaid,
  calculateVehicleBalances,
  resolveObligationStatus,
} from "@/domain/ledger/calculate-balance";
import {
  type DomainAgreement,
  findEffectiveAgreementForDate,
  planMissingObligationsForVehicle,
  resolveScheduledObligation,
} from "@/domain/ledger/calculate-obligation";
import {
  formatCrewAdjustmentSms,
  formatCrewPaymentReceiptSms,
  formatOwnerReminderSms,
} from "@/domain/ledger/sms-formatter";

describe("Domain Obligation Schedule Resolution & Backfill Planner", () => {
  const dailyAgreements: DomainAgreement[] = [
    {
      id: "ag_1",
      agreedAmount: 30000,
      frequency: "DAILY",
      restDays: [7], // Sunday rest
      dueDayOfWeek: null,
      dueDayOfMonth: null,
      effectiveFrom: new Date("2026-12-01T00:00:00.000Z"),
      effectiveTo: new Date("2026-12-04T00:00:00.000Z"),
    },
    {
      id: "ag_2",
      agreedAmount: 25000,
      frequency: "DAILY",
      restDays: [7],
      dueDayOfWeek: null,
      dueDayOfMonth: null,
      effectiveFrom: "2026-12-05",
      effectiveTo: null,
    },
  ];

  it("resolves effective-dated agreements, rest days, pre-agreement dates, and garage status", () => {
    // Before earliest agreement -> null / shouldExist: false
    expect(findEffectiveAgreementForDate(dailyAgreements, "2026-11-30")).toBeNull();
    expect(
      resolveScheduledObligation({
        vehicleStatus: "ACTIVE",
        agreements: dailyAgreements,
        dateStr: "2026-11-30",
      })
    ).toEqual({
      shouldExist: false,
      expectedAmount: 0,
      initialStatus: "REST_DAY",
      matchedAgreementId: null,
    });

    // Old agreement period (2026-12-03 Thursday -> 30,000)
    expect(
      resolveScheduledObligation({
        vehicleStatus: "ACTIVE",
        agreements: dailyAgreements,
        dateStr: "2026-12-03",
      })
    ).toEqual({
      shouldExist: true,
      expectedAmount: 30000,
      initialStatus: "PENDING",
      matchedAgreementId: "ag_1",
    });

    // Renegotiated agreement period (2026-12-05 Saturday -> 25,000)
    expect(
      resolveScheduledObligation({
        vehicleStatus: "ACTIVE",
        agreements: dailyAgreements,
        dateStr: "2026-12-05",
      })
    ).toEqual({
      shouldExist: true,
      expectedAmount: 25000,
      initialStatus: "PENDING",
      matchedAgreementId: "ag_2",
    });

    // Sunday rest day (2026-12-06 -> REST_DAY, 0 TZS)
    expect(
      resolveScheduledObligation({
        vehicleStatus: "ACTIVE",
        agreements: dailyAgreements,
        dateStr: "2026-12-06",
      })
    ).toEqual({
      shouldExist: true,
      expectedAmount: 0,
      initialStatus: "REST_DAY",
      matchedAgreementId: "ag_2",
    });

    // Maintenance / Garage status -> INACTIVE_GARAGE, 0 TZS
    expect(
      resolveScheduledObligation({
        vehicleStatus: "MAINTENANCE",
        agreements: dailyAgreements,
        dateStr: "2026-12-05",
      })
    ).toEqual({
      shouldExist: true,
      expectedAmount: 0,
      initialStatus: "INACTIVE_GARAGE",
      matchedAgreementId: "ag_2",
    });
  });

  it("supports WEEKLY due days and MONTHLY month-end clamping", () => {
    const weeklyAg: DomainAgreement[] = [
      {
        id: "ag_w",
        agreedAmount: 180000,
        frequency: "WEEKLY",
        restDays: [],
        dueDayOfWeek: null, // defaults to 7 (Sunday)
        dueDayOfMonth: null,
        effectiveFrom: "2026-12-01",
        effectiveTo: null,
      },
    ];

    expect(
      resolveScheduledObligation({
        vehicleStatus: "ACTIVE",
        agreements: weeklyAg,
        dateStr: "2026-12-05",
      }).shouldExist
    ).toBe(false);

    expect(
      resolveScheduledObligation({
        vehicleStatus: "ACTIVE",
        agreements: weeklyAg,
        dateStr: "2026-12-06",
      })
    ).toEqual({
      shouldExist: true,
      expectedAmount: 180000,
      initialStatus: "PENDING",
      matchedAgreementId: "ag_w",
    });

    const monthlyAg: DomainAgreement[] = [
      {
        id: "ag_m",
        agreedAmount: 750000,
        frequency: "MONTHLY",
        restDays: [],
        dueDayOfWeek: null,
        dueDayOfMonth: null, // defaults to 30, clamped to 28 in Feb 2026
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
      },
    ];

    expect(
      resolveScheduledObligation({
        vehicleStatus: "ACTIVE",
        agreements: monthlyAg,
        dateStr: "2026-02-27",
      }).shouldExist
    ).toBe(false);

    expect(
      resolveScheduledObligation({
        vehicleStatus: "ACTIVE",
        agreements: monthlyAg,
        dateStr: "2026-02-28",
      })
    ).toEqual({
      shouldExist: true,
      expectedAmount: 750000,
      initialStatus: "PENDING",
      matchedAgreementId: "ag_m",
    });
  });

  it("plans missing backfill obligations without marking past days as garage or skipping rate changes", () => {
    expect(
      planMissingObligationsForVehicle({
        vehicleStatus: "ACTIVE",
        agreements: [],
        existingDateStrings: [],
        todayStr: "2026-12-06",
      })
    ).toEqual([]);

    expect(
      planMissingObligationsForVehicle({
        vehicleStatus: "ACTIVE",
        agreements: dailyAgreements,
        existingDateStrings: [],
        todayStr: "2026-11-25",
      })
    ).toEqual([]);

    const planned = planMissingObligationsForVehicle({
      vehicleStatus: "MAINTENANCE",
      agreements: dailyAgreements,
      existingDateStrings: ["2026-12-03"],
      todayStr: "2026-12-06",
      maxBackfillDays: 3, // Floor = 2026-12-03
    });

    // 2026-12-03 already exists; 12-04 uses ag_1 (30k, PENDING); 12-05 uses ag_2 (25k, PENDING);
    // 12-06 is today and vehicle is MAINTENANCE -> INACTIVE_GARAGE (0)
    expect(planned).toEqual([
      { dateStr: "2026-12-04", expectedAmount: 30000, status: "PENDING" },
      { dateStr: "2026-12-05", expectedAmount: 25000, status: "PENDING" },
      { dateStr: "2026-12-06", expectedAmount: 0, status: "INACTIVE_GARAGE" },
    ]);

    const cappedEarlier = planMissingObligationsForVehicle({
      vehicleStatus: "ACTIVE",
      agreements: dailyAgreements,
      existingDateStrings: [],
      todayStr: "2026-12-06",
      upToDateStr: "2026-12-02",
    });
    expect(cappedEarlier).toHaveLength(2); // Dec 1 & Dec 2
  });
});

describe("Balance, Status Resolution & Net Profit Math", () => {
  it("resolves all obligation statuses accurately", () => {
    expect(
      resolveObligationStatus({
        expectedAmount: 0,
        currentStatus: "INACTIVE_GARAGE",
        markedMissedAt: null,
        totalPaid: 0,
      })
    ).toBe("INACTIVE_GARAGE");

    expect(
      resolveObligationStatus({
        expectedAmount: 0,
        currentStatus: "REST_DAY",
        markedMissedAt: null,
        totalPaid: 0,
      })
    ).toBe("REST_DAY");

    expect(
      resolveObligationStatus({
        expectedAmount: 30000,
        currentStatus: "PENDING",
        markedMissedAt: new Date(),
        totalPaid: 0,
      })
    ).toBe("MISSED");

    expect(
      resolveObligationStatus({
        expectedAmount: 30000,
        currentStatus: "PENDING",
        markedMissedAt: null,
        totalPaid: 15000,
      })
    ).toBe("PARTIAL");

    expect(
      resolveObligationStatus({
        expectedAmount: 30000,
        currentStatus: "PENDING",
        markedMissedAt: null,
        totalPaid: 30000,
      })
    ).toBe("PAID");

    expect(
      resolveObligationStatus({
        expectedAmount: 30000,
        currentStatus: "PENDING",
        markedMissedAt: null,
        totalPaid: 0,
      })
    ).toBe("PENDING");
  });

  it("separates today's PENDING from overdue arrears and handles partial, missed, catch-up, and adjustments", () => {
    expect(
      calculateEffectivePaymentAmount({
        paidAmount: 20000,
        date: "2026-12-04",
        adjustments: [{ deltaAmount: 5000 }, { deltaAmount: -2000 }],
      })
    ).toBe(23000);

    expect(
      calculateObligationTotalPaid({
        payments: [{ paidAmount: 10000, date: "2026-12-04" }],
      })
    ).toBe(10000);

    const morning = calculateVehicleBalances({
      openingArrearsBalance: 5000,
      todayStr: "2026-12-05",
      obligations: [
        {
          date: new Date("2026-12-04T00:00:00.000Z"),
          expectedAmount: 30000,
          status: "PARTIAL",
          markedMissedAt: null,
          payments: [
            {
              paidAmount: 20000,
              date: new Date("2026-12-04T00:00:00.000Z"),
            },
          ],
        },
        {
          date: "2026-12-05",
          expectedAmount: 30000,
          status: "PENDING",
          markedMissedAt: null,
          payments: [],
        },
      ],
    });

    expect(morning).toEqual({
      todayPending: 30000,
      totalVehicleArrears: 15000,
      overdueDaysCount: 1,
    });

    // If today is explicitly marked MISSED, today enters overdue arrears immediately
    const missedToday = calculateVehicleBalances({
      openingArrearsBalance: 5000,
      todayStr: "2026-12-05",
      obligations: [
        {
          date: "2026-12-05",
          expectedAmount: 30000,
          status: "MISSED",
          markedMissedAt: new Date(),
          payments: [],
        },
      ],
    });
    expect(missedToday).toEqual({
      todayPending: 0,
      totalVehicleArrears: 35000,
      overdueDaysCount: 1,
    });

    // Surplus catch-up payment clamps arrears at 0
    const cleared = calculateVehicleBalances({
      openingArrearsBalance: 5000,
      todayStr: "2026-12-05",
      obligations: [
        {
          date: "2026-12-05",
          expectedAmount: 30000,
          status: "PAID",
          markedMissedAt: null,
          payments: [{ paidAmount: 50000, date: "2026-12-05" }],
        },
      ],
    });
    expect(cleared.totalVehicleArrears).toBe(0);

    const pnl = calculateNetVehicleProfit({
      payments: [
        { paidAmount: 10000, date: "2026-11-30" }, // outside range
        {
          paidAmount: 40000,
          date: "2026-12-05",
          adjustments: [{ deltaAmount: -2000 }],
        },
      ],
      expenses: [
        { amount: 5000, date: "2026-11-30" }, // outside range
        { amount: 15000, date: "2026-12-05" },
      ],
      fromDateStr: "2026-12-01",
      toDateStr: "2026-12-31",
    });

    expect(pnl).toEqual({
      totalCollected: 38000,
      totalExpenses: 15000,
      netProfit: 23000,
    });
  });
});

describe("Swahili & English SMS Receipt & Reminder Formatters", () => {
  it("formats crew payment receipts in Swahili and English", () => {
    expect(
      formatCrewPaymentReceiptSms({
        locale: "sw",
        plateNumber: "MC 712 DKA",
        date: "2026-12-05",
        paidAmount: 30000,
        expectedAmount: 30000,
        totalVehicleArrears: 10000,
        ownerName: "Mzee Juma",
      })
    ).toBe(
      "HESABU PAY: Hesabu ya MC 712 DKA (05/12/2026) imepokelewa: TZS 30,000/= (Kati ya 30,000/=). Deni lililobaki: TZS 10,000/=. Asante, Mzee Juma."
    );

    expect(
      formatCrewPaymentReceiptSms({
        locale: "en",
        plateNumber: "T 440 DXP",
        date: "2026-12-05",
        paidAmount: 65000,
        expectedAmount: 95000,
        totalVehicleArrears: 30000,
        ownerName: "Mzee Juma",
      })
    ).toBe(
      "HESABU PAY: Hesabu for T 440 DXP (05/12/2026) received: TZS 65,000/= (of 95,000/=). Remaining arrears: TZS 30,000/=. Thank you, Mzee Juma."
    );
  });

  it("formats crew adjustment notices and consolidated 8:00 AM owner reminders", () => {
    expect(
      formatCrewAdjustmentSms({
        locale: "sw",
        plateNumber: "MC 109 CXY",
        date: "2026-12-05",
        deltaAmount: -2000,
        reason: "Kosa la kuhesabu",
        totalVehicleArrears: 6000,
        ownerName: "Mzee Juma",
      })
    ).toContain("-TZS 2,000/= (Kosa la kuhesabu)");

    expect(
      formatCrewAdjustmentSms({
        locale: "en",
        plateNumber: "MC 109 CXY",
        date: "2026-12-05",
        deltaAmount: 5000,
        reason: "M-Pesa top-up",
        totalVehicleArrears: 0,
        ownerName: "Mzee Juma",
      })
    ).toContain("+TZS 5,000/= (M-Pesa top-up)");

    expect(
      formatOwnerReminderSms({
        locale: "sw",
        ownerName: "Mzee Juma",
        unloggedCount: 2,
        plateNumbers: ["MC 712 DKA", "T 440 DXP"],
      })
    ).toBe(
      "HESABU PAY: Habari Mzee Juma, bado hujarekodi hesabu kwa vyombo 2 (MC 712 DKA, T 440 DXP). Ingia Hesabu Pay kukamilisha kumbukumbu za jana/zamani."
    );

    expect(
      formatOwnerReminderSms({
        locale: "en",
        ownerName: "Mzee Juma",
        unloggedCount: 6,
        plateNumbers: ["T 1", "T 2", "T 3", "T 4", "T 5", "T 6"],
      })
    ).toContain("(T 1, T 2, T 3, T 4 +2)");
  });
});
