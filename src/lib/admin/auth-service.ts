import { db } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { recordAdminAuditLog } from "./audit";
import {
  type AdminRoleType,
  getAdminLoginRateLimitConfig,
} from "./config";
import { createAdminSessionJwt } from "./jwt";

export type AdminAuthResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code:
        | "INVALID_CREDENTIALS"
        | "ADMIN_LOGIN_RATE_LIMITED"
        | "INVALID_CURRENT_PASSWORD"
        | "ADMIN_NOT_FOUND";
      status: number;
      retryAfterSeconds?: number;
    };

export function normalizeAdminEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function checkAdminLoginRateLimit(params: {
  email: string;
  ipAddress: string;
  now: Date;
}): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const { maxAttempts, windowMs } = getAdminLoginRateLimitConfig();
  const windowStart = new Date(params.now.getTime() - windowMs);

  const [emailCount, ipCount] = await Promise.all([
    db.authRateLimitEvent.count({
      where: {
        bucket: `admin_login_email:${params.email}`,
        createdAt: { gte: windowStart },
      },
    }),
    db.authRateLimitEvent.count({
      where: {
        bucket: `admin_login_ip:${params.ipAddress}`,
        createdAt: { gte: windowStart },
      },
    }),
  ]);

  if (emailCount >= maxAttempts || ipCount >= maxAttempts * 3) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  return { allowed: true };
}

export async function loginAdminWithPassword(params: {
  email: string;
  password: string;
  ipAddress: string;
  now?: Date;
}): Promise<
  AdminAuthResult<{
    admin: {
      id: string;
      email: string;
      name: string;
      role: AdminRoleType;
      sessionVersion: number;
    };
    sessionToken: string;
  }>
> {
  const now = params.now ?? new Date();
  const normalizedEmail = normalizeAdminEmail(params.email);

  const rateLimit = await checkAdminLoginRateLimit({
    email: normalizedEmail,
    ipAddress: params.ipAddress,
    now,
  });

  if (!rateLimit.allowed) {
    await recordAdminAuditLog({
      adminEmail: normalizedEmail,
      action: "ADMIN_LOGIN_FAILED",
      targetType: "ADMIN_USER",
      outcome: "FAILURE",
      reason: "RATE_LIMITED",
      metadata: { ipAddress: params.ipAddress },
    });

    return {
      ok: false,
      code: "ADMIN_LOGIN_RATE_LIMITED",
      status: 429,
      retryAfterSeconds: rateLimit.retryAfterSeconds,
    };
  }

  const admin = await db.adminUser.findUnique({
    where: { email: normalizedEmail },
    select: {
      id: true,
      email: true,
      name: true,
      passwordHash: true,
      role: true,
      isActive: true,
      sessionVersion: true,
    },
  });

  const passwordValid = await verifyPassword(
    admin?.passwordHash,
    params.password
  );

  if (!admin || !admin.isActive || !passwordValid) {
    await Promise.all([
      db.authRateLimitEvent.createMany({
        data: [
          { bucket: `admin_login_email:${normalizedEmail}`, createdAt: now },
          { bucket: `admin_login_ip:${params.ipAddress}`, createdAt: now },
        ],
      }),
      recordAdminAuditLog({
        adminId: admin?.id ?? null,
        adminEmail: normalizedEmail,
        action: "ADMIN_LOGIN_FAILED",
        targetType: "ADMIN_USER",
        targetId: admin?.id ?? null,
        outcome: "FAILURE",
        reason: !admin
          ? "UNKNOWN_ACCOUNT"
          : !admin.isActive
            ? "INACTIVE_ADMIN"
            : "BAD_PASSWORD",
        metadata: { ipAddress: params.ipAddress },
      }),
    ]);

    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      status: 401,
    };
  }

  await Promise.all([
    db.authRateLimitEvent.deleteMany({
      where: { bucket: `admin_login_email:${normalizedEmail}` },
    }),
    db.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: now },
    }),
    recordAdminAuditLog({
      adminId: admin.id,
      adminEmail: admin.email,
      action: "ADMIN_LOGIN_SUCCESS",
      targetType: "ADMIN_USER",
      targetId: admin.id,
      outcome: "SUCCESS",
      metadata: { ipAddress: params.ipAddress },
    }),
  ]);

  const session = await createAdminSessionJwt({
    adminId: admin.id,
    role: admin.role as AdminRoleType,
    sessionVersion: admin.sessionVersion,
    nowSeconds: Math.floor(now.getTime() / 1000),
  });

  return {
    ok: true,
    data: {
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role as AdminRoleType,
        sessionVersion: admin.sessionVersion,
      },
      sessionToken: session.token,
    },
  };
}

export async function changeAdminPassword(params: {
  adminId: string;
  currentPassword: string;
  newPassword: string;
  now?: Date;
}): Promise<
  AdminAuthResult<{
    sessionToken: string;
    sessionVersion: number;
  }>
> {
  const now = params.now ?? new Date();
  const admin = await db.adminUser.findUnique({
    where: { id: params.adminId },
    select: {
      id: true,
      email: true,
      role: true,
      passwordHash: true,
      sessionVersion: true,
      isActive: true,
    },
  });

  if (!admin || !admin.isActive) {
    return {
      ok: false,
      code: "ADMIN_NOT_FOUND",
      status: 404,
    };
  }

  const validCurrent = await verifyPassword(
    admin.passwordHash,
    params.currentPassword
  );
  if (!validCurrent) {
    await recordAdminAuditLog({
      adminId: admin.id,
      adminEmail: admin.email,
      action: "ADMIN_PASSWORD_CHANGE_FAILED",
      targetType: "ADMIN_USER",
      targetId: admin.id,
      outcome: "FAILURE",
      reason: "INVALID_CURRENT_PASSWORD",
    });

    return {
      ok: false,
      code: "INVALID_CURRENT_PASSWORD",
      status: 400,
    };
  }

  const newHash = await hashPassword(params.newPassword);

  const updated = await db.$transaction(
    async (tx) => {
      const next = await tx.adminUser.update({
        where: { id: admin.id },
        data: {
          passwordHash: newHash,
          sessionVersion: { increment: 1 },
        },
        select: {
          id: true,
          email: true,
          role: true,
          sessionVersion: true,
        },
      });

      await recordAdminAuditLog(
        {
          adminId: admin.id,
          adminEmail: admin.email,
          action: "ADMIN_PASSWORD_CHANGED",
          targetType: "ADMIN_USER",
          targetId: admin.id,
          outcome: "SUCCESS",
          reason: "SELF_SERVICE_PASSWORD_UPDATE",
        },
        tx
      );

      return next;
    },
    { maxWait: 10000, timeout: 20000 }
  );

  const session = await createAdminSessionJwt({
    adminId: updated.id,
    role: updated.role as AdminRoleType,
    sessionVersion: updated.sessionVersion,
    nowSeconds: Math.floor(now.getTime() / 1000),
  });

  return {
    ok: true,
    data: {
      sessionToken: session.token,
      sessionVersion: updated.sessionVersion,
    },
  };
}
