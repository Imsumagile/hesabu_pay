import { NextRequest } from "next/server";
import { createVehicleExpenseInputSchema } from "@/domain/validation/schemas";
import { getAuthenticatedOwnerFromRequest } from "@/lib/auth";
import { addVehicleExpense } from "@/lib/fleet/service";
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

  const validated = createVehicleExpenseInputSchema.safeParse(parsed.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const { id } = await context.params;
  const result = await addVehicleExpense({
    ownerId: owner.id,
    vehicleId: id,
    ...validated.data,
  });

  if (!result.ok) {
    return jsonNoStore({ ok: false, code: result.code }, result.status);
  }

  return jsonNoStore({ ok: true, ...result.data }, 201);
}
