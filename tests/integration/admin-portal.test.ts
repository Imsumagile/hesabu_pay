import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { SESSION_COOKIE_NAME } from "@/lib/auth/config";
import { createSessionJwt } from "@/lib/auth/jwt";
import { validateSessionTokenWithDb } from "@/lib/auth/session";
import {
  ADMIN_SESSION_COOKIE_NAME,
} from "@/lib/admin/config";
import { verifyAdminSessionJwt } from "@/lib/admin/jwt";
import { validateAdminSessionTokenWithDb } from "@/lib/admin/session";
import { POST as adminLoginPost } from "@/app/api/v1/administrator/auth/login/route";
import { POST as adminLogoutPost } from "@/app/api/v1/administrator/auth/logout/route";
import { POST as adminChangePasswordPost } from "@/app/api/v1/administrator/auth/change-password/route";
import { GET as adminOverviewGet } from "@/app/api/v1/administrator/overview/route";
import { GET as adminCustomersGet } from "@/app/api/v1/administrator/customers/route";
import { GET as adminCustomerDetailGet } from "@/app/api/v1/administrator/customers/[id]/route";
import { POST as suspendCustomerPost } from "@/app/api/v1/administrator/customers/[id]/suspend/route";
import { POST as reactivateCustomerPost } from "@/app/api/v1/administrator/customers/[id]/reactivate/route";
import { GET as adminVehiclesGet } from "@/app/api/v1/administrator/vehicles/route";
import { GET as adminAnalyticsGet } from "@/app/api/v1/administrator/analytics/route";
import { GET as adminNotificationsGet } from "@/app/api/v1/administrator/notifications/route";
import { GET as adminSystemGet } from "@/app/api/v1/administrator/system/route";
import { GET as adminAuditLogsGet } from "@/app/api/v1/administrator/audit-logs/route";
import { POST as ownerLoginPost } from "@/app/api/v1/auth/login/route";
import { POST as cronGeneratePost } from "@/app/api/v1/cron/generate-obligations/route";
import middleware from "@/middleware";

const TEST_ADMIN_EMAIL = "superadmin.test@hesabupay.co.tz";
const TEST_READONLY_EMAIL = "readonly.test@hesabupay.co.tz";
const TEST_OWNER_PHONE = "+255748880001";

