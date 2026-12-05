import { NextRequest } from "next/server";
import { resetPasswordInputSchema } from "@/domain/validation/schemas";
import {
  clearOtpChallengeCookie,
  clearPasswordResetCookie,
  clearSessionCookie,
  RESET_AUTH_COOKIE_NAME,
  resetPasswordWithToken,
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

  const validated = resetPasswordInputSchema.safeParse(parsedBody.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const cookieResetToken =
    request.cookies.get(RESET_AUTH_COOKIE_NAME)?.value ?? "";

  const result = await resetPasswordWithToken({
    rawResetToken: cookieResetToken,
    newPassword: validated.data.password,
  });

  if (!result.ok) {
    const errorRes = jsonNoStore(
      { ok: false, code: result.code },
      result.status
    );
    clearPasswordResetCookie(errorRes);
    return errorRes;
  }

  const response = jsonNoStore({
    ok: true,
    redirectTo: "/login?reset=success",
  });

  clearPasswordResetCookie(response);
  clearOtpChallengeCookie(response);
  clearSessionCookie(response);
  return response;
}
