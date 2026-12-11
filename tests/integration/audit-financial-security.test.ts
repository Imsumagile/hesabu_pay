import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createSessionJwt, SESSION_COOKIE_NAME } from "@/lib/auth";
import { addCalendarDays, getTodayInDar, parseDateOnly } from "@/lib/dates";
import { GET as vehicleListGet, POST as createVehiclePost } from "@/app/api/v1/vehicles/route";
import { GET as vehicleDetailGet, PATCH as updateVehiclePatch } from "@/app/api/v1/vehicles/[id]/route";
import { POST as renegotiateAgreementPost } from "@/app/api/v1/vehicles/[id]/agreements/route";
import { PATCH as archiveCrewPatch, POST as assignCrewPost } from "@/app/api/v1/vehicles/[id]/crew/route";
import { POST as vehicleExpensePost } from "@/app/api/v1/vehicles/[id]/expenses/route";
import { GET as fleetExpensesGet, POST as fleetExpensesPost } from "@/app/api/v1/expenses/route";
import { GET as dailyGet, POST as dailyPost } from "@/app/api/v1/daily-entry/route";
import { POST as adjustmentPost } from "@/app/api/v1/payments/[id]/adjustments/route";
import { GET as arrearsGet } from "@/app/api/v1/arrears/route";
import { GET as reportsGet } from "@/app/api/v1/reports/route";
import { POST as cronGeneratePost } from "@/app/api/v1/cron/generate-obligations/route";
import { POST as cronRemindersPost } from "@/app/api/v1/cron/owner-reminders/route";
import { POST as cronOutboxPost } from "@/app/api/v1/cron/process-notifications/route";

const AUDIT_PHONES = ["+255740000001", "+255740000002"];

