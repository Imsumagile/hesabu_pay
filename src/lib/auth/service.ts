import { db } from "@/lib/db";
import { maskTzPhone } from "@/lib/phone";
import { formatOtpSmsMessage, getSmsProvider } from "@/lib/sms/provider";
import {
  getLoginRateLimitConfig,
  isDevOtpDisplayEnabled,
  OTP_EXPIRY_MINUTES,
  OTP_EXPIRY_MS,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_REQUESTS_PER_WINDOW,
  OTP_RATE_WINDOW_MS,
  PASSWORD_RESET_TOKEN_EXPIRY_MS,
  PENDING_REGISTRATION_EXPIRY_MS,
} from "./config";
import { createSessionJwt } from "./jwt";
import {
  generateOpaqueToken,
  generateOtpCode,
  hashOpaqueToken,
  hashOtpCode,
  normalizeOtpInput,
  type OtpPurposeValue,
  verifyOtpHash,
} from "./otp";
import { hashPassword, verifyPassword } from "./password";

export type AuthErrorCode =
  | "PHONE_ALREADY_REGISTERED"
  | "PHONE_NOT_REGISTERED"
  | "OTP_RATE_LIMITED"
  | "LOGIN_RATE_LIMITED"
  | "INVALID_CREDENTIALS"
  | "NO_PENDING_REGISTRATION"
  | "INVALID_OTP_CODE"
  | "OTP_EXPIRED"
  | "OTP_MAX_ATTEMPTS_EXCEEDED"
  | "INVALID_OR_EXPIRED_OTP"
  | "RESET_SESSION_INVALID_OR_EXPIRED"
  | "SMS_DELIVERY_FAILED"
  | "ACCOUNT_SUSPENDED";

export type AuthResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      code: AuthErrorCode;
      status: number;
      retryAfterSeconds?: number;
      remainingAttempts?: number;
    };

async function cleanupExpiredAuthArtifacts(now: Date): Promise<void> {
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  await Promise.allSettled([
    db.pendingRegistration.deleteMany({
      where: { expiresAt: { lt: now } },
    }),
    db.passwordResetToken.deleteMany({
      where: { expiresAt: { lt: dayAgo } },
    }),
    db.authRateLimitEvent.deleteMany({
      where: { createdAt: { lt: dayAgo } },
    }),
  ]);
}

export async function checkOtpRequestRateLimit(
  phone: string,
  now: Date = new Date()
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const windowStart = new Date(now.getTime() - OTP_RATE_WINDOW_MS);
  const bucket = `otp_req:${phone}`;

  const [bucketEvents, otpRows] = await Promise.all([
    db.authRateLimitEvent.findMany({
      where: {
        bucket,
        createdAt: { gte: windowStart },
      },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
    db.otpCode.count({
      where: {
        phone,
        createdAt: { gte: windowStart },
      },
    }),
  ]);

  const count = Math.max(bucketEvents.length, otpRows);
  if (count >= OTP_MAX_REQUESTS_PER_WINDOW) {
    const oldest = bucketEvents[0]?.createdAt ?? windowStart;
    const retryMs = Math.max(
      1000,
      oldest.getTime() + OTP_RATE_WINDOW_MS - now.getTime()
    );
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryMs / 1000),
    };
  }

  return { allowed: true };
}

export async function checkLoginRateLimit(params: {
  phone: string;
  ipAddress: string;
  now?: Date;
}): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const now = params.now ?? new Date();
  const { maxAttempts, windowMs } = getLoginRateLimitConfig();
  const windowStart = new Date(now.getTime() - windowMs);

  const phoneBucket = `login_phone:${params.phone}`;
  const ipBucket = `login_ip:${params.ipAddress}`;

  const [phoneCount, ipCount] = await Promise.all([
    db.authRateLimitEvent.count({
      where: { bucket: phoneBucket, createdAt: { gte: windowStart } },
    }),
    db.authRateLimitEvent.count({
      where: { bucket: ipBucket, createdAt: { gte: windowStart } },
    }),
  ]);

  if (phoneCount >= maxAttempts || ipCount >= maxAttempts * 3) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  return { allowed: true };
}

