import { NextRequest } from "next/server";
import { requestOtpInputSchema } from "@/domain/validation/schemas";
import {
  createOtpChallengeJwt,
  isDevOtpDisplayEnabled,
  OTP_CHALLENGE_COOKIE_NAME,
  requestOtpForFlow,
  setOtpChallengeCookie,
  verifyOtpChallengeJwt,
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

  const validated = requestOtpInputSchema.safeParse(parsedBody.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const { flow, locale: bodyLocale } = validated.data;
  const challengeToken = request.cookies.get(OTP_CHALLENGE_COOKIE_NAME)?.value;
  const existingChallenge = challengeToken
    ? await verifyOtpChallengeJwt(challengeToken)
    : null;

  let targetPhone = validated.data.phone;
  const expectedPurpose =
    flow === "register" ? "REGISTRATION" : "PASSWORD_RESET";

  if (!targetPhone && existingChallenge?.purpose === expectedPurpose) {
    targetPhone = existingChallenge.phone;
  }

  if (!targetPhone) {
    return jsonNoStore(
      {
        ok: false,
        code: "VALIDATION_ERROR",
        fieldErrors: { phone: "PHONE_REQUIRED" },
      },
      400
    );
  }

  const resolvedLocale = bodyLocale ?? existingChallenge?.locale ?? "sw";

  const result = await requestOtpForFlow({
    phone: targetPhone,
    flow,
    locale: resolvedLocale,
  });

  if (!result.ok) {
    const message =
      result.code === "PHONE_NOT_REGISTERED"
        ? resolvedLocale === "en"
          ? "Mobile number not found. Please register."
          : "Namba ya simu haijapatikana. Tafadhali jisajili."
        : undefined;

    return jsonNoStore(
      {
        ok: false,
        code: result.code,
        ...(message ? { message } : {}),
        ...(result.retryAfterSeconds
          ? { retryAfterSeconds: result.retryAfterSeconds }
          : {}),
      },
      result.status
    );
  }

  const challengeJwt = await createOtpChallengeJwt({
    phone: result.data.phone,
    purpose: result.data.purpose,
    locale: result.data.locale,
    expiresAtMs: result.data.expiresAtMs,
    devOtp: result.data.devOtp,
  });

  const redirectPrefix = resolvedLocale === "en" ? "/en" : "";
  const response = jsonNoStore({
    ok: true,
    flow,
    maskedPhone: result.data.maskedPhone,
    expiresAtMs: result.data.expiresAtMs,
    redirectTo: `${redirectPrefix}/verify-otp?flow=${flow}`,
    ...(isDevOtpDisplayEnabled() && result.data.devOtp
      ? { devOtp: result.data.devOtp }
      : {}),
  });

  setOtpChallengeCookie(response, challengeJwt);
  return response;
}
