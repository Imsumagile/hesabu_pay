import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";
import {
  ADMIN_SESSION_COOKIE_NAME,
  ADMIN_SESSION_DURATION_SECONDS,
  type AdminRoleType,
} from "./config";
import { verifyAdminSessionJwt } from "./jwt";

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  name: string;
  role: AdminRoleType;
  isActive: boolean;
  sessionVersion: number;
  mfaEnabled: boolean;
  lastLoginAt: Date | null;
  issuedAt: number;
  expiresAt: number;
}

export async function validateAdminSessionTokenWithDb(
  token: string | undefined,
  now?: Date
): Promise<AuthenticatedAdmin | null> {
  if (!token) return null;

  const jwtPayload = await verifyAdminSessionJwt(token, now);
  if (!jwtPayload) return null;

  const admin = await db.adminUser.findUnique({
    where: { id: jwtPayload.adminId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      sessionVersion: true,
      mfaEnabled: true,
      lastLoginAt: true,
    },
  });

  if (!admin || !admin.isActive) return null;
  if (admin.sessionVersion !== jwtPayload.sessionVersion) return null;

  return {
    id: admin.id,
    email: admin.email,
    name: admin.name,
    role: admin.role as AdminRoleType,
    isActive: admin.isActive,
    sessionVersion: admin.sessionVersion,
    mfaEnabled: admin.mfaEnabled,
    lastLoginAt: admin.lastLoginAt,
    issuedAt: jwtPayload.iat,
    expiresAt: jwtPayload.exp,
  };
}

export async function getAuthenticatedAdminFromRequest(
  request: NextRequest
): Promise<AuthenticatedAdmin | null> {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value;
  return validateAdminSessionTokenWithDb(token);
}

export async function getAuthenticatedAdminFromCookies(): Promise<AuthenticatedAdmin | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;
  return validateAdminSessionTokenWithDb(token);
}

export async function requireAdminApiSession(
  request: NextRequest,
  allowedRoles?: AdminRoleType[]
): Promise<
  | { ok: true; admin: AuthenticatedAdmin }
  | { ok: false; response: NextResponse }
> {
  const admin = await getAuthenticatedAdminFromRequest(request);
  if (!admin) {
    return {
      ok: false,
      response: jsonNoStore(
        { ok: false, code: "ADMIN_UNAUTHENTICATED" },
        401
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(admin.role)) {
    return {
      ok: false,
      response: jsonNoStore(
        { ok: false, code: "ADMIN_FORBIDDEN" },
        403
      ),
    };
  }

  return { ok: true, admin };
}

export function setAdminSessionCookie(
  response: NextResponse,
  token: string
): void {
  response.cookies.set(ADMIN_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_DURATION_SECONDS,
    expires: new Date(Date.now() + ADMIN_SESSION_DURATION_SECONDS * 1000),
  });
}

export function clearAdminSessionCookie(response: NextResponse): void {
  response.cookies.set(ADMIN_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}
