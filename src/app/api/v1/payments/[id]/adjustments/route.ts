import { NextRequest } from "next/server";
import { createAdjustmentInputSchema } from "@/domain/validation/schemas";
import { getAuthenticatedOwnerFromRequest } from "@/lib/auth";
import { createPaymentAdjustment } from "@/lib/ledger/service";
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

  const validated = createAdjustmentInputSchema.safeParse(parsed.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const { id: paymentId } = await context.params;
  const result = await createPaymentAdjustment({
    ownerId: owner.id,
    paymentId,
    deltaAmount: validated.data.deltaAmount,
    reason: validated.data.reason,
    notifyCrew: validated.data.notifyCrew,
  });

  if (!result.ok) {
    return jsonNoStore({ ok: false, code: result.code }, result.status);
  }

  return jsonNoStore({ ok: true, ...result.data }, 201);
}
