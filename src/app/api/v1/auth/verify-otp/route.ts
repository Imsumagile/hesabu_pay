import { NextRequest } from "next/server";
import { verifyOtpInputSchema } from "@/domain/validation/schemas";
import {
  clearOtpChallengeCookie,
  OTP_CHALLENGE_COOKIE_NAME,
  setPasswordResetCookie,
  setSessionCookie,
  verifyOtpChallengeJwt,
  verifyOtpForFlow,
} from "@/lib/auth";
import {
  enforcePostSecurity,
  formatZodErrorResponse,
  jsonNoStore,
  parseJsonBody,
} from "../_helpers";

export async function POST(request: NextRequest) {
  const csrfError = enforcePostSecurity(request);
  if (csrfError) return csrfError;

  const parsedBody = await parseJsonBody(request);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = verifyOtpInputSchema.safeParse(parsedBody.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const challengeToken = request.cookies.get(OTP_CHALLENGE_COOKIE_NAME)?.value;
  const challenge = challengeToken
    ? await verifyOtpChallengeJwt(challengeToken)
    : null;

  const challengeFlow =
    challenge?.purpose === "REGISTRATION"
      ? "register"
      : challenge?.purpose === "PASSWORD_RESET"
        ? "recovery"
        : undefined;

  if (
    challengeFlow &&
    validated.data.flow &&
    challengeFlow !== validated.data.flow
  ) {
    return jsonNoStore({ ok: false, code: "INVALID_OR_EXPIRED_OTP" }, 400);
  }

  const flow = challengeFlow ?? validated.data.flow;
  const phone = challenge?.phone ?? validated.data.phone;
  const locale = challenge?.locale ?? "sw";

  if (!flow || !phone) {
    return jsonNoStore({ ok: false, code: "INVALID_OR_EXPIRED_OTP" }, 400);
  }

  const result = await verifyOtpForFlow({
    phone,
    flow,
    code: validated.data.code,
  });

  if (!result.ok) {
    return jsonNoStore(
      {
        ok: false,
        code: result.code,
        ...(result.remainingAttempts !== undefined
          ? { remainingAttempts: result.remainingAttempts }
          : {}),
      },
      result.status
    );
  }

  if (result.data.flow === "register") {
    const prefix = result.data.owner.language === "en" ? "/en" : "";
    const response = jsonNoStore({
      ok: true,
      flow: "register",
      owner: {
        id: result.data.owner.id,
        name: result.data.owner.name,
        phone: result.data.owner.phone,
        language: result.data.owner.language,
      },
      redirectTo: `${prefix}/app`,
    });

    clearOtpChallengeCookie(response);
    setSessionCookie(response, result.data.sessionToken);
    return response;
  }

  const prefix = locale === "en" ? "/en" : "";
  const response = jsonNoStore({
    ok: true,
    flow: "recovery",
    expiresAtMs: result.data.expiresAtMs,
    redirectTo: `${prefix}/reset-password`,
  });

  clearOtpChallengeCookie(response);
  setPasswordResetCookie(response, result.data.rawResetToken);
  return response;
}
