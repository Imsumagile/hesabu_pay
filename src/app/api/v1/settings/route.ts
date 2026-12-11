import { NextRequest } from "next/server";
import { updateOwnerSettingsSchema } from "@/domain/validation/schemas";
import { getAuthenticatedOwnerFromRequest } from "@/lib/auth";
import { updateOwnerSettings } from "@/lib/reports/service";
import {
  enforcePostSecurity,
  formatZodErrorResponse,
  jsonNoStore,
  parseJsonBody,
} from "@/app/api/v1/auth/_helpers";

export async function GET(request: NextRequest) {
  const owner = await getAuthenticatedOwnerFromRequest(request);
  if (!owner) {
    return jsonNoStore({ ok: false, code: "UNAUTHORIZED" }, 401);
  }

  return jsonNoStore({
    ok: true,
    settings: {
      name: owner.name,
      phone: owner.phone,
      language: owner.language,
      smsEnabled: owner.smsEnabled,
    },
  });
}

export async function PATCH(request: NextRequest) {
  const csrfError = enforcePostSecurity(request);
  if (csrfError) return csrfError;

  const owner = await getAuthenticatedOwnerFromRequest(request);
  if (!owner) {
    return jsonNoStore({ ok: false, code: "UNAUTHORIZED" }, 401);
  }

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = updateOwnerSettingsSchema.safeParse(parsed.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const updated = await updateOwnerSettings({
    ownerId: owner.id,
    ...validated.data,
  });

  return jsonNoStore({ ok: true, settings: updated });
}
