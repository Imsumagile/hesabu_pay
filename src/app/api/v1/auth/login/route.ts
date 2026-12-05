import { NextRequest } from "next/server";
import { loginInputSchema } from "@/domain/validation/schemas";
import { authenticateWithPassword, setSessionCookie } from "@/lib/auth";
import {
  enforcePostSecurity,
  formatZodErrorResponse,
  getClientIp,
  jsonNoStore,
  parseJsonBody,
} from "../_helpers";

export async function POST(request: NextRequest) {
  const csrfError = enforcePostSecurity(request);
  if (csrfError) return csrfError;

  const parsedBody = await parseJsonBody(request);
  if (!parsedBody.ok) return parsedBody.response;

  const validated = loginInputSchema.safeParse(parsedBody.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const ipAddress = getClientIp(request);
  const result = await authenticateWithPassword({
    phone: validated.data.phone,
    password: validated.data.password,
    ipAddress,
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

  const prefix = result.data.owner.language === "en" ? "/en" : "";
  const response = jsonNoStore({
    ok: true,
    owner: {
      id: result.data.owner.id,
      name: result.data.owner.name,
      phone: result.data.owner.phone,
      language: result.data.owner.language,
    },
    redirectTo: `${prefix}/app`,
  });

  setSessionCookie(response, result.data.sessionToken);
  return response;
}
