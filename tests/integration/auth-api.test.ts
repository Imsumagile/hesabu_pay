import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  createSessionJwt,
  generateOtpCode,
  hashOtpCode,
  OTP_CHALLENGE_COOKIE_NAME,
  RESET_AUTH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { POST as registerPost } from "@/app/api/v1/auth/register/route";
import { POST as requestOtpPost } from "@/app/api/v1/auth/request-otp/route";
import { POST as verifyOtpPost } from "@/app/api/v1/auth/verify-otp/route";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { POST as resetPasswordPost } from "@/app/api/v1/auth/reset-password/route";
import { POST as logoutPost } from "@/app/api/v1/auth/logout/route";
import { GET as sessionGet } from "@/app/api/v1/auth/session/route";
import middleware from "@/middleware";

const TEST_PHONES = [
  "+255710000001",
  "+255710000002",
  "+255710000003",
  "+255710000004",
  "+255710000005",
];

function extractCookieValue(response: Response, cookieName: string): string | null {
  const setCookieHeaders = response.headers.getSetCookie?.() ?? [];
  for (const header of setCookieHeaders) {
    const [pair] = header.split(";");
    const eqIdx = pair.indexOf("=");
    if (eqIdx > 0) {
      const name = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      if (name === cookieName) {
        return decodeURIComponent(val);
      }
    }
  }
  return null;
}

function makePostRequest(
  path: string,
  body: unknown,
  cookies: Record<string, string> = {}
): NextRequest {
  const cookieHeader = Object.entries(cookies)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("; ");

  return new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "content-type": "application/json",
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
    },
    body: JSON.stringify(body),
  });
}

function makeGetRequest(
  path: string,
  cookies: Record<string, string> = {}
): NextRequest {
  const cookieHeader = Object.entries(cookies)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("; ");

  return new NextRequest(`http://localhost:3000${path}`, {
    method: "GET",
    headers: {
      host: "localhost:3000",
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
    },
  });
}

async function cleanupTestPhones() {
  await db.passwordResetToken.deleteMany({
    where: { phone: { in: TEST_PHONES } },
  });
  await db.otpCode.deleteMany({
    where: { phone: { in: TEST_PHONES } },
  });
  await db.pendingRegistration.deleteMany({
    where: { phone: { in: TEST_PHONES } },
  });
  await db.owner.deleteMany({
    where: { phone: { in: TEST_PHONES } },
  });
  await db.authRateLimitEvent.deleteMany({
    where: {
      OR: [
        ...TEST_PHONES.map((p) => ({ bucket: `otp_req:${p}` })),
        ...TEST_PHONES.map((p) => ({ bucket: `login_phone:${p}` })),
        { bucket: "login_ip:127.0.0.1" },
      ],
    },
  });
}

