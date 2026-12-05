import { NextResponse } from "next/server";
import {
  OTP_CHALLENGE_COOKIE_NAME,
  PASSWORD_RESET_TOKEN_EXPIRY_MS,
  PENDING_REGISTRATION_EXPIRY_MS,
  RESET_AUTH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_SECONDS,
} from "./config";

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function setSessionCookie(
  response: NextResponse,
  token: string,
  nowMs: number = Date.now()
): void {
  const expires = new Date(nowMs + SESSION_DURATION_SECONDS * 1000);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
    expires,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}

export function setOtpChallengeCookie(
  response: NextResponse,
  token: string,
  nowMs: number = Date.now()
): void {
  const maxAgeSeconds = Math.floor(PENDING_REGISTRATION_EXPIRY_MS / 1000);
  response.cookies.set(OTP_CHALLENGE_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
    expires: new Date(nowMs + PENDING_REGISTRATION_EXPIRY_MS),
  });
}

export function clearOtpChallengeCookie(response: NextResponse): void {
  response.cookies.set(OTP_CHALLENGE_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}

export function setPasswordResetCookie(
  response: NextResponse,
  rawToken: string,
  nowMs: number = Date.now()
): void {
  const maxAgeSeconds = Math.floor(PASSWORD_RESET_TOKEN_EXPIRY_MS / 1000);
  response.cookies.set(RESET_AUTH_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
    expires: new Date(nowMs + PASSWORD_RESET_TOKEN_EXPIRY_MS),
  });
}

export function clearPasswordResetCookie(response: NextResponse): void {
  response.cookies.set(RESET_AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}
