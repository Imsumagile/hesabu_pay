import crypto from "node:crypto";
import {
  getAuthSecret,
  OTP_ALPHABET,
  OTP_EXPIRY_MS,
  OTP_LENGTH,
} from "./config";

export type OtpPurposeValue = "REGISTRATION" | "PASSWORD_RESET";

export function normalizeOtpInput(raw: string): string {
  return raw.trim().replace(/\s+/g, "").toUpperCase();
}

/**
 * Cryptographically secure 6-character uppercase alphanumeric OTP generator.
 * Uses crypto.randomInt() over an unambiguous 32-char alphabet (excludes O, 0, I, 1).
 */
export function generateOtpCode(): string {
  let code = "";
  for (let i = 0; i < OTP_LENGTH; i++) {
    const idx = crypto.randomInt(0, OTP_ALPHABET.length);
    code += OTP_ALPHABET[idx];
  }
  return code;
}

export function getOtpExpiresAt(now: Date = new Date()): Date {
  return new Date(now.getTime() + OTP_EXPIRY_MS);
}

export function hashOtpCode(params: {
  phone: string;
  purpose: OtpPurposeValue;
  code: string;
}): string {
  const secret = getAuthSecret();
  const normalizedCode = normalizeOtpInput(params.code);
  const message = `otp:v1:${params.purpose}:${params.phone}:${normalizedCode}`;
  return crypto.createHmac("sha256", secret).update(message, "utf8").digest("hex");
}

export function verifyOtpHash(
  storedHashHex: string,
  candidate: {
    phone: string;
    purpose: OtpPurposeValue;
    code: string;
  }
): boolean {
  if (!storedHashHex || !/^[0-9a-f]{64}$/i.test(storedHashHex)) {
    return false;
  }

  const candidateHex = hashOtpCode(candidate);
  const storedBuf = Buffer.from(storedHashHex, "hex");
  const candidateBuf = Buffer.from(candidateHex, "hex");

  if (storedBuf.length !== candidateBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(storedBuf, candidateBuf);
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashOpaqueToken(token: string, context: string): string {
  const secret = getAuthSecret();
  return crypto
    .createHmac("sha256", secret)
    .update(`token:v1:${context}:${token}`, "utf8")
    .digest("hex");
}
