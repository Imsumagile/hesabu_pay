import { NextRequest } from "next/server";
import { dailyEntryPostSchema, dateOnlySchema } from "@/domain/validation/schemas";
import { getAuthenticatedOwnerFromRequest } from "@/lib/auth";
import {
  getDailyEntryData,
  markObligationMissed,
  recordDailyPayment,
} from "@/lib/ledger/service";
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

  const rawDate = request.nextUrl.searchParams.get("date");
  let validatedDate: string | undefined;

  if (rawDate) {
    const parsedDate = dateOnlySchema.safeParse(rawDate);
    if (!parsedDate.success) {
      return formatZodErrorResponse(parsedDate.error);
    }
    validatedDate = parsedDate.data;
  }

  const data = await getDailyEntryData(owner.id, validatedDate);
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

  const validated = dailyEntryPostSchema.safeParse(parsed.body);
  if (!validated.success) {
    return formatZodErrorResponse(validated.error);
  }

  if (validated.data.action === "PAY") {
    const result = await recordDailyPayment({
      ownerId: owner.id,
      vehicleId: validated.data.vehicleId,
      dateStr: validated.data.date,
      paidAmount: validated.data.paidAmount,
      method: validated.data.method,
      handedOverById: validated.data.handedOverById,
      note: validated.data.note,
      idempotencyKey: validated.data.idempotencyKey,
    });

    if (!result.ok) {
      return jsonNoStore({ ok: false, code: result.code }, result.status);
    }

    return jsonNoStore(
      { ok: true, ...result.data },
      result.data.duplicate ? 200 : 201
    );
  }

  const missedResult = await markObligationMissed({
    ownerId: owner.id,
    vehicleId: validated.data.vehicleId,
    dateStr: validated.data.date,
    note: validated.data.note,
  });

  if (!missedResult.ok) {
    return jsonNoStore(
      { ok: false, code: missedResult.code },
      missedResult.status
    );
  }

  return jsonNoStore({ ok: true, ...missedResult.data });
}
