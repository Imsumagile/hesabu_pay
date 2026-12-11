import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createSessionJwt, SESSION_COOKIE_NAME } from "@/lib/auth";
import { addCalendarDays, getTodayInDar } from "@/lib/dates";
import { POST as createVehiclePost } from "@/app/api/v1/vehicles/route";
import { POST as assignCrewPost } from "@/app/api/v1/vehicles/[id]/crew/route";
import { GET as dailyGet, POST as dailyPost } from "@/app/api/v1/daily-entry/route";
import { POST as adjustmentPost } from "@/app/api/v1/payments/[id]/adjustments/route";
import { GET as arrearsGet } from "@/app/api/v1/arrears/route";
import { POST as cronGeneratePost } from "@/app/api/v1/cron/generate-obligations/route";

const TEST_OWNER_PHONE = "+255730000001";

function makeAuthedReq(
  method: "GET" | "POST",
  path: string,
  sessionToken: string,
  body?: unknown
): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, {
    method,
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}`,
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

async function cleanupLedgerOwner() {
  const scope = { vehicle: { owner: { phone: TEST_OWNER_PHONE } } };
  await db.adjustment.deleteMany({ where: { payment: scope } });
  await db.notification.deleteMany({ where: { payment: scope } });
  await db.payment.deleteMany({ where: scope });
  await db.owner.deleteMany({
    where: { phone: TEST_OWNER_PHONE },
  });
}

describe("Daily Hesabu Ledger, Idempotent Payments, SMS Outbox, Arrears & Adjustments API", () => {
  beforeEach(async () => {
    process.env.CRON_SECRET = "test-cron-secret-key-for-hesabu-pay-1234";
    await cleanupLedgerOwner();
  });

  afterAll(async () => {
    await cleanupLedgerOwner();
    await db.$disconnect();
  });

  it("backfills obligations, enforces idempotency, dispatches crew SMS receipts, tracks overdue arrears, and handles audited adjustments", async () => {
    const owner = await db.owner.create({
      data: {
        name: "Mzee Bakari",
        phone: TEST_OWNER_PHONE,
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
    const twoDaysAgoStr = addCalendarDays(todayStr, -2);
    const yesterdayStr = addCalendarDays(todayStr, -1);

    // 1. Create Daladala starting 2 days ago (no rest days so all 3 days are scheduled)
    const createRes = await createVehiclePost(
      makeAuthedReq("POST", "/api/v1/vehicles", token, {
        type: "DALADALA",
        plateNumber: "T 440 DXP",
        nickname: "Kariakoo Express",
        status: "ACTIVE",
        openingArrearsBalance: 10000,
        agreement: {
          agreedAmount: 95000,
          frequency: "DAILY",
          restDays: [],
          effectiveFrom: twoDaysAgoStr,
        },
      })
    );
    const vehicleId = (await createRes.json()).vehicle.id as string;

    // Assign Driver + Conductor on Daladala
    await assignCrewPost(
      makeAuthedReq("POST", `/api/v1/vehicles/${vehicleId}/crew`, token, {
        role: "DRIVER",
        name: "Ally Dereva",
        phone: "0714111222",
        startDate: twoDaysAgoStr,
      }),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    await assignCrewPost(
      makeAuthedReq("POST", `/api/v1/vehicles/${vehicleId}/crew`, token, {
        role: "CONDUCTOR",
        name: "Musa Kondakta",
        phone: "0714333444",
        startDate: twoDaysAgoStr,
      }),
      { params: Promise.resolve({ id: vehicleId }) }
    );

    // 2. Test Cron Bearer protection & backfill generation
    const badCron = await cronGeneratePost(
      new NextRequest("http://localhost:3000/api/v1/cron/generate-obligations", {
        method: "POST",
        headers: { authorization: "Bearer wrong-secret" },
      })
    );
    expect(badCron.status).toBe(401);

    const okCron = await cronGeneratePost(
      new NextRequest("http://localhost:3000/api/v1/cron/generate-obligations", {
        method: "POST",
        headers: {
          authorization: "Bearer test-cron-secret-key-for-hesabu-pay-1234",
        },
      })
    );
    expect(okCron.status).toBe(200);

    // 3. Morning check on GET /api/v1/daily-entry:
    // 2 past days unlogged (2 * 95k = 190k) + 10k opening = 200,000/= overdue arrears.
    // Today's 95,000/= stays in expectedForDate (PENDING) — NOT in totalFleetArrears!
    const morningRes = await dailyGet(
      makeAuthedReq("GET", "/api/v1/daily-entry", token)
    );
    expect(morningRes.status).toBe(200);
    const morningBody = await morningRes.json();
    expect(morningBody.summary.expectedForDate).toBe(95000);
    expect(morningBody.summary.totalFleetArrears).toBe(200000);
    expect(morningBody.unloggedPastDates).toContain(yesterdayStr);
    expect(morningBody.unloggedPastDates).toContain(twoDaysAgoStr);

    // 4. Mark twoDaysAgoStr explicitly MISSED with note
    const missRes = await dailyPost(
      makeAuthedReq("POST", "/api/v1/daily-entry", token, {
        action: "MARK_MISSED",
        vehicleId,
        date: twoDaysAgoStr,
        note: "Simu haipatikani",
      })
    );
    expect(missRes.status).toBe(200);

    // 5. Record idempotent partial payment on yesterdayStr (65,000/=) -> queues 2 SMS (Driver + Conductor)
    const idemKey = "idem_key_daladala_yesterday_001";
    const pay1 = await dailyPost(
      makeAuthedReq("POST", "/api/v1/daily-entry", token, {
        action: "PAY",
        vehicleId,
        date: yesterdayStr,
        paidAmount: 65000,
        method: "CASH",
        idempotencyKey: idemKey,
      })
    );
    expect(pay1.status).toBe(201);
    const pay1Body = await pay1.json();
    expect(pay1Body.obligationStatus).toBe("PARTIAL");
    expect(pay1Body.queuedNotifications).toBe(2);
    // Remaining arrears: 200,000 - 65,000 = 135,000/=
    expect(pay1Body.totalVehicleArrears).toBe(135000);

    // Retry with identical idempotencyKey -> returns 200 duplicate:true without double-charging or double-SMS!
    const pay1Retry = await dailyPost(
      makeAuthedReq("POST", "/api/v1/daily-entry", token, {
        action: "PAY",
        vehicleId,
        date: yesterdayStr,
        paidAmount: 65000,
        method: "CASH",
        idempotencyKey: idemKey,
      })
    );
    expect(pay1Retry.status).toBe(200);
    const retryBody = await pay1Retry.json();
    expect(retryBody.duplicate).toBe(true);
    expect(retryBody.paymentId).toBe(pay1Body.paymentId);

    const sentNotifs = await db.notification.findMany({
      where: { paymentId: pay1Body.paymentId },
    });
    expect(sentNotifs).toHaveLength(2);
    expect(sentNotifs.every((n) => n.status === "SENT")).toBe(true);
    expect(sentNotifs[0]?.message).toContain("TZS 65,000/=");
    expect(sentNotifs[0]?.message).toContain("Deni lililobaki: TZS 135,000/=");

    // Cannot mark an obligation with payments as MISSED
    const invalidMiss = await dailyPost(
      makeAuthedReq("POST", "/api/v1/daily-entry", token, {
        action: "MARK_MISSED",
        vehicleId,
        date: yesterdayStr,
      })
    );
    expect(invalidMiss.status).toBe(400);

    // 6. Audited Adjustment: +30,000/= correction (notifyCrew: false default -> 0 extra SMS)
    const adj1 = await adjustmentPost(
      makeAuthedReq(
        "POST",
        `/api/v1/payments/${pay1Body.paymentId}/adjustments`,
        token,
        {
          deltaAmount: 30000,
          reason: "Kondakta alituma salio kwa M-Pesa",
          notifyCrew: false,
        }
      ),
      { params: Promise.resolve({ id: pay1Body.paymentId }) }
    );
    expect(adj1.status).toBe(201);
    const adj1Body = await adj1.json();
    // 65,000 + 30,000 = 95,000 -> yesterday becomes PAID, arrears drop to 105,000/=
    expect(adj1Body.obligationStatus).toBe("PAID");
    expect(adj1Body.totalVehicleArrears).toBe(105000);
    expect(adj1Body.queuedNotifications).toBe(0);

    // Rejects negative adjustment exceeding effective amount (-100,000 on 95,000)
    const badAdj = await adjustmentPost(
      makeAuthedReq(
        "POST",
        `/api/v1/payments/${pay1Body.paymentId}/adjustments`,
        token,
        {
          deltaAmount: -100000,
          reason: "Invalid over-deduction",
        }
      ),
      { params: Promise.resolve({ id: pay1Body.paymentId }) }
    );
    expect(badAdj.status).toBe(400);

    // 7. Arrears overview ranks vehicle with 105,000/= arrears
    const arrRes = await arrearsGet(
      makeAuthedReq("GET", "/api/v1/arrears", token)
    );
    expect(arrRes.status).toBe(200);
    const arrBody = await arrRes.json();
    expect(arrBody.totalFleetArrears).toBe(105000);
    expect(arrBody.vehicles).toHaveLength(1);
    expect(arrBody.vehicles[0].plateNumber).toBe("T 440 DXP");
  });
});
