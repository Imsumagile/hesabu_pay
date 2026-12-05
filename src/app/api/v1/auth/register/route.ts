import { NextRequest } from "next/server";
import { registerInputSchema } from "@/domain/validation/schemas";
import {
  createOtpChallengeJwt,
  initiateRegistration,
  isDevOtpDisplayEnabled,
  setOtpChallengeCookie,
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

  const validated = registerInputSchema.safeParse(parsedBody.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const { name, phone, password, language } = validated.data;

  const result = await initiateRegistration({
    name,
    phone,
    password,
    language,
  });

  if (!result.ok) {
    return jsonNoStore(
      {
        ok: false,
        code: result.code,
        ...(result.retryAfterSeconds
          ? { retryAfterSeconds: result.retryAfterSeconds }
          : {}),
      },
      result.status
    );
  }

  const challengeJwt = await createOtpChallengeJwt({
    phone: result.data.phone,
    purpose: "REGISTRATION",
    locale: result.data.language,
    expiresAtMs: result.data.expiresAtMs,
    devOtp: result.data.devOtp,
  });

  const redirectPrefix = result.data.language === "en" ? "/en" : "";
  const response = jsonNoStore({
    ok: true,
    flow: "register",
    maskedPhone: result.data.maskedPhone,
    expiresAtMs: result.data.expiresAtMs,
    redirectTo: `${redirectPrefix}/verify-otp?flow=register`,
    ...(isDevOtpDisplayEnabled() && result.data.devOtp
      ? { devOtp: result.data.devOtp }
      : {}),
  });

  setOtpChallengeCookie(response, challengeJwt);
  return response;
}
