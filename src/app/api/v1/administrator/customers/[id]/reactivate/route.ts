import { NextRequest } from "next/server";
import { z } from "zod";
import {
  enforcePostSecurity,
  formatZodErrorResponse,
  jsonNoStore,
  parseJsonBody,
} from "@/app/api/v1/auth/_helpers";
import { reactivateCustomerAccount } from "@/lib/admin/customers-service";
import { requireAdminApiSession } from "@/lib/admin/session";

const reactivateSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Reactivation reason must be at least 5 characters."),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = enforcePostSecurity(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminApiSession(request, [
    "SUPER_ADMIN",
    "SUPPORT_ADMIN",
    "OPERATIONS_ADMIN",
  ]);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const validation = reactivateSchema.safeParse(parsed.body);
  if (!validation.success) {
    return formatZodErrorResponse(validation.error);
  }

  const { id } = await context.params;
  const result = await reactivateCustomerAccount({
    admin: auth.admin,
    customerId: id,
    reason: validation.data.reason,
  });

  if (!result.ok) {
    return jsonNoStore({ ok: false, code: result.code }, result.status);
  }

  return jsonNoStore({ ok: true, status: result.status });
}