export async function initiateRegistration(params: {
  name: string;
  phone: string;
  password: string;
  language: "sw" | "en";
  now?: Date;
}): Promise<
  AuthResult<{
    phone: string;
    maskedPhone: string;
    language: "sw" | "en";
    expiresAtMs: number;
    devOtp?: string;
  }>
> {
  const now = params.now ?? new Date();
  await cleanupExpiredAuthArtifacts(now);

  const existingOwner = await db.owner.findUnique({
    where: { phone: params.phone },
    select: { id: true },
  });

  if (existingOwner) {
    return {
      ok: false,
      code: "PHONE_ALREADY_REGISTERED",
      status: 409,
    };
  }

  const rateCheck = await checkOtpRequestRateLimit(params.phone, now);
  if (!rateCheck.allowed) {
    return {
      ok: false,
      code: "OTP_RATE_LIMITED",
      status: 429,
      retryAfterSeconds: rateCheck.retryAfterSeconds,
    };
  }

  const passwordHash = await hashPassword(params.password);
  const rawOtp = generateOtpCode();
  const codeHash = hashOtpCode({
    phone: params.phone,
    purpose: "REGISTRATION",
    code: rawOtp,
  });

  const otpExpiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);
  const pendingExpiresAt = new Date(now.getTime() + PENDING_REGISTRATION_EXPIRY_MS);

  await db.$transaction(async (tx) => {
    await tx.otpCode.updateMany({
      where: {
        phone: params.phone,
        purpose: "REGISTRATION",
        consumedAt: null,
        invalidatedAt: null,
      },
      data: {
        invalidatedAt: now,
      },
    });

    await tx.pendingRegistration.upsert({
      where: { phone: params.phone },
      create: {
        phone: params.phone,
        name: params.name.trim(),
        passwordHash,
        language: params.language,
        pdpaConsentAt: now,
        expiresAt: pendingExpiresAt,
      },
      update: {
        name: params.name.trim(),
        passwordHash,
        language: params.language,
        pdpaConsentAt: now,
        expiresAt: pendingExpiresAt,
      },
    });

    await tx.otpCode.create({
      data: {
        phone: params.phone,
        purpose: "REGISTRATION",
        codeHash,
        expiresAt: otpExpiresAt,
      },
    });

    await tx.authRateLimitEvent.create({
      data: {
        bucket: `otp_req:${params.phone}`,
        createdAt: now,
      },
    });
  }, { maxWait: 10000, timeout: 20000 });

  const smsProvider = getSmsProvider();
  const smsResult = await smsProvider.sendSms({
    to: params.phone,
    message: formatOtpSmsMessage({
      locale: params.language,
      purpose: "REGISTRATION",
      expiryMinutes: OTP_EXPIRY_MINUTES,
      otpCode: rawOtp,
    }),
    isSensitiveOtp: true,
  });

  if (!smsResult.ok && process.env.NODE_ENV === "production") {
    return {
      ok: false,
      code: "SMS_DELIVERY_FAILED",
      status: 502,
    };
  }

  return {
    ok: true,
    data: {
      phone: params.phone,
      maskedPhone: maskTzPhone(params.phone),
      language: params.language,
      expiresAtMs: otpExpiresAt.getTime(),
      ...(isDevOtpDisplayEnabled() ? { devOtp: rawOtp } : {}),
    },
  };
}

export async function requestOtpForFlow(params: {
  phone: string;
  flow: "register" | "recovery";
  locale: "sw" | "en";
  now?: Date;
}): Promise<
  AuthResult<{
    phone: string;
    maskedPhone: string;
    purpose: OtpPurposeValue;
    locale: "sw" | "en";
    expiresAtMs: number;
    devOtp?: string;
  }>