function buildReq(
  url: string,
  opts: {
    method?: string;
    body?: unknown;
    cookies?: Record<string, string>;
    headers?: Record<string, string>;
  } = {}
): NextRequest {
  const headers = new Headers({
    origin: "http://localhost:3000",
    host: "localhost:3000",
    ...(opts.body ? { "content-type": "application/json" } : {}),
    ...(opts.headers ?? {}),
  });

  if (opts.cookies) {
    const cookieStr = Object.entries(opts.cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
    if (cookieStr) headers.set("cookie", cookieStr);
  }

  return new NextRequest(url, {
    method: opts.method ?? "GET",
    headers,
    ...(opts.body ? { body: JSON.stringify(opts.body) } : {}),
  });
}

function extractCookieValue(res: Response, name: string): string | undefined {
  const setCookie = res.headers.get("set-cookie") ?? "";
  const match = setCookie.match(new RegExp(`${name}=([^;]+)`));
  return match?.[1];
}

async function cleanupAdminTestData() {
  await db.adminAuditLog.deleteMany({
    where: {
      adminEmail: { in: [TEST_ADMIN_EMAIL, TEST_READONLY_EMAIL, "unknown.admin@hesabupay.co.tz"] },
    },
  });
  await db.authRateLimitEvent.deleteMany({
    where: {
      bucket: {
        in: [
          `admin_login_email:${TEST_ADMIN_EMAIL}`,
          `admin_login_email:${TEST_READONLY_EMAIL}`,
          "admin_login_ip:127.0.0.1",
          `login_phone:${TEST_OWNER_PHONE}`,
          "login_ip:127.0.0.1",
        ],
      },
    },
  });
  await db.adminUser.deleteMany({
    where: { email: { in: [TEST_ADMIN_EMAIL, TEST_READONLY_EMAIL] } },
  });

  const ownerScope = { vehicle: { owner: { phone: TEST_OWNER_PHONE } } };
  await db.adjustment.deleteMany({ where: { payment: ownerScope } });
  await db.notification.deleteMany({ where: { owner: { phone: TEST_OWNER_PHONE } } });
  await db.payment.deleteMany({ where: ownerScope });
  await db.expense.deleteMany({ where: ownerScope });
  await db.dailyObligation.deleteMany({ where: ownerScope });
  await db.assignment.deleteMany({ where: ownerScope });
  await db.agreement.deleteMany({ where: ownerScope });
  await db.person.deleteMany({ where: { owner: { phone: TEST_OWNER_PHONE } } });
  await db.vehicle.deleteMany({ where: { owner: { phone: TEST_OWNER_PHONE } } });
  await db.owner.deleteMany({ where: { phone: TEST_OWNER_PHONE } });
}

describe("Administrator Portal — Security, Isolation, Management & Monitoring", () => {
  beforeEach(async () => {
    await cleanupAdminTestData();
  });

  afterAll(async () => {
    await cleanupAdminTestData();
    await db.$disconnect();
  });

  it("enforces admin auth, session separation, rate limiting, password change revocation, and RBAC", async () => {
    const adminHash = await hashPassword("AdminPass#2026");
    const ownerHash = await hashPassword("OwnerPass#2026");

    await db.adminUser.create({
      data: {
        email: TEST_ADMIN_EMAIL,
        name: "Test Super Admin",
        passwordHash: adminHash,
        role: "SUPER_ADMIN",
        isActive: true,
      },
    });
    await db.adminUser.create({
      data: {
        email: TEST_READONLY_EMAIL,
        name: "Test ReadOnly Admin",
        passwordHash: adminHash,
        role: "READ_ONLY_ADMIN",
        isActive: true,
      },
    });
    const owner = await db.owner.create({
      data: {
        name: "Regular Tajiri",
        phone: TEST_OWNER_PHONE,
        passwordHash: ownerHash,
        language: "sw",
        pdpaConsentAt: new Date(),
      },
    });

    // 1. Unauthenticated API access rejected
    const unauthRes = await adminOverviewGet(
      buildReq("http://localhost:3000/api/v1/administrator/overview")
    );
    expect(unauthRes.status).toBe(401);

    // 2. Customer session JWT cannot authenticate admin API or middleware
    const ownerJwt = await createSessionJwt({
      ownerId: owner.id,
      sessionVersion: 0,
    });
    const spoofedRes = await adminOverviewGet(
      buildReq("http://localhost:3000/api/v1/administrator/overview", {
        cookies: {
          [SESSION_COOKIE_NAME]: ownerJwt.token,
          [ADMIN_SESSION_COOKIE_NAME]: ownerJwt.token,
        },
      })
    );
    expect(spoofedRes.status).toBe(401);

    const mwRedirect = await middleware(
      buildReq("http://localhost:3000/administrator", {
        cookies: { [SESSION_COOKIE_NAME]: ownerJwt.token },
      })
    );
    expect(mwRedirect.status).toBe(307);
    expect(mwRedirect.headers.get("location")).toContain("/administrator/login");

    // 3. Invalid admin login returns 401 and triggers rate limiting after 5 attempts
    for (let i = 0; i < 5; i++) {
      const badRes = await adminLoginPost(
        buildReq("http://localhost:3000/api/v1/administrator/auth/login", {
          method: "POST",
          body: { email: TEST_ADMIN_EMAIL, password: "WrongPassword!" },
        })
      );
      expect(badRes.status).toBe(401);
    }
    const limitedRes = await adminLoginPost(
      buildReq("http://localhost:3000/api/v1/administrator/auth/login", {
        method: "POST",
        body: { email: TEST_ADMIN_EMAIL, password: "AdminPass#2026" },
      })
    );
    expect(limitedRes.status).toBe(429);

    // Clear rate limit and perform valid login
    await db.authRateLimitEvent.deleteMany({
      where: { bucket: `admin_login_email:${TEST_ADMIN_EMAIL}` },
    });

    const loginRes = await adminLoginPost(
      buildReq("http://localhost:3000/api/v1/administrator/auth/login", {
        method: "POST",
        body: { email: TEST_ADMIN_EMAIL, password: "AdminPass#2026" },
      })
    );
    expect(loginRes.status).toBe(200);
    const adminToken = extractCookieValue(loginRes, ADMIN_SESSION_COOKIE_NAME);
    expect(adminToken).toBeTruthy();

    // 4. Verify session expiry enforcement (>1h fails)
    const futureDate = new Date(Date.now() + 3700 * 1000);
    expect(await verifyAdminSessionJwt(adminToken!, futureDate)).toBeNull();

    // 5. Change password increments sessionVersion and invalidates old token
    const pwRes = await adminChangePasswordPost(
      buildReq("http://localhost:3000/api/v1/administrator/auth/change-password", {
        method: "POST",
        cookies: { [ADMIN_SESSION_COOKIE_NAME]: adminToken! },
        body: {
          currentPassword: "AdminPass#2026",
          newPassword: "NewAdminPass#2026",
          confirmNewPassword: "NewAdminPass#2026",
        },
      })
    );
    expect(pwRes.status).toBe(200);
    const rotatedToken = extractCookieValue(pwRes, ADMIN_SESSION_COOKIE_NAME);
    expect(rotatedToken).toBeTruthy();
    expect(await validateAdminSessionTokenWithDb(adminToken)).toBeNull();
    expect(await validateAdminSessionTokenWithDb(rotatedToken)).not.toBeNull();

    // 6. READ_ONLY_ADMIN cannot suspend a customer (403)
    const roLogin = await adminLoginPost(
      buildReq("http://localhost:3000/api/v1/administrator/auth/login", {
        method: "POST",
        body: { email: TEST_READONLY_EMAIL, password: "AdminPass#2026" },
      })
    );
    const roToken = extractCookieValue(roLogin, ADMIN_SESSION_COOKIE_NAME)!;
    const forbiddenRes = await suspendCustomerPost(
      buildReq(`http://localhost:3000/api/v1/administrator/customers/${owner.id}/suspend`, {
        method: "POST",
        cookies: { [ADMIN_SESSION_COOKIE_NAME]: roToken },
        body: { reason: "Unauthorized attempt test" },
      }),
      { params: Promise.resolve({ id: owner.id }) }
    );
    expect(forbiddenRes.status).toBe(403);

    // 7. Logout clears cookie and logs event
    const logoutRes = await adminLogoutPost(
      buildReq("http://localhost:3000/api/v1/administrator/auth/logout", {
        method: "POST",
        cookies: { [ADMIN_SESSION_COOKIE_NAME]: rotatedToken! },
      })
    );
    expect(logoutRes.status).toBe(200);
  }, 120000);

  it("manages customers, suspends/reactivates safely, and serves accurate monitoring & audit endpoints", async () => {
    const adminHash = await hashPassword("AdminPass#2026");
    const ownerHash = await hashPassword("OwnerPass#2026");

    await db.adminUser.create({
      data: {
        email: TEST_ADMIN_EMAIL,
        name: "Ops Super Admin",
        passwordHash: adminHash,
        role: "SUPER_ADMIN",
        isActive: true,
      },
    });

    const owner = await db.owner.create({
      data: {
        name: "Mussa Tajiri",
        phone: TEST_OWNER_PHONE,
        passwordHash: ownerHash,
        language: "sw",
        pdpaConsentAt: new Date(),
        lastActivityAt: new Date(),
      },
    });

    const vehicle = await db.vehicle.create({
      data: {
        ownerId: owner.id,
        type: "BODA",
        plateNumber: "T999ADM",
        status: "ACTIVE",
      },
    });

    await db.notification.create({
      data: {
        type: "CREW_RECEIPT",
        ownerId: owner.id,
        recipientPhone: "+255712345678",
        message: "Secret receipt body with OTP 123456",
        idempotencyKey: `adm_notif_${Date.now()}`,
        status: "FAILED",
        attempts: 2,
        lastError: "postgres://user:pass@host/db connection failed",
      },
    });

    const loginRes = await adminLoginPost(
      buildReq("http://localhost:3000/api/v1/administrator/auth/login", {
        method: "POST",
        body: { email: TEST_ADMIN_EMAIL, password: "AdminPass#2026" },
      })
    );
    const adminToken = extractCookieValue(loginRes, ADMIN_SESSION_COOKIE_NAME)!;
    const cookies = { [ADMIN_SESSION_COOKIE_NAME]: adminToken };

    // Overview, Customers, Detail, Vehicles, Analytics, Notifications, System
    const [ovRes, custListRes, custDetRes, vehRes, anaRes, notifRes] =
      await Promise.all([
        adminOverviewGet(buildReq("http://localhost:3000/api/v1/administrator/overview", { cookies })),
        adminCustomersGet(buildReq("http://localhost:3000/api/v1/administrator/customers?search=Mussa", { cookies })),
        adminCustomerDetailGet(
          buildReq(`http://localhost:3000/api/v1/administrator/customers/${owner.id}`, { cookies }),
          { params: Promise.resolve({ id: owner.id }) }
        ),
        adminVehiclesGet(buildReq("http://localhost:3000/api/v1/administrator/vehicles?category=BODA", { cookies })),
        adminAnalyticsGet(buildReq("http://localhost:3000/api/v1/administrator/analytics?days=30", { cookies })),
        adminNotificationsGet(buildReq("http://localhost:3000/api/v1/administrator/notifications", { cookies })),
      ]);

    expect(ovRes.status).toBe(200);
    expect(custListRes.status).toBe(200);
    const custListJson = await custListRes.json();
    expect(custListJson.data.items[0].maskedPhone).toBe("+255748***001");
    expect(custListJson.data.items[0].vehicleCount).toBe(1);

    const custDetJson = await custDetRes.json();
    expect(custDetJson.data.subscription.implemented).toBe(false);
    expect(JSON.stringify(custDetJson)).not.toContain("passwordHash");

    expect(vehRes.status).toBe(200);
    expect(anaRes.status).toBe(200);

    const notifJson = await notifRes.json();
    expect(notifJson.data.items[0].maskedRecipient).toBe("+255712***678");
    expect(notifJson.data.items[0].sanitizedError).toContain("[REDACTED_DB_URL]");
    expect(JSON.stringify(notifJson)).not.toContain("Secret receipt body");

    // Issue customer JWT before suspending
    const ownerJwt = await createSessionJwt({
      ownerId: owner.id,
      sessionVersion: 0,
    });
    expect(await validateSessionTokenWithDb(ownerJwt.token)).not.toBeNull();

    // Suspend customer
    const suspendRes = await suspendCustomerPost(
      buildReq(`http://localhost:3000/api/v1/administrator/customers/${owner.id}/suspend`, {
        method: "POST",
        cookies,
        body: { reason: "Compliance review hold" },
      }),
      { params: Promise.resolve({ id: owner.id }) }
    );
    expect(suspendRes.status).toBe(200);

    // Existing customer session revoked & new login blocked
    expect(await validateSessionTokenWithDb(ownerJwt.token)).toBeNull();
    const blockedOwnerLogin = await ownerLoginPost(
      buildReq("http://localhost:3000/api/v1/auth/login", {
        method: "POST",
        body: { phone: TEST_OWNER_PHONE, password: "OwnerPass#2026" },
      })
    );
    expect(blockedOwnerLogin.status).toBe(403);

    // Vehicle preserved untouched
    expect(
      await db.vehicle.findUnique({ where: { id: vehicle.id } })
    ).not.toBeNull();

    // Reactivate customer & restore access
    const reactivateRes = await reactivateCustomerPost(
      buildReq(`http://localhost:3000/api/v1/administrator/customers/${owner.id}/reactivate`, {
        method: "POST",
        cookies,
        body: { reason: "Compliance review cleared" },
      }),
      { params: Promise.resolve({ id: owner.id }) }
    );
    expect(reactivateRes.status).toBe(200);

    const restoredOwnerLogin = await ownerLoginPost(
      buildReq("http://localhost:3000/api/v1/auth/login", {
        method: "POST",
        body: { phone: TEST_OWNER_PHONE, password: "OwnerPass#2026" },
      })
    );
    expect(restoredOwnerLogin.status).toBe(200);

    // Trigger cron job and check System Health + Audit Logs
    process.env.CRON_SECRET = "test-cron-secret-1234567890";
    const cronRes = await cronGeneratePost(
      buildReq("http://localhost:3000/api/v1/cron/generate-obligations", {
        method: "POST",
        headers: { authorization: "Bearer test-cron-secret-1234567890" },
      })
    );
    expect(cronRes.status).toBe(200);

    const sysRes = await adminSystemGet(
      buildReq("http://localhost:3000/api/v1/administrator/system", { cookies })
    );
    expect(sysRes.status).toBe(200);
    const sysJson = await sysRes.json();
    expect(sysJson.data.database.connected).toBe(true);
    const genJob = sysJson.data.jobs.find(
      (j: { jobName: string }) => j.jobName === "generate-obligations"
    );
    expect(genJob.status).toBe("SUCCESS");

    const auditRes = await adminAuditLogsGet(
      buildReq("http://localhost:3000/api/v1/administrator/audit-logs?action=CUSTOMER_SUSPENDED", { cookies })
    );
    expect(auditRes.status).toBe(200);
    const auditJson = await auditRes.json();
    expect(auditJson.data.items.length).toBeGreaterThanOrEqual(1);
    expect(auditJson.data.items[0].previousStatus).toBe("ACTIVE");
    expect(auditJson.data.items[0].newStatus).toBe("SUSPENDED");
  }, 120000);
});
