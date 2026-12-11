import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createSessionJwt, SESSION_COOKIE_NAME } from "@/lib/auth";
import { addCalendarDays, getTodayInDar, parseDateOnly } from "@/lib/dates";
import { GET as listVehiclesGet, POST as createVehiclePost } from "@/app/api/v1/vehicles/route";
import { GET as vehicleDetailGet, PATCH as updateVehiclePatch } from "@/app/api/v1/vehicles/[id]/route";
import { POST as renegotiateAgreementPost } from "@/app/api/v1/vehicles/[id]/agreements/route";
import { PATCH as archiveCrewPatch, POST as assignCrewPost } from "@/app/api/v1/vehicles/[id]/crew/route";
import { POST as createExpensePost } from "@/app/api/v1/vehicles/[id]/expenses/route";

const TEST_PHONES = ["+255720000001", "+255720000002"];

function makeAuthedRequest(
  method: "GET" | "POST" | "PATCH",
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

async function cleanupFleetOwners() {
  const scope = { vehicle: { owner: { phone: { in: TEST_PHONES } } } };
  await db.adjustment.deleteMany({ where: { payment: scope } });
  await db.notification.deleteMany({ where: { payment: scope } });
  await db.payment.deleteMany({ where: scope });
  await db.owner.deleteMany({
    where: { phone: { in: TEST_PHONES } },
  });
}

describe("Fleet, Configurable Agreements & Crew API Integration", () => {
  beforeEach(async () => {
    await cleanupFleetOwners();
  });

  afterAll(async () => {
    await cleanupFleetOwners();
    await db.$disconnect();
  });

  it("enforces strict owner isolation, effective-dated agreements, garage obligation sync, and single-active crew archival", async () => {
    const ownerA = await db.owner.create({
      data: {
        name: "Owner A",
        phone: TEST_PHONES[0],
        passwordHash: "hash",
        language: "sw",
        pdpaConsentAt: new Date(),
      },
    });
    const ownerB = await db.owner.create({
      data: {
        name: "Owner B",
        phone: TEST_PHONES[1],
        passwordHash: "hash",
        language: "en",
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
    const fiveDaysAgoStr = addCalendarDays(todayStr, -5);
    const yesterdayStr = addCalendarDays(todayStr, -1);

    // 1. Create Bajaji under Owner A with agreement effective 5 days ago
    const createRes = await createVehiclePost(
      makeAuthedRequest("POST", "/api/v1/vehicles", tokenA, {
        type: "BAJAJI",
        plateNumber: "mc  482 dkm",
        nickname: "Bajaji ya Kariakoo",
        status: "ACTIVE",
        openingArrearsBalance: 10000,
        agreement: {
          agreedAmount: 30000,
          frequency: "DAILY",
          restDays: [7],
          effectiveFrom: fiveDaysAgoStr,
          notes: "Initial terms",
        },
      })
    );
    expect(createRes.status).toBe(201);
    const createdBody = await createRes.json();
    const vehicleId = createdBody.vehicle.id as string;
    expect(createdBody.vehicle.plateNumber).toBe("MC 482 DKM");

    // Duplicate plate rejected for Owner A
    const dupRes = await createVehiclePost(
      makeAuthedRequest("POST", "/api/v1/vehicles", tokenA, {
        type: "BAJAJI",
        plateNumber: "MC 482 DKM",
        openingArrearsBalance: 0,
        agreement: {
          agreedAmount: 25000,
          frequency: "DAILY",
          restDays: [],
        },
      })
    );
    expect(dupRes.status).toBe(409);

    // 2. Strict Owner Isolation: Owner B sees 0 vehicles and gets 404 on Owner A's vehicle
    const listB = await listVehiclesGet(
      makeAuthedRequest("GET", "/api/v1/vehicles", tokenB)
    );
    expect((await listB.json()).vehicles).toHaveLength(0);

    const forbiddenGet = await vehicleDetailGet(
      makeAuthedRequest("GET", `/api/v1/vehicles/${vehicleId}`, tokenB),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(forbiddenGet.status).toBe(404);

    // 3. Seed yesterday & today unlogged PENDING obligations and test Garage toggle rule
    await db.dailyObligation.createMany({
      data: [
        {
          vehicleId,
          date: parseDateOnly(yesterdayStr),
          expectedAmount: 30000,
          status: "PENDING",
        },
        {
          vehicleId,
          date: parseDateOnly(todayStr),
          expectedAmount: 30000,
          status: "PENDING",
        },
      ],
    });

    const toggleMaint = await updateVehiclePatch(
      makeAuthedRequest("PATCH", `/api/v1/vehicles/${vehicleId}`, tokenA, {
        status: "MAINTENANCE",
      }),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(toggleMaint.status).toBe(200);

    const obsAfterMaint = await db.dailyObligation.findMany({
      where: { vehicleId },
      orderBy: { date: "asc" },
    });
    // Yesterday's unlogged obligation MUST remain untouched (30000, PENDING)
    expect(obsAfterMaint[0]?.expectedAmount).toBe(30000);
    expect(obsAfterMaint[0]?.status).toBe("PENDING");
    // Today's unlogged obligation switched to INACTIVE_GARAGE (0)
    expect(obsAfterMaint[1]?.expectedAmount).toBe(0);
    expect(obsAfterMaint[1]?.status).toBe("INACTIVE_GARAGE");

    // Reactivate vehicle today
    await updateVehiclePatch(
      makeAuthedRequest("PATCH", `/api/v1/vehicles/${vehicleId}`, tokenA, {
        status: "ACTIVE",
      }),
      { params: Promise.resolve({ id: vehicleId }) }
    );

    // 4. Renegotiate effective-dated agreement starting today (25,000/=)
    const renegRes = await renegotiateAgreementPost(
      makeAuthedRequest(
        "POST",
        `/api/v1/vehicles/${vehicleId}/agreements`,
        tokenA,
        {
          agreedAmount: 25000,
          frequency: "DAILY",
          restDays: [],
          effectiveFrom: todayStr,
          notes: "Reduced rainy season rate",
        }
      ),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(renegRes.status).toBe(201);

    // 5. Crew assignment & archival rules
    // Conductor rejected on BAJAJI
    const badCond = await assignCrewPost(
      makeAuthedRequest("POST", `/api/v1/vehicles/${vehicleId}/crew`, tokenA, {
        role: "CONDUCTOR",
        name: "Musa R",
        phone: "0755111222",
      }),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(badCond.status).toBe(400);
    expect((await badCond.json()).code).toBe(
      "CONDUCTOR_NOT_ALLOWED_FOR_VEHICLE_TYPE"
    );

    // Assign Driver 1
    const d1Res = await assignCrewPost(
      makeAuthedRequest("POST", `/api/v1/vehicles/${vehicleId}/crew`, tokenA, {
        role: "DRIVER",
        name: "Juma K",
        phone: "0755111222",
        startDate: fiveDaysAgoStr,
      }),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(d1Res.status).toBe(201);

    // Replace with Driver 2 -> Driver 1 archived automatically
    const d2Res = await assignCrewPost(
      makeAuthedRequest("POST", `/api/v1/vehicles/${vehicleId}/crew`, tokenA, {
        role: "DRIVER",
        name: "Hassan M",
        phone: "0755333444",
        startDate: todayStr,
      }),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(d2Res.status).toBe(201);
    const d2Body = await d2Res.json();

    // Log a garage repair expense -> does not alter vehicle arrears
    const expRes = await createExpensePost(
      makeAuthedRequest(
        "POST",
        `/api/v1/vehicles/${vehicleId}/expenses`,
        tokenA,
        {
          category: "REPAIR",
          amount: 18000,
          date: todayStr,
          note: "Brake pads",
        }
      ),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(expRes.status).toBe(201);

    const detailRes = await vehicleDetailGet(
      makeAuthedRequest("GET", `/api/v1/vehicles/${vehicleId}`, tokenA),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    const detailJson = await detailRes.json();
    expect(detailJson.vehicle.agreementsHistory).toHaveLength(2);
    expect(detailJson.vehicle.activeAgreement.agreedAmount).toBe(25000);
    expect(detailJson.vehicle.agreementsHistory[1].effectiveTo).toBe(
      yesterdayStr
    );
    expect(detailJson.vehicle.activeCrew).toHaveLength(1);
    expect(detailJson.vehicle.activeCrew[0].person.name).toBe("Hassan M");
    expect(detailJson.vehicle.archivedCrew).toHaveLength(1);
    expect(detailJson.vehicle.archivedCrew[0].person.name).toBe("Juma K");
    // Total arrears = 10,000 opening + all backfilled unlogged past obligations (expense 18,000 is separate!)
    const pastObs = await db.dailyObligation.aggregate({
      where: { vehicleId, date: { lt: parseDateOnly(todayStr) } },
      _sum: { expectedAmount: true },
    });
    expect(detailJson.vehicle.totalArrears).toBe(
      10000 + (pastObs._sum.expectedAmount ?? 0)
    );
    expect(detailJson.vehicle.totalArrears).toBeGreaterThanOrEqual(40000);
    expect(detailJson.vehicle.totalExpenses).toBe(18000);

    // Explicit unassign/archive Driver 2
    const unassignRes = await archiveCrewPatch(
      makeAuthedRequest("PATCH", `/api/v1/vehicles/${vehicleId}/crew`, tokenA, {
        assignmentId: d2Body.assignmentId,
      }),
      { params: Promise.resolve({ id: vehicleId }) }
    );
    expect(unassignRes.status).toBe(200);
  });
});
