import { NextRequest } from "next/server";
import {
  createFleetExpenseInputSchema,
  dateOnlySchema,
  expenseCategorySchema,
} from "@/domain/validation/schemas";
import { getAuthenticatedOwnerFromRequest } from "@/lib/auth";
import { addVehicleExpense } from "@/lib/fleet/service";
import { listOwnerExpenses } from "@/lib/reports/service";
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

  const params = request.nextUrl.searchParams;
  const vehicleId = params.get("vehicleId") || undefined;
  const rawCat = params.get("category");
  const rawFrom = params.get("from");
  const rawTo = params.get("to");

  const category =
    rawCat && expenseCategorySchema.safeParse(rawCat).success
      ? expenseCategorySchema.parse(rawCat)
      : undefined;
  const fromDate =
    rawFrom && dateOnlySchema.safeParse(rawFrom).success ? rawFrom : undefined;
  const toDate =
    rawTo && dateOnlySchema.safeParse(rawTo).success ? rawTo : undefined;

  const data = await listOwnerExpenses(owner.id, {
    vehicleId,
    category,
    fromDate,
    toDate,
  });

  return jsonNoStore({ ok: true, ...data });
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

  const validated = createFleetExpenseInputSchema.safeParse(parsed.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  const result = await addVehicleExpense({
    ownerId: owner.id,
    ...validated.data,
  });

  if (!result.ok) {
    return jsonNoStore({ ok: false, code: result.code }, result.status);
  }

  return jsonNoStore({ ok: true, ...result.data }, 201);
}
