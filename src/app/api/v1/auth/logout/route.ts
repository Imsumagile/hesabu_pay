import { NextRequest, NextResponse } from "next/server";
import {
  clearOtpChallengeCookie,
  clearPasswordResetCookie,
  clearSessionCookie,
} from "@/lib/auth";
import { enforcePostSecurity, jsonNoStore } from "../_helpers";

export async function POST(request: NextRequest) {
  const csrfError = enforcePostSecurity(request);
  if (csrfError) return csrfError;

  const contentType = request.headers.get("content-type") || "";
  const isJsonRequest = contentType.includes("application/json");

  if (!isJsonRequest) {
    // Progressive-enhancement native HTML form submit -> 303 redirect to localized /login
    const referer = request.headers.get("referer") || "";
    const isEnglish = referer.includes("/en/") || referer.endsWith("/en");
    const targetPath = isEnglish ? "/en/login" : "/login";
    const response = NextResponse.redirect(new URL(targetPath, request.url), {
      status: 303,
    });
    response.headers.set("Cache-Control", "no-store, max-age=0");
    clearSessionCookie(response);
    clearOtpChallengeCookie(response);
    clearPasswordResetCookie(response);
    return response;
  }

  const response = jsonNoStore({
    ok: true,
    redirectTo: "/login",
  });

  clearSessionCookie(response);
  clearOtpChallengeCookie(response);
  clearPasswordResetCookie(response);
  return response;
}
