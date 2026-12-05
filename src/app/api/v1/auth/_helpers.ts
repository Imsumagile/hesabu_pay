import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { validateCsrfOrigin } from "@/lib/auth/csrf";

export function jsonNoStore(
  body: Record<string, unknown>,
  status: number = 200
): NextResponse {
  const response = NextResponse.json(body, { status });
  response.headers.set("Cache-Control", "no-store, max-age=0");
  return response;
}

export function enforcePostSecurity(request: NextRequest): NextResponse | null {
  if (!validateCsrfOrigin(request)) {
    return jsonNoStore(
      { ok: false, code: "CSRF_ORIGIN_MISMATCH" },
      403
    );
  }
  return null;
}

export function getClientIp(request: NextRequest): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "127.0.0.1";
}

export async function parseJsonBody(
  request: NextRequest
): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  try {
    const body = await request.json();
    return { ok: true, body };
  } catch {
    return {
      ok: false,
      response: jsonNoStore({ ok: false, code: "INVALID_JSON" }, 400),
    };
  }
}

export function formatZodErrorResponse(error: ZodError): NextResponse {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return jsonNoStore(
    {
      ok: false,
      code: "VALIDATION_ERROR",
      fieldErrors,
    },
    400
  );
}
