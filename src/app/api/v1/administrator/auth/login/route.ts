import { NextRequest } from "next/server";
import { z } from "zod";
import {
  enforcePostSecurity,
  formatZodErrorResponse,
  getClientIp,
  jsonNoStore,
  parseJsonBody,
} from "@/app/api/v1/auth/_helpers";
import { loginAdminWithPassword } from "@/lib/admin/auth-service";
import { setAdminSessionCookie } from "@/lib/admin/session";

const adminLoginSchema = z.object({
  email: z.string().email("Valid email address is required."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(request: NextRequest) {
  const csrfError = enforcePostSecurity(request);
  if (csrfError) return csrfError;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const validation = adminLoginSchema.safeParse(parsed.body);
  if (!validation.success) {
    return formatZodErrorResponse(validation.error);
  }

  const result = await loginAdminWithPassword({
    email: validation.data.email,
    password: validation.data.password,
    ipAddress: getClientIp(request),
  });

  if (!result.ok) {
    const response = jsonNoStore(
      {
        ok: false,
        code: result.code,
        message:
          result.code === "ADMIN_LOGIN_RATE_LIMITED"
            ? "Too many login attempts. Please wait and try again."
            : "Invalid credentials.",
        ...(result.retryAfterSeconds
          ? { retryAfterSeconds: result.retryAfterSeconds }
          : {}),
      },
      result.status
    );
    if (result.retryAfterSeconds) {
      response.headers.set("Retry-After", String(result.retryAfterSeconds));
    }
    return response;
  }

  const response = jsonNoStore({
    ok: true,
    admin: result.data.admin,
  });
  setAdminSessionCookie(response, result.data.sessionToken);
  return response;
}
