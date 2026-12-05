import { NextRequest } from "next/server";
import {
  clearSessionCookie,
  getAuthenticatedOwnerFromRequest,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { jsonNoStore } from "../_helpers";

export async function GET(request: NextRequest) {
  const owner = await getAuthenticatedOwnerFromRequest(request);

  if (!owner) {
    const response = jsonNoStore({ authenticated: false }, 401);
    if (request.cookies.has(SESSION_COOKIE_NAME)) {
      clearSessionCookie(response);
    }
    return response;
  }

  return jsonNoStore({
    authenticated: true,
    owner: {
      id: owner.id,
      name: owner.name,
      phone: owner.phone,
      language: owner.language,
      smsEnabled: owner.smsEnabled,
      expiresAt: owner.expiresAt,
    },
  });
}
