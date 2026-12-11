import { EncryptJWT, jwtDecrypt } from "jose";
import { getAuthSecret } from "@/lib/auth/config";
import {
  ADMIN_SESSION_DURATION_SECONDS,
  type AdminRoleType,
} from "./config";

export interface AdminSessionJwtPayload {
  adminId: string;
  role: AdminRoleType;
  sessionVersion: number;
  iat: number;
  exp: number;
}

async function deriveAdminKey(): Promise<Uint8Array> {
  const secret = getAuthSecret();
  const encoder = new TextEncoder();
  // Isolated key purpose & audience so owner JWTs can never verify as admin JWTs
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    encoder.encode(`hesabu-pay:admin-session-v1:${secret}`)
  );
  return new Uint8Array(digest);
}

export async function createAdminSessionJwt(params: {
  adminId: string;
  role: AdminRoleType;
  sessionVersion: number;
  nowSeconds?: number;
}): Promise<{ token: string; iat: number; exp: number }> {
  const key = await deriveAdminKey();
  const iat = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const exp = iat + ADMIN_SESSION_DURATION_SECONDS;

  const token = await new EncryptJWT({
    adminId: params.adminId,
    role: params.role,
    sv: params.sessionVersion,
  })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setSubject(params.adminId)
    .setIssuedAt(iat)
    .setExpirationTime(exp)
    .setIssuer("hesabu-pay")
    .setAudience("hesabu-pay-admin")
    .encrypt(key);

  return { token, iat, exp };
}

export async function verifyAdminSessionJwt(
  token: string,
  currentDate?: Date
): Promise<AdminSessionJwtPayload | null> {
  if (!token) return null;

  try {
    const key = await deriveAdminKey();
    const { payload } = await jwtDecrypt(token, key, {
      issuer: "hesabu-pay",
      audience: "hesabu-pay-admin",
      clockTolerance: 0,
      currentDate,
    });

    const adminId =
      typeof payload.adminId === "string" ? payload.adminId : payload.sub;
    const role = typeof payload.role === "string" ? (payload.role as AdminRoleType) : undefined;
    const sessionVersion =
      typeof payload.sv === "number" ? payload.sv : undefined;
    const iat = typeof payload.iat === "number" ? payload.iat : undefined;
    const exp = typeof payload.exp === "number" ? payload.exp : undefined;

    if (
      !adminId ||
      !role ||
      sessionVersion === undefined ||
      iat === undefined ||
      exp === undefined
    ) {
      return null;
    }

    return {
      adminId,
      role,
      sessionVersion,
      iat,
      exp,
    };
  } catch {
    return null;
  }
}
