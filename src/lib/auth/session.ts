import { cache } from "react";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { SESSION_COOKIE_NAME } from "./config";
import { verifySessionJwt } from "./jwt";

export interface AuthenticatedOwner {
  id: string;
  name: string;
  phone: string;
  language: "sw" | "en";
  smsEnabled: boolean;
  sessionVersion: number;
  issuedAt: number;
  expiresAt: number;
}

export async function validateSessionTokenWithDb(
  token: string | undefined,
  now?: Date
): Promise<AuthenticatedOwner | null> {
  if (!token) return null;

  const jwtPayload = await verifySessionJwt(token, now);
  if (!jwtPayload) return null;

  const owner = await db.owner.findUnique({
    where: { id: jwtPayload.ownerId },
    select: {
      id: true,
      name: true,
      phone: true,
      language: true,
      smsEnabled: true,
      sessionVersion: true,
      status: true,
    },
  });

  if (!owner || owner.status === "SUSPENDED") return null;

  // Enforce sessionVersion check (invalidates old tokens after password reset)
  if (owner.sessionVersion !== jwtPayload.sessionVersion) {
    return null;
  }

  return {
    id: owner.id,
    name: owner.name,
    phone: owner.phone,
    language: owner.language,
    smsEnabled: owner.smsEnabled,
    sessionVersion: owner.sessionVersion,
    issuedAt: jwtPayload.iat,
    expiresAt: jwtPayload.exp,
  };
}

export async function getAuthenticatedOwnerFromRequest(
  request: NextRequest
): Promise<AuthenticatedOwner | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return validateSessionTokenWithDb(token);
}

export const getAuthenticatedOwnerFromCookies = cache(
  async (): Promise<AuthenticatedOwner | null> => {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return validateSessionTokenWithDb(token);
  }
);
