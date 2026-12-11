import { NextRequest } from "next/server";
import { createVehicleInputSchema } from "@/domain/validation/schemas";
import { getAuthenticatedOwnerFromRequest } from "@/lib/auth";
import {
  createVehicleWithAgreement,
  listOwnerVehicles,
} from "@/lib/fleet/service";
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

  const vehicles = await listOwnerVehicles(owner.id);
  return jsonNoStore({ ok: true, vehicles });
}

export async function POST(request: NextRequest) {
  const csrfError = enforcePostSecurity(request);
  if (csrfError) return csrfError;

  const owner = await getAuthenticatedOwnerFromRequest(request);
  if (!owner) {
    return jsonNoStore({ ok: false, code: "UNAUTHORIZED" }, 401);
  }

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = createVehicleInputSchema.safeParse(parsed.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const result = await createVehicleWithAgreement({
    ownerId: owner.id,
    ...validated.data,
  });

  if (!result.ok) {
    return jsonNoStore({ ok: false, code: result.code }, result.status);
  }

  return jsonNoStore(
    {
      ok: true,
      vehicle: result.data,
    },
    201
  );
}