> {
  const now = params.now ?? new Date();
  await cleanupExpiredAuthArtifacts(now);

  const rateCheck = await checkOtpRequestRateLimit(params.phone, now);
  if (!rateCheck.allowed) {
    return {
      ok: false,
      code: "OTP_RATE_LIMITED",
      status: 429,
      retryAfterSeconds: rateCheck.retryAfterSeconds,
    };
  }

  if (params.flow === "register") {
    const pending = await db.pendingRegistration.findUnique({
      where: { phone: params.phone },
    });

    if (!pending || pending.expiresAt <= now) {
      return {
        ok: false,
        code: "NO_PENDING_REGISTRATION",
        status: 400,
      };
    }

    const rawOtp = generateOtpCode();
    const codeHash = hashOtpCode({
      phone: params.phone,
      purpose: "REGISTRATION",
      code: rawOtp,
    });
    const otpExpiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);
    const pendingExpiresAt = new Date(
      now.getTime() + PENDING_REGISTRATION_EXPIRY_MS
    );

    await db.$transaction(async (tx) => {
      await tx.otpCode.updateMany({
        where: {
          phone: params.phone,
          purpose: "REGISTRATION",
          consumedAt: null,
          invalidatedAt: null,
        },
        data: { invalidatedAt: now },
      });

      await tx.pendingRegistration.update({
        where: { id: pending.id },
        data: { expiresAt: pendingExpiresAt },
      });

      await tx.otpCode.create({
        data: {
          phone: params.phone,
          purpose: "REGISTRATION",
          codeHash,
          expiresAt: otpExpiresAt,
        },
      });

      await tx.authRateLimitEvent.create({
        data: {
          bucket: `otp_req:${params.phone}`,
          createdAt: now,
        },
      });
    }, { maxWait: 10000, timeout: 20000 });

    const smsResult = await getSmsProvider().sendSms({
      to: params.phone,
      message: formatOtpSmsMessage({
        locale: pending.language,
        purpose: "REGISTRATION",
        expiryMinutes: OTP_EXPIRY_MINUTES,
        otpCode: rawOtp,
      }),
      isSensitiveOtp: true,
    });

    if (!smsResult.ok && process.env.NODE_ENV === "production") {
      return {
        ok: false,
        code: "SMS_DELIVERY_FAILED",
        status: 502,
      };
    }

    return {
      ok: true,
      data: {
        phone: params.phone,
        maskedPhone: maskTzPhone(params.phone),
        purpose: "REGISTRATION",
        locale: pending.language,
        expiresAtMs: otpExpiresAt.getTime(),
        ...(isDevOtpDisplayEnabled() ? { devOtp: rawOtp } : {}),
      },
    };
  }

  // PASSWORD_RESET flow — reject unregistered phone numbers with 404
  const owner = await db.owner.findUnique({
    where: { phone: params.phone },
    select: { id: true, language: true },
  });

  if (!owner) {
    // Still count toward per-phone rate limit to prevent bulk scraping abuse
    await db.authRateLimitEvent.create({
      data: {
        bucket: `otp_req:${params.phone}`,
        createdAt: now,
      },
    });

    return {
      ok: false,
      code: "PHONE_NOT_REGISTERED",
      status: 404,
    };
  }

  const otpExpiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

  const rawOtp = generateOtpCode();
  const codeHash = hashOtpCode({
    phone: params.phone,
    purpose: "PASSWORD_RESET",
    code: rawOtp,
  });

  await db.$transaction(async (tx) => {
    await tx.otpCode.updateMany({
      where: {
        phone: params.phone,
        purpose: "PASSWORD_RESET",
        consumedAt: null,
        invalidatedAt: null,
      },
      data: { invalidatedAt: now },
    });

    await tx.otpCode.create({
      data: {
        phone: params.phone,
        purpose: "PASSWORD_RESET",
        codeHash,
        expiresAt: otpExpiresAt,
      },
    });

    await tx.authRateLimitEvent.create({
      data: {
        bucket: `otp_req:${params.phone}`,
        createdAt: now,
      },
    });
  }, { maxWait: 10000, timeout: 20000 });

  const smsLocale = owner.language ?? params.locale;
  const smsResult = await getSmsProvider().sendSms({
    to: params.phone,
    message: formatOtpSmsMessage({
      locale: smsLocale,
      purpose: "PASSWORD_RESET",
      expiryMinutes: OTP_EXPIRY_MINUTES,
      otpCode: rawOtp,
    }),
    isSensitiveOtp: true,
  });

  if (!smsResult.ok && process.env.NODE_ENV === "production") {
    return {
      ok: false,
      code: "SMS_DELIVERY_FAILED",
      status: 502,
    };
  }

  return {
    ok: true,
    data: {
      phone: params.phone,
      maskedPhone: maskTzPhone(params.phone),
      purpose: "PASSWORD_RESET",
      locale: smsLocale,
      expiresAtMs: otpExpiresAt.getTime(),
      ...(isDevOtpDisplayEnabled() ? { devOtp: rawOtp } : {}),
    },
  };
}