function makeReq(
  method: "GET" | "POST" | "PATCH",
  path: string,
  sessionToken?: string,
  body?: unknown
): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, {
    method,
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      ...(sessionToken
        ? { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}` }
        : {}),
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

async function cleanupAuditOwners() {
  const scope = { vehicle: { owner: { phone: { in: AUDIT_PHONES } } } };
  await db.adjustment.deleteMany({ where: { payment: scope } });
  await db.notification.deleteMany({
    where: {
      OR: [
        { payment: scope },
        { owner: { phone: { in: AUDIT_PHONES } } },
      ],
    },
  });
  await db.payment.deleteMany({ where: scope });
  await db.owner.deleteMany({ where: { phone: { in: AUDIT_PHONES } } });
}

describe("Stage 5 & 6 — Financial Correctness (Scenarios A-G), Crons, SMS Retry & Owner Isolation", () => {
  beforeEach(async () => {
    process.env.CRON_SECRET = "audit-cron-secret-key-hesabu-pay-9999";
    await cleanupAuditOwners();
  });

  afterAll(async () => {
    await cleanupAuditOwners();
    await db.$disconnect();
  });

  it("validates Financial Scenarios A through G against Neon PostgreSQL", async () => {
    const owner = await db.owner.create({
      data: {
        name: "Audit Owner A",
        phone: AUDIT_PHONES[0],
        passwordHash: "hash",
        language: "sw",
        smsEnabled: true,
        pdpaConsentAt: new Date(),
      },
    });
    const token = (
      await createSessionJwt({ ownerId: owner.id, sessionVersion: 0 })
    ).token;

    const todayStr = getTodayInDar();
    const yesterdayStr = addCalendarDays(todayStr, -1);

    // Helper to create a vehicle effective yesterday with 15,000/= daily rate and no rest days
    const createTestVehicle = async (plate: string, openingArrears = 0) => {
      const res = await createVehiclePost(
        makeReq("POST", "/api/v1/vehicles", token, {
          type: "BODA",
          plateNumber: plate,
          status: "ACTIVE",
          openingArrearsBalance: openingArrears,
          agreement: {
            agreedAmount: 15000,
            frequency: "DAILY",
            restDays: [],
            effectiveFrom: yesterdayStr,
          },
        })
      );
      expect(res.status).toBe(201);
      return (await res.json()).vehicle.id as string;
    };

    // Scenario A: Fully paid obligation (Expected 15,000, Paid 15,000 -> Balance 0)
    const vA = await createTestVehicle("MC 101 AAA", 0);
    const payA = await dailyPost(
      makeReq("POST", "/api/v1/daily-entry", token, {
        action: "PAY",
        vehicleId: vA,
        date: yesterdayStr,
        paidAmount: 15000,
        method: "CASH",
        idempotencyKey: "scen_a_1",
      })
    );
    expect(payA.status).toBe(201);
    const bodyA = await payA.json();
    expect(bodyA.obligationStatus).toBe("PAID");
    expect(bodyA.totalVehicleArrears).toBe(0);

    // Scenario B: Partial payment (Expected 15,000, Paid 10,000 -> Balance 5,000)
    const vB = await createTestVehicle("MC 102 BBB", 0);
    const payB = await dailyPost(
      makeReq("POST", "/api/v1/daily-entry", token, {
        action: "PAY",
        vehicleId: vB,
        date: yesterdayStr,
        paidAmount: 10000,
        method: "CASH",
        idempotencyKey: "scen_b_1",
      })
    );
    expect(payB.status).toBe(201);
    const bodyB = await payB.json();
    expect(bodyB.obligationStatus).toBe("PARTIAL");
    expect(bodyB.totalVehicleArrears).toBe(5000);

    // Scenario C: Missed payment (Expected 15,000, Paid 0 -> Balance 15,000)
    const vC = await createTestVehicle("MC 103 CCC", 0);
    const missC = await dailyPost(
      makeReq("POST", "/api/v1/daily-entry", token, {
        action: "MARK_MISSED",
        vehicleId: vC,
        date: yesterdayStr,
        note: "Missed test",
      })
    );
    expect(missC.status).toBe(200);
    const bodyC = await missC.json();
    expect(bodyC.status).toBe("MISSED");
    expect(bodyC.totalVehicleArrears).toBe(15000);

    // Scenario D: Opening arrears (Opening 120,000 + New 30,000 [2 days * 15,000] - Paid 20,000 -> 130,000)
    const twoDaysAgoStr = addCalendarDays(todayStr, -2);
    const vDRes = await createVehiclePost(
      makeReq("POST", "/api/v1/vehicles", token, {
        type: "BODA",
        plateNumber: "MC 104 DDD",
        status: "ACTIVE",
        openingArrearsBalance: 120000,
        agreement: {
          agreedAmount: 15000,
          frequency: "DAILY",
          restDays: [],
          effectiveFrom: twoDaysAgoStr,
        },
      })
    );
    const vD = (await vDRes.json()).vehicle.id as string;
    const payD = await dailyPost(
      makeReq("POST", "/api/v1/daily-entry", token, {
        action: "PAY",
        vehicleId: vD,
        date: twoDaysAgoStr,
        paidAmount: 15000,
        method: "CASH",
        idempotencyKey: "scen_d_1",
      })
    );
    const payDBody = await payD.json();
    // Apply +5,000 adjustment -> total paid & adjustments = 20,000
    const adjD = await adjustmentPost(
      makeReq(
        "POST",
        `/api/v1/payments/${payDBody.paymentId}/adjustments`,
        token,
        { deltaAmount: 5000, reason: "Scenario D adjustment", notifyCrew: false }
      ),
      { params: Promise.resolve({ id: payDBody.paymentId }) }
    );
    expect((await adjD.json()).totalVehicleArrears).toBe(130000);

    // Scenario E: Payment adjustment (Original 10,000 preserved, +2,000 adj -> Effective 12,000)
    const adjE = await adjustmentPost(
      makeReq(
        "POST",
        `/api/v1/payments/${bodyB.paymentId}/adjustments`,
        token,
        { deltaAmount: 2000, reason: "M-Pesa balance received", notifyCrew: false }
      ),
      { params: Promise.resolve({ id: bodyB.paymentId }) }
    );
    expect(adjE.status).toBe(201);
    const bodyAdjE = await adjE.json();
    expect(bodyAdjE.totalVehicleArrears).toBe(3000); // 15,000 - 12,000 = 3,000
    const originalPaymentRow = await db.payment.findUnique({
      where: { id: bodyB.paymentId },
      include: { adjustments: true },
    });
    expect(originalPaymentRow?.paidAmount).toBe(10000); // Immutable!
    expect(originalPaymentRow?.adjustments).toHaveLength(1);
    expect(originalPaymentRow?.adjustments[0]?.deltaAmount).toBe(2000);

    // Scenario F: Duplicate payment submission with same idempotencyKey -> 1 transaction only
    const dupF = await dailyPost(
      makeReq("POST", "/api/v1/daily-entry", token, {
        action: "PAY",
        vehicleId: vA,
        date: yesterdayStr,
        paidAmount: 15000,
        method: "CASH",
        idempotencyKey: "scen_a_1",
      })
    );
    expect(dupF.status).toBe(200);
    expect((await dupF.json()).duplicate).toBe(true);
    const countPaymentsA = await db.payment.count({ where: { vehicleId: vA } });
    expect(countPaymentsA).toBe(1);

    // Scenario G: Historical crew replacement preserves handedOverBy on earlier payments
    const vG = await createTestVehicle("MC 105 EEE", 0);
    await assignCrewPost(
      makeReq("POST", `/api/v1/vehicles/${vG}/crew`, token, {
        role: "DRIVER",
        name: "Driver One",
        phone: "0741111111",
        startDate: yesterdayStr,
      }),
      { params: Promise.resolve({ id: vG }) }
    );
    const payG = await dailyPost(
      makeReq("POST", "/api/v1/daily-entry", token, {
        action: "PAY",
        vehicleId: vG,
        date: yesterdayStr,
        paidAmount: 15000,
        method: "CASH",
        idempotencyKey: "scen_g_1",
      })
    );
    const payGId = (await payG.json()).paymentId as string;

    // Replace Driver One with Driver Two today
    await assignCrewPost(
      makeReq("POST", `/api/v1/vehicles/${vG}/crew`, token, {
        role: "DRIVER",
        name: "Driver Two",
        phone: "0742222222",
        startDate: todayStr,
      }),
      { params: Promise.resolve({ id: vG }) }
    );

    const paymentWithCrew = await db.payment.findUnique({
      where: { id: payGId },
      include: { handedOverBy: true },
    });
    expect(paymentWithCrew?.handedOverBy?.name).toBe("Driver One");
    expect(paymentWithCrew?.vehicleId).toBe(vG);
  }, 120000);

  it("verifies cron idempotency, owner reminders, SMS outbox retry, and strict cross-owner isolation", async () => {
    const ownerA = await db.owner.create({
      data: {
        name: "Owner A",
        phone: AUDIT_PHONES[0],
        passwordHash: "hash",
        language: "sw",
        smsEnabled: true,
        pdpaConsentAt: new Date(),
      },
    });
    const ownerB = await db.owner.create({
      data: {
        name: "Owner B",
        phone: AUDIT_PHONES[1],
        passwordHash: "hash",
        language: "en",
        smsEnabled: true,
        pdpaConsentAt: new Date(),
      },
    });

    const tokenA = (
      await createSessionJwt({ ownerId: ownerA.id, sessionVersion: 0 })
    ).token;
    const tokenB = (
      await createSessionJwt({ ownerId: ownerB.id, sessionVersion: 0 })
    ).token;

    const todayStr = getTodayInDar();
    const yesterdayStr = addCalendarDays(todayStr, -1);

    // Owner A creates a vehicle + driver + yesterday obligation + payment
    const vARes = await createVehiclePost(
      makeReq("POST", "/api/v1/vehicles", tokenA, {
        type: "DALADALA",
        plateNumber: "T 999 AAA",
        status: "ACTIVE",
        openingArrearsBalance: 0,
        agreement: {
          agreedAmount: 50000,
          frequency: "DAILY",
          restDays: [],
          effectiveFrom: yesterdayStr,
        },
      })
    );
    const vAId = (await vARes.json()).vehicle.id as string;

    const crewRes = await assignCrewPost(
      makeReq("POST", `/api/v1/vehicles/${vAId}/crew`, tokenA, {
        role: "DRIVER",
        name: "A Driver",
        phone: "0743333333",
        startDate: yesterdayStr,
      }),
      { params: Promise.resolve({ id: vAId }) }
    );
    const aAssignmentId = (await crewRes.json()).assignmentId as string;

    // Owner A also creates a second vehicle with unlogged yesterday obligation for reminder test
    const vA2Res = await createVehiclePost(
      makeReq("POST", "/api/v1/vehicles", tokenA, {
        type: "BODA",
        plateNumber: "MC 888 AAA",
        status: "ACTIVE",
        openingArrearsBalance: 0,
        agreement: {
          agreedAmount: 10000,
          frequency: "DAILY",
          restDays: [],
          effectiveFrom: yesterdayStr,
        },
      })
    );
    const vA2Id = (await vA2Res.json()).vehicle.id as string;
    expect(vA2Id).toBeTruthy();

    const payARes = await dailyPost(
      makeReq("POST", "/api/v1/daily-entry", tokenA, {
        action: "PAY",
        vehicleId: vAId,
        date: yesterdayStr,
        paidAmount: 25000,
        method: "CASH",
        idempotencyKey: "iso_pay_a_1",
      })
    );
    const payAId = (await payARes.json()).paymentId as string;

    // 1. Cron: generate-obligations idempotent re-run
    const cronHeader = {
      authorization: "Bearer audit-cron-secret-key-hesabu-pay-9999",
    };
    const gen1 = await cronGeneratePost(
      new NextRequest("http://localhost:3000/api/v1/cron/generate-obligations", {
        method: "POST",
        headers: cronHeader,
      })
    );
    expect(gen1.status).toBe(200);
    const gen2 = await cronGeneratePost(
      new NextRequest("http://localhost:3000/api/v1/cron/generate-obligations", {
        method: "POST",
        headers: cronHeader,
      })
    );
    expect((await gen2.json()).obligationsCreated).toBe(0);

    // 2. Cron: owner-reminders sends once per day (idempotent re-run sends 0)
    const rem1 = await cronRemindersPost(
      new NextRequest("http://localhost:3000/api/v1/cron/owner-reminders", {
        method: "POST",
        headers: cronHeader,
      })
    );
    expect(rem1.status).toBe(200);
    const rem1Json = await rem1.json();
    expect(rem1Json.ownersNotified).toBeGreaterThanOrEqual(1);

    const rem2 = await cronRemindersPost(
      new NextRequest("http://localhost:3000/api/v1/cron/owner-reminders", {
        method: "POST",
        headers: cronHeader,
      })
    );
    expect((await rem2.json()).ownersNotified).toBe(0);

    // 3. Cron: SMS outbox retry recovers FAILED notification with attempts < 3
    const failedNotif = await db.notification.create({
      data: {
        type: "CREW_RECEIPT",
        ownerId: ownerA.id,
        recipientPhone: "+255743333333",
        message: "Retry test",
        idempotencyKey: `retry_test_${Date.now()}`,
        status: "FAILED",
        attempts: 1,
        lastError: "Simulated timeout",
      },
    });
    const outboxRes = await cronOutboxPost(
      new NextRequest("http://localhost:3000/api/v1/cron/process-notifications", {
        method: "POST",
        headers: cronHeader,
      })
    );
    expect(outboxRes.status).toBe(200);
    const retried = await db.notification.findUnique({
      where: { id: failedNotif.id },
    });
    expect(retried?.status).toBe("SENT");
    expect(retried?.attempts).toBe(2);

    // 4. Strict Cross-Owner Isolation: Owner B CANNOT read or mutate ANY of Owner A's resources
    expect(
      (
        await vehicleDetailGet(
          makeReq("GET", `/api/v1/vehicles/${vAId}`, tokenB),
          { params: Promise.resolve({ id: vAId }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await updateVehiclePatch(
          makeReq("PATCH", `/api/v1/vehicles/${vAId}`, tokenB, {
            status: "INACTIVE",
          }),
          { params: Promise.resolve({ id: vAId }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await renegotiateAgreementPost(
          makeReq("POST", `/api/v1/vehicles/${vAId}/agreements`, tokenB, {
            agreedAmount: 1000,
            frequency: "DAILY",
            restDays: [],
          }),
          { params: Promise.resolve({ id: vAId }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await assignCrewPost(
          makeReq("POST", `/api/v1/vehicles/${vAId}/crew`, tokenB, {
            role: "DRIVER",
            name: "Intruder",
            phone: "0749999999",
          }),
          { params: Promise.resolve({ id: vAId }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await archiveCrewPatch(
          makeReq("PATCH", `/api/v1/vehicles/${vAId}/crew`, tokenB, {
            assignmentId: aAssignmentId,
          }),
          { params: Promise.resolve({ id: vAId }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await vehicleExpensePost(
          makeReq("POST", `/api/v1/vehicles/${vAId}/expenses`, tokenB, {
            category: "FUEL",
            amount: 5000,
          }),
          { params: Promise.resolve({ id: vAId }) }
        )
      ).status
    ).toBe(404);

    expect(
      (
        await fleetExpensesPost(
          makeReq("POST", "/api/v1/expenses", tokenB, {
            vehicleId: vAId,
            category: "FUEL",
            amount: 5000,
          })
        )
      ).status
    ).toBe(404);

    expect(
      (
        await dailyPost(
          makeReq("POST", "/api/v1/daily-entry", tokenB, {
            action: "PAY",
            vehicleId: vAId,
            date: todayStr,
            paidAmount: 5000,
            method: "CASH",
            idempotencyKey: "cross_owner_attempt",
          })
        )
      ).status
    ).toBe(404);

    expect(
      (
        await adjustmentPost(
          makeReq(
            "POST",
            `/api/v1/payments/${payAId}/adjustments`,
            tokenB,
            { deltaAmount: 1000, reason: "Cross-owner hack" }
          ),
          { params: Promise.resolve({ id: payAId }) }
        )
      ).status
    ).toBe(404);

    // Owner B's list/daily/arrears/expenses/reports must return 0 of Owner A's data
    expect((await (await vehicleListGet(makeReq("GET", "/api/v1/vehicles", tokenB))).json()).vehicles).toHaveLength(0);
    expect((await (await dailyGet(makeReq("GET", "/api/v1/daily-entry", tokenB))).json()).vehicles).toHaveLength(0);
    expect((await (await arrearsGet(makeReq("GET", "/api/v1/arrears", tokenB))).json()).vehicles).toHaveLength(0);
    expect((await (await fleetExpensesGet(makeReq("GET", "/api/v1/expenses", tokenB))).json()).expenses).toHaveLength(0);
    expect((await (await reportsGet(makeReq("GET", "/api/v1/reports", tokenB))).json()).vehicles).toHaveLength(0);

    // Unauthenticated requests rejected with 401
    expect((await vehicleListGet(makeReq("GET", "/api/v1/vehicles"))).status).toBe(401);
    expect((await dailyGet(makeReq("GET", "/api/v1/daily-entry"))).status).toBe(401);
    expect((await arrearsGet(makeReq("GET", "/api/v1/arrears"))).status).toBe(401);
    expect((await reportsGet(makeReq("GET", "/api/v1/reports"))).status).toBe(401);
  });
});
