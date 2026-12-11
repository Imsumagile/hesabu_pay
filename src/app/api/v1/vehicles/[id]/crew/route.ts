import { NextRequest } from "next/server";
import {
  assignCrewInputSchema,
  unassignCrewInputSchema,
} from "@/domain/validation/schemas";
import { getAuthenticatedOwnerFromRequest } from "@/lib/auth";
import {
  archiveCrewAssignment,
  assignVehicleCrew,
} from "@/lib/fleet/service";
import {
  enforcePostSecurity,
  formatZodErrorResponse,
  jsonNoStore,
  parseJsonBody,
} from "@/app/api/v1/auth/_helpers";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = enforcePostSecurity(request);
  if (csrfError) return csrfError;

  const owner = await getAuthenticatedOwnerFromRequest(request);
  if (!owner) {
    return jsonNoStore({ ok: false, code: "UNAUTHORIZED" }, 401);
  }

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = assignCrewInputSchema.safeParse(parsed.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const { id } = await context.params;
  const result = await assignVehicleCrew({
    ownerId: owner.id,
    vehicleId: id,
    ...validated.data,
  });

  if (!result.ok) {
    return jsonNoStore({ ok: false, code: result.code }, result.status);
  }

  return jsonNoStore({ ok: true, ...result.data }, 201);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = enforcePostSecurity(request);
  if (csrfError) return csrfError;

  const owner = await getAuthenticatedOwnerFromRequest(request);
  if (!owner) {
    return jsonNoStore({ ok: false, code: "UNAUTHORIZED" }, 401);
  }

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = unassignCrewInputSchema.safeParse(parsed.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const { id } = await context.params;
  const result = await archiveCrewAssignment({
    ownerId: owner.id,
    vehicleId: id,
    assignmentId: validated.data.assignmentId,
  });

  if (!result.ok) {
    return jsonNoStore({ ok: false, code: result.code }, result.status);
  }

  return jsonNoStore({ ok: true, archived: true });
}
