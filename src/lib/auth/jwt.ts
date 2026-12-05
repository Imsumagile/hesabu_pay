import { EncryptJWT, jwtDecrypt } from "jose";
import {
  getAuthSecret,
  isDevOtpDisplayEnabled,
  SESSION_DURATION_SECONDS,
} from "./config";

export interface SessionJwtPayload {
  ownerId: string;
  sessionVersion: number;
  iat: number;
  exp: number;
}

export interface OtpChallengePayload {
  phone: string;
  purpose: "REGISTRATION" | "PASSWORD_RESET";
  locale: "sw" | "en";
  expiresAtMs: number;
  devOtp?: string;
}

async function deriveSymmetricKey(purpose: string): Promise<Uint8Array> {
  const secret = getAuthSecret();
  const encoder = new TextEncoder();
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    encoder.encode(`hesabu-pay:${purpose}:${secret}`)
  );
  return new Uint8Array(digest);
}

export async function createSessionJwt(params: {
  ownerId: string;
  sessionVersion: number;
  nowSeconds?: number;
}): Promise<{ token: string; iat: number; exp: number }> {
  const key = await deriveSymmetricKey("session-v1");
  const iat = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const exp = iat + SESSION_DURATION_SECONDS;

  const token = await new EncryptJWT({
    ownerId: params.ownerId,
    sv: params.sessionVersion,
  })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setSubject(params.ownerId)
    .setIssuedAt(iat)
    .setExpirationTime(exp)
    .setIssuer("hesabu-pay")
    .setAudience("hesabu-pay-owner")
    .encrypt(key);

  return { token, iat, exp };
}

export async function verifySessionJwt(
  token: string,
  currentDate?: Date
): Promise<SessionJwtPayload | null> {
  if (!token) return null;

  try {
    const key = await deriveSymmetricKey("session-v1");
    const { payload } = await jwtDecrypt(token, key, {
      issuer: "hesabu-pay",
      audience: "hesabu-pay-owner",
      clockTolerance: 0,
      currentDate,
    });

    const ownerId =
      typeof payload.ownerId === "string" ? payload.ownerId : payload.sub;
    const sessionVersion =
      typeof payload.sv === "number" ? payload.sv : undefined;
    const iat = typeof payload.iat === "number" ? payload.iat : undefined;
    const exp = typeof payload.exp === "number" ? payload.exp : undefined;

    if (
      !ownerId ||
      sessionVersion === undefined ||
      iat === undefined ||
      exp === undefined
    ) {
      return null;
    }

    return {
      ownerId,
      sessionVersion,
      iat,
      exp,
    };
  } catch {
    return null;
  }
}

export async function createOtpChallengeJwt(
  input: OtpChallengePayload
): Promise<string> {
  const key = await deriveSymmetricKey("otp-challenge-v1");
  const iat = Math.floor(Date.now() / 1000);
  const exp = Math.max(iat + 60, Math.floor(input.expiresAtMs / 1000) + 900);

  const safePayload: Record<string, unknown> = {
    phone: input.phone,
    purpose: input.purpose,
    locale: input.locale,
    expiresAtMs: input.expiresAtMs,
  };

  if (isDevOtpDisplayEnabled() && input.devOtp) {
    safePayload.devOtp = input.devOtp;
  }

  return new EncryptJWT(safePayload)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt(iat)
    .setExpirationTime(exp)
    .setIssuer("hesabu-pay")
    .setAudience("hesabu-pay-otp")
    .encrypt(key);
}

export async function verifyOtpChallengeJwt(
  token: string,
  currentDate?: Date
): Promise<OtpChallengePayload | null> {
  if (!token) return null;

  try {
    const key = await deriveSymmetricKey("otp-challenge-v1");
    const { payload } = await jwtDecrypt(token, key, {
      issuer: "hesabu-pay",
      audience: "hesabu-pay-otp",
      currentDate,
    });

    const phone = typeof payload.phone === "string" ? payload.phone : null;
    const purpose =
      payload.purpose === "REGISTRATION" || payload.purpose === "PASSWORD_RESET"
        ? payload.purpose
        : null;
    const locale =
      payload.locale === "en" || payload.locale === "sw" ? payload.locale : "sw";
    const expiresAtMs =
      typeof payload.expiresAtMs === "number" ? payload.expiresAtMs : 0;

    if (!phone || !purpose || !expiresAtMs) {
      return null;
    }

    const result: OtpChallengePayload = {
      phone,
      purpose,
      locale,
      expiresAtMs,
    };

    if (isDevOtpDisplayEnabled() && typeof payload.devOtp === "string") {
      result.devOtp = payload.devOtp;
    }

    return result;
  } catch {
    return null;
  }
}