export async function verifyOtpForFlow(params: {
  phone: string;
  flow: "register" | "recovery";
  code: string;
  now?: Date;
}): Promise<
  AuthResult<
    | {
        flow: "register";
        owner: {
          id: string;
          name: string;
          phone: string;
          language: "sw" | "en";
          sessionVersion: number;
        };
        sessionToken: string;
      }
    | {
        flow: "recovery";
        rawResetToken: string;
        expiresAtMs: number;
      }
  >
> {
  const now = params.now ?? new Date();
  const purpose: OtpPurposeValue =
    params.flow === "register" ? "REGISTRATION" : "PASSWORD_RESET";
  const normalizedCode = normalizeOtpInput(params.code);

  if (purpose === "REGISTRATION") {
    const pendingCheck = await db.pendingRegistration.findUnique({
      where: { phone: params.phone },
      select: { id: true, expiresAt: true },
    });
    if (!pendingCheck || pendingCheck.expiresAt <= now) {
      return {
        ok: false,
        code: "NO_PENDING_REGISTRATION",
        status: 400,
      };
    }
  }

  const latestOtp = await db.otpCode.findFirst({
    where: {
      phone: params.phone,
      purpose,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!latestOtp || latestOtp.consumedAt !== null || latestOtp.invalidatedAt !== null) {
    return {
      ok: false,
      code: "INVALID_OR_EXPIRED_OTP",
      status: 400,
    };
  }

  if (latestOtp.expiresAt <= now) {
    return {
      ok: false,
      code: "OTP_EXPIRED",
      status: 400,
    };
  }

  if (latestOtp.attempts >= OTP_MAX_ATTEMPTS) {
    return {
      ok: false,
      code: "OTP_MAX_ATTEMPTS_EXCEEDED",
      status: 429,
      remainingAttempts: 0,
    };
  }

  const isMatch = verifyOtpHash(latestOtp.codeHash, {
    phone: params.phone,
    purpose,
    code: normalizedCode,
  });

  if (!isMatch) {
    // Persist failed attempt outside rollback
    const updatedOtp = await db.otpCode.update({
      where: { id: latestOtp.id },
      data: { attempts: { increment: 1 } },
      select: { attempts: true },
    });

    const remaining = Math.max(0, OTP_MAX_ATTEMPTS - updatedOtp.attempts);
    if (updatedOtp.attempts >= OTP_MAX_ATTEMPTS) {
      return {
        ok: false,
        code: "OTP_MAX_ATTEMPTS_EXCEEDED",
        status: 429,
        remainingAttempts: 0,
      };
    }

    return {
      ok: false,
      code: "INVALID_OTP_CODE",
      status: 400,
      remainingAttempts: remaining,
    };
  }

  if (purpose === "REGISTRATION") {
    try {
      const createdOwner = await db.$transaction(async (tx) => {
        const consumed = await tx.otpCode.updateMany({
          where: {
            id: latestOtp.id,
            consumedAt: null,
            invalidatedAt: null,
            expiresAt: { gt: now },
            attempts: { lt: OTP_MAX_ATTEMPTS },
          },
          data: {
            consumedAt: now,
            attempts: { increment: 1 },
          },
        });

        if (consumed.count !== 1) {
          throw new Error("OTP_CONCURRENT_REPLAY");
        }

        const pending = await tx.pendingRegistration.findUnique({
          where: { phone: params.phone },
        });

        if (!pending || pending.expiresAt <= now) {
          throw new Error("NO_PENDING_REGISTRATION");
        }

        const existing = await tx.owner.findUnique({
          where: { phone: params.phone },
          select: { id: true },
        });

        if (existing) {
          await tx.pendingRegistration.delete({ where: { id: pending.id } });
          throw new Error("PHONE_ALREADY_REGISTERED");
        }

        const owner = await tx.owner.create({
          data: {
            name: pending.name,
            phone: pending.phone,
            passwordHash: pending.passwordHash,
            language: pending.language,
            pdpaConsentAt: pending.pdpaConsentAt,
            sessionVersion: 0,
          },
          select: {
            id: true,
            name: true,
            phone: true,
            language: true,
            sessionVersion: true,
          },
        });

        await tx.pendingRegistration.delete({
          where: { id: pending.id },
        });

        return owner;
      }, { maxWait: 10000, timeout: 20000 });

      const session = await createSessionJwt({
        ownerId: createdOwner.id,
        sessionVersion: createdOwner.sessionVersion,
        nowSeconds: Math.floor(now.getTime() / 1000),
      });

      return {
        ok: true,
        data: {
          flow: "register",
          owner: createdOwner,
          sessionToken: session.token,
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg === "PHONE_ALREADY_REGISTERED") {
        return { ok: false, code: "PHONE_ALREADY_REGISTERED", status: 409 };
      }
      if (msg === "NO_PENDING_REGISTRATION") {
        return { ok: false, code: "NO_PENDING_REGISTRATION", status: 400 };
      }
      return { ok: false, code: "INVALID_OR_EXPIRED_OTP", status: 400 };
    }
  }

  // PASSWORD_RESET verification -> consume OTP & issue single-use server-validated reset token
  const rawResetToken = generateOpaqueToken();
  const resetTokenHash = hashOpaqueToken(rawResetToken, "pw-reset");
  const resetExpiresAt = new Date(now.getTime() + PASSWORD_RESET_TOKEN_EXPIRY_MS);

  try {
    await db.$transaction(async (tx) => {
      const consumed = await tx.otpCode.updateMany({
        where: {
          id: latestOtp.id,
          consumedAt: null,
          invalidatedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: OTP_MAX_ATTEMPTS },
        },
        data: {
          consumedAt: now,
          attempts: { increment: 1 },
        },
      });

      if (consumed.count !== 1) {
        throw new Error("OTP_CONCURRENT_REPLAY");
      }

      const owner = await tx.owner.findUnique({
        where: { phone: params.phone },
        select: { id: true },
      });

      if (!owner) {
        throw new Error("OWNER_NOT_FOUND");
      }

      await tx.passwordResetToken.updateMany({
        where: { phone: params.phone, usedAt: null },
        data: { usedAt: now },
      });

      await tx.passwordResetToken.create({
        data: {
          phone: params.phone,
          otpCodeId: latestOtp.id,
          tokenHash: resetTokenHash,
          expiresAt: resetExpiresAt,
        },
      });
    }, { maxWait: 10000, timeout: 20000 });

    return {
      ok: true,
      data: {
        flow: "recovery",
        rawResetToken,
        expiresAtMs: resetExpiresAt.getTime(),
      },
    };
  } catch {
    return {
      ok: false,
      code: "INVALID_OR_EXPIRED_OTP",
      status: 400,
    };
  }
}

export async function authenticateWithPassword(params: {
  phone: string;
  password: string;
  ipAddress: string;
  now?: Date;
}): Promise<
  AuthResult<{
    owner: {
      id: string;
      name: string;
      phone: string;
      language: "sw" | "en";
      sessionVersion: number;
    };
    sessionToken: string;
  }>
> {
  const now = params.now ?? new Date();

  const rateLimit = await checkLoginRateLimit({
    phone: params.phone,
    ipAddress: params.ipAddress,
    now,
  });

  if (!rateLimit.allowed) {
    return {
      ok: false,
      code: "LOGIN_RATE_LIMITED",
      status: 429,
      retryAfterSeconds: rateLimit.retryAfterSeconds,
    };
  }

  const owner = await db.owner.findUnique({
    where: { phone: params.phone },
    select: {
      id: true,
      name: true,
      phone: true,
      passwordHash: true,
      language: true,
      sessionVersion: true,
      status: true,
    },
  });

  const passwordValid = await verifyPassword(
    owner?.passwordHash,
    params.password
  );

  if (!owner || !owner.passwordHash || !passwordValid) {
    await db.authRateLimitEvent.createMany({
      data: [
        { bucket: `login_phone:${params.phone}`, createdAt: now },
        { bucket: `login_ip:${params.ipAddress}`, createdAt: now },
      ],
    });

    return {
      ok: false,
      code: "INVALID_CREDENTIALS",
      status: 401,
    };
  }

  if (owner.status === "SUSPENDED") {
    return {
      ok: false,
      code: "ACCOUNT_SUSPENDED",
      status: 403,
    };
  }

  // Clear phone-specific failed login history upon valid login & record timestamps
  await Promise.all([
    db.authRateLimitEvent.deleteMany({
      where: { bucket: `login_phone:${params.phone}` },
    }),
    db.owner.update({
      where: { id: owner.id },
      data: { lastLoginAt: now, lastActivityAt: now },
    }),
  ]);

  const session = await createSessionJwt({
    ownerId: owner.id,
    sessionVersion: owner.sessionVersion,
    nowSeconds: Math.floor(now.getTime() / 1000),
  });

  return {
    ok: true,
    data: {
      owner: {
        id: owner.id,
        name: owner.name,
        phone: owner.phone,
        language: owner.language,
        sessionVersion: owner.sessionVersion,
      },
      sessionToken: session.token,
    },
  };
}

export async function resetPasswordWithToken(params: {
  rawResetToken: string;
  newPassword: string;
  now?: Date;
}): Promise<AuthResult<{ phone: string }>> {
  const now = params.now ?? new Date();
  if (!params.rawResetToken) {
    return {
      ok: false,
      code: "RESET_SESSION_INVALID_OR_EXPIRED",
      status: 401,
    };
  }

  const tokenHash = hashOpaqueToken(params.rawResetToken, "pw-reset");
  const newPasswordHash = await hashPassword(params.newPassword);

  try {
    const updatedPhone = await db.$transaction(async (tx) => {
      const tokenRecord = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
      });

      if (
        !tokenRecord ||
        tokenRecord.usedAt !== null ||
        tokenRecord.expiresAt <= now
      ) {
        throw new Error("INVALID_RESET_TOKEN");
      }

      // Atomically consume reset token so it can never be reused
      const consumed = await tx.passwordResetToken.updateMany({
        where: {
          id: tokenRecord.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          usedAt: now,
        },
      });

      if (consumed.count !== 1) {
        throw new Error("INVALID_RESET_TOKEN");
      }

      // Verify underlying OTP challenge belonged to PASSWORD_RESET and was verified
      const otpChallenge = await tx.otpCode.findUnique({
        where: { id: tokenRecord.otpCodeId },
        select: { phone: true, purpose: true, consumedAt: true },
      });

      if (
        !otpChallenge ||
        otpChallenge.purpose !== "PASSWORD_RESET" ||
        otpChallenge.phone !== tokenRecord.phone ||
        otpChallenge.consumedAt === null
      ) {
        throw new Error("INVALID_RESET_TOKEN");
      }

      await tx.owner.update({
        where: { phone: tokenRecord.phone },
        data: {
          passwordHash: newPasswordHash,
          sessionVersion: { increment: 1 },
        },
      });

      return tokenRecord.phone;
    }, { maxWait: 10000, timeout: 20000 });

    return {
      ok: true,
      data: { phone: updatedPhone },
    };
  } catch {
    return {
      ok: false,
      code: "RESET_SESSION_INVALID_OR_EXPIRED",
      status: 401,
    };
  }
}