describe("Auth API & Database Integration Suite", () => {
  beforeEach(async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "development";
    process.env.OTP_DEV_DISPLAY = "true";
    await cleanupTestPhones();
  });

  afterAll(async () => {
    await cleanupTestPhones();
    await db.$disconnect();
  });

  it("completes registration only after OTP verification, blocks duplicate phone, and prevents OTP replay", async () => {
    const regRes = await registerPost(
      makePostRequest("/api/v1/auth/register", {
        name: "Mzee Juma",
        phone: "0710 000 001",
        password: "StrongPassword#2026",
        confirmPassword: "StrongPassword#2026",
        language: "sw",
        pdpaConsent: true,
      })
    );
    expect(regRes.status).toBe(200);
    const regBody = await regRes.json();
    expect(regBody.ok).toBe(true);
    expect(regBody.devOtp).toMatch(/^[A-Z2-9]{6}$/);

    // Permanent Owner must NOT exist before OTP verification
    const prematureOwner = await db.owner.findUnique({
      where: { phone: "+255710000001" },
    });
    expect(prematureOwner).toBeNull();

    const otpChallengeCookie = extractCookieValue(
      regRes,
      OTP_CHALLENGE_COOKIE_NAME
    );
    expect(otpChallengeCookie).toBeTruthy();

    // Verify OTP -> creates Owner + session
    const verifyRes = await verifyOtpPost(
      makePostRequest(
        "/api/v1/auth/verify-otp",
        { code: regBody.devOtp, flow: "register" },
        { [OTP_CHALLENGE_COOKIE_NAME]: otpChallengeCookie! }
      )
    );
    expect(verifyRes.status).toBe(200);
    const verifyBody = await verifyRes.json();
    expect(verifyBody.ok).toBe(true);
    expect(verifyBody.redirectTo).toBe("/app");

    const sessionToken = extractCookieValue(verifyRes, SESSION_COOKIE_NAME);
    expect(sessionToken).toBeTruthy();

    // Pending registration cleaned up, Owner exists
    const pendingAfter = await db.pendingRegistration.findUnique({
      where: { phone: "+255710000001" },
    });
    expect(pendingAfter).toBeNull();

    const createdOwner = await db.owner.findUnique({
      where: { phone: "+255710000001" },
    });
    expect(createdOwner).not.toBeNull();
    expect(createdOwner?.passwordHash?.startsWith("$argon2id$")).toBe(true);

    // Replaying the same OTP fails
    const replayRes = await verifyOtpPost(
      makePostRequest(
        "/api/v1/auth/verify-otp",
        { code: regBody.devOtp, flow: "register" },
        { [OTP_CHALLENGE_COOKIE_NAME]: otpChallengeCookie! }
      )
    );
    expect(replayRes.status).toBe(400);

    // Duplicate registration for registered phone rejected with 409
    const dupRes = await registerPost(
      makePostRequest("/api/v1/auth/register", {
        name: "Another Name",
        phone: "+255710000001",
        password: "StrongPassword#2026",
        confirmPassword: "StrongPassword#2026",
        language: "sw",
        pdpaConsent: true,
      })
    );
    expect(dupRes.status).toBe(409);
    const dupBody = await dupRes.json();
    expect(dupBody.code).toBe("PHONE_ALREADY_REGISTERED");
  });

  it("enforces OTP 5-attempt lockout, expired OTP rejection, and 3-per-15m OTP request rate limit", async () => {
    // Request 1: register
    const r1 = await registerPost(
      makePostRequest("/api/v1/auth/register", {
        name: "Tajiri Ally",
        phone: "0710000002",
        password: "FleetPassword!99",
        confirmPassword: "FleetPassword!99",
        language: "en",
        pdpaConsent: true,
      })
    );
    const r1Body = await r1.json();
    const ctx1 = extractCookieValue(r1, OTP_CHALLENGE_COOKIE_NAME)!;

    // 5 wrong OTP guesses lock out the code
    for (let i = 1; i <= 4; i++) {
      const bad = await verifyOtpPost(
        makePostRequest(
          "/api/v1/auth/verify-otp",
          { code: "ZZZZZZ", flow: "register" },
          { [OTP_CHALLENGE_COOKIE_NAME]: ctx1 }
        )
      );
      expect(bad.status).toBe(400);
      const badJson = await bad.json();
      expect(badJson.code).toBe("INVALID_OTP_CODE");
      expect(badJson.remainingAttempts).toBe(5 - i);
    }

    const fifth = await verifyOtpPost(
      makePostRequest(
        "/api/v1/auth/verify-otp",
        { code: "ZZZZZZ", flow: "register" },
        { [OTP_CHALLENGE_COOKIE_NAME]: ctx1 }
      )
    );
    expect(fifth.status).toBe(429);
    expect((await fifth.json()).code).toBe("OTP_MAX_ATTEMPTS_EXCEEDED");

    // Even submitting the original valid OTP now fails because attempts == 5
    const sixthValid = await verifyOtpPost(
      makePostRequest(
        "/api/v1/auth/verify-otp",
        { code: r1Body.devOtp, flow: "register" },
        { [OTP_CHALLENGE_COOKIE_NAME]: ctx1 }
      )
    );
    expect(sixthValid.status).toBe(429);

    // Request 2 & Request 3 succeed (total 3 in 15m)
    const r2 = await requestOtpPost(
      makePostRequest(
        "/api/v1/auth/request-otp",
        { flow: "register" },
        { [OTP_CHALLENGE_COOKIE_NAME]: ctx1 }
      )
    );
    expect(r2.status).toBe(200);
    const ctx2 = extractCookieValue(r2, OTP_CHALLENGE_COOKIE_NAME)!;

    const r3 = await requestOtpPost(
      makePostRequest(
        "/api/v1/auth/request-otp",
        { flow: "register" },
        { [OTP_CHALLENGE_COOKIE_NAME]: ctx2 }
      )
    );
    expect(r3.status).toBe(200);
    const r3Body = await r3.json();
    const ctx3 = extractCookieValue(r3, OTP_CHALLENGE_COOKIE_NAME)!;

    // Request 4 within 15 minutes is rate-limited (429)
    const r4 = await requestOtpPost(
      makePostRequest(
        "/api/v1/auth/request-otp",
        { flow: "register" },
        { [OTP_CHALLENGE_COOKIE_NAME]: ctx3 }
      )
    );
    expect(r4.status).toBe(429);
    expect((await r4.json()).code).toBe("OTP_RATE_LIMITED");

    // Expire the active OTP in DB and confirm expired OTP is rejected
    await db.otpCode.updateMany({
      where: { phone: "+255710000002" },
      data: { expiresAt: new Date(Date.now() - 5000) },
    });

    const expRes = await verifyOtpPost(
      makePostRequest(
        "/api/v1/auth/verify-otp",
        { code: r3Body.devOtp, flow: "register" },
        { [OTP_CHALLENGE_COOKIE_NAME]: ctx3 }
      )
    );
    expect(expRes.status).toBe(400);
    expect((await expRes.json()).code).toBe("OTP_EXPIRED");
  });

  it("handles phone+password login without OTP, generic errors, password recovery, session invalidation, logout, and route protection", async () => {
    // Register & verify owner on +255710000003
    const reg = await registerPost(
      makePostRequest("/api/v1/auth/register", {
        name: "Mama Neema",
        phone: "0710000003",
        password: "InitialPassword#1",
        confirmPassword: "InitialPassword#1",
        language: "sw",
        pdpaConsent: true,
      })
    );
    const regJson = await reg.json();
    const regCtx = extractCookieValue(reg, OTP_CHALLENGE_COOKIE_NAME)!;
    await verifyOtpPost(
      makePostRequest(
        "/api/v1/auth/verify-otp",
        { code: regJson.devOtp, flow: "register" },
        { [OTP_CHALLENGE_COOKIE_NAME]: regCtx }
      )
    );

    const otpCountBeforeLogin = await db.otpCode.count({
      where: { phone: "+255710000003" },
    });

    // Wrong password & unknown phone return identical 401 INVALID_CREDENTIALS
    const badPassRes = await loginPost(
      makePostRequest("/api/v1/auth/login", {
        phone: "0710000003",
        password: "WrongPassword#1",
      })
    );
    expect(badPassRes.status).toBe(401);
    const badPassBody = await badPassRes.json();

    const unknownPhoneRes = await loginPost(
      makePostRequest("/api/v1/auth/login", {
        phone: "0710000004",
        password: "InitialPassword#1",
      })
    );
    expect(unknownPhoneRes.status).toBe(401);
    const unknownPhoneBody = await unknownPhoneRes.json();
    expect(badPassBody).toEqual(unknownPhoneBody);

    // Valid password login succeeds WITHOUT creating any OTP
    const loginRes = await loginPost(
      makePostRequest("/api/v1/auth/login", {
        phone: "+255710000003",
        password: "InitialPassword#1",
      })
    );
    expect(loginRes.status).toBe(200);
    const otpCountAfterLogin = await db.otpCode.count({
      where: { phone: "+255710000003" },
    });
    expect(otpCountAfterLogin).toBe(otpCountBeforeLogin);

    const oldSessionCookie = extractCookieValue(loginRes, SESSION_COOKIE_NAME)!;
    expect(oldSessionCookie).toBeTruthy();

    // Session endpoint returns authenticated owner
    const sessOk = await sessionGet(
      makeGetRequest("/api/v1/auth/session", {
        [SESSION_COOKIE_NAME]: oldSessionCookie,
      })
    );
    expect(sessOk.status).toBe(200);
    expect((await sessOk.json()).authenticated).toBe(true);

    // Forgot password recovery on an UNREGISTERED phone returns 404 PHONE_NOT_REGISTERED
    const unregRecReq = await requestOtpPost(
      makePostRequest("/api/v1/auth/request-otp", {
        phone: "0710000004",
        flow: "recovery",
        locale: "en",
      })
    );
    expect(unregRecReq.status).toBe(404);
    const unregRecJson = await unregRecReq.json();
    expect(unregRecJson.ok).toBe(false);
    expect(unregRecJson.code).toBe("PHONE_NOT_REGISTERED");
    expect(unregRecJson.message).toContain("not found");
    expect(
      extractCookieValue(unregRecReq, OTP_CHALLENGE_COOKIE_NAME)
    ).toBeNull();

    // Forgot password recovery flow for registered phone
    const recReq = await requestOtpPost(
      makePostRequest("/api/v1/auth/request-otp", {
        phone: "0710000003",
        flow: "recovery",
        locale: "sw",
      })
    );
    expect(recReq.status).toBe(200);
    const recJson = await recReq.json();
    const recCtx = extractCookieValue(recReq, OTP_CHALLENGE_COOKIE_NAME)!;

    // Invalid recovery OTP rejected
    const badRecVerify = await verifyOtpPost(
      makePostRequest(
        "/api/v1/auth/verify-otp",
        { code: "234567", flow: "recovery" },
        { [OTP_CHALLENGE_COOKIE_NAME]: recCtx }
      )
    );
    expect(badRecVerify.status).toBe(400);

    // Valid recovery OTP issues HTTP-only reset cookie
    const goodRecVerify = await verifyOtpPost(
      makePostRequest(
        "/api/v1/auth/verify-otp",
        { code: recJson.devOtp, flow: "recovery" },
        { [OTP_CHALLENGE_COOKIE_NAME]: recCtx }
      )
    );
    expect(goodRecVerify.status).toBe(200);
    const resetCookie = extractCookieValue(
      goodRecVerify,
      RESET_AUTH_COOKIE_NAME
    )!;
    expect(resetCookie).toBeTruthy();

    // Reset password -> increments sessionVersion & invalidates old session
    const resetRes = await resetPasswordPost(
      makePostRequest(
        "/api/v1/auth/reset-password",
        {
          password: "UpdatedPassword#2",
          confirmPassword: "UpdatedPassword#2",
        },
        { [RESET_AUTH_COOKIE_NAME]: resetCookie }
      )
    );
    expect(resetRes.status).toBe(200);

    // Reusing reset cookie a second time is rejected
    const reuseResetRes = await resetPasswordPost(
      makePostRequest(
        "/api/v1/auth/reset-password",
        {
          password: "AnotherPassword#3",
          confirmPassword: "AnotherPassword#3",
        },
        { [RESET_AUTH_COOKIE_NAME]: resetCookie }
      )
    );
    expect(reuseResetRes.status).toBe(401);

    // Old JWT session is now INVALIDATED because sessionVersion incremented!
    const sessRevoked = await sessionGet(
      makeGetRequest("/api/v1/auth/session", {
        [SESSION_COOKIE_NAME]: oldSessionCookie,
      })
    );
    expect(sessRevoked.status).toBe(401);

    // Old password rejected, new password succeeds
    const oldLogin = await loginPost(
      makePostRequest("/api/v1/auth/login", {
        phone: "0710000003",
        password: "InitialPassword#1",
      })
    );
    expect(oldLogin.status).toBe(401);

    const newLogin = await loginPost(
      makePostRequest("/api/v1/auth/login", {
        phone: "0710000003",
        password: "UpdatedPassword#2",
      })
    );
    expect(newLogin.status).toBe(200);
    const newSessionCookie = extractCookieValue(newLogin, SESSION_COOKIE_NAME)!;

    // Logout clears session cookie
    const logoutRes = await logoutPost(
      makePostRequest("/api/v1/auth/logout", {}, {
        [SESSION_COOKIE_NAME]: newSessionCookie,
      })
    );
    expect(logoutRes.status).toBe(200);
    expect(extractCookieValue(logoutRes, SESSION_COOKIE_NAME)).toBe("");

    // Protected route middleware checks
    const unauthDash = await middleware(makeGetRequest("/app"));
    expect(unauthDash.status).toBe(307);
    expect(unauthDash.headers.get("location")).toContain("/login");

    const unauthEnDash = await middleware(makeGetRequest("/en/app"));
    expect(unauthEnDash.status).toBe(307);
    expect(unauthEnDash.headers.get("location")).toContain("/en/login");

    // Expired JWT redirects with ?reason=expired
    const expiredJwt = await createSessionJwt({
      ownerId: "any",
      sessionVersion: 1,
      nowSeconds: Math.floor(Date.now() / 1000) - 4000,
    });
    const expiredDash = await middleware(
      makeGetRequest("/app", { [SESSION_COOKIE_NAME]: expiredJwt.token })
    );
    expect(expiredDash.status).toBe(307);
    expect(expiredDash.headers.get("location")).toContain(
      "/login?reason=expired"
    );
  });

  it("rejects expired recovery OTP and suppresses devOtp in production mode", async () => {
    // Create owner & expired recovery OTP
    const owner = await db.owner.create({
      data: {
        name: "Prod Check Owner",
        phone: "+255710000005",
        passwordHash: null,
        language: "sw",
        pdpaConsentAt: new Date(),
      },
    });
    expect(owner.id).toBeTruthy();

    const code = generateOtpCode();
    await db.otpCode.create({
      data: {
        phone: "+255710000005",
        purpose: "PASSWORD_RESET",
        codeHash: hashOtpCode({
          phone: "+255710000005",
          purpose: "PASSWORD_RESET",
          code,
        }),
        expiresAt: new Date(Date.now() - 10_000),
      },
    });

    const expVerify = await verifyOtpPost(
      makePostRequest("/api/v1/auth/verify-otp", {
        phone: "+255710000005",
        flow: "recovery",
        code,
      })
    );
    expect(expVerify.status).toBe(400);
    expect((await expVerify.json()).code).toBe("OTP_EXPIRED");

    // In production, devOtp is NEVER exposed in API responses
    const prevEnv = process.env.NODE_ENV;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      process.env.OTP_DEV_DISPLAY = "true";

      const prodRec = await requestOtpPost(
        makePostRequest("/api/v1/auth/request-otp", {
          phone: "+255710000005",
          flow: "recovery",
        })
      );
      expect(prodRec.status).toBe(200);
      const prodBody = await prodRec.json();
      expect(prodBody.devOtp).toBeUndefined();
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    }
  });
});
