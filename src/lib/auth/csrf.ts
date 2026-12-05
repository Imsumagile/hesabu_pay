import { NextRequest } from "next/server";

/**
 * Validates Origin/Host consistency on state-changing POST requests to mitigate CSRF,
 * complementing HTTP-only SameSite=Lax cookies and JSON Content-Type checks.
 */
export function validateCsrfOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    // Non-browser or same-origin requests without Origin header; enforce JSON content-type on body routes
    return true;
  }

  try {
    const originUrl = new URL(origin);
    const forwardedHost = request.headers.get("x-forwarded-host");
    const hostHeader = forwardedHost || request.headers.get("host");

    if (!hostHeader) {
      return false;
    }

    // Compare host (hostname:port) case-insensitively
    return originUrl.host.toLowerCase() === hostHeader.toLowerCase();
  } catch {
    return false;
  }
}
