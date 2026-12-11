import { NextRequest, NextResponse } from "next/server";
import { dateOnlySchema } from "@/domain/validation/schemas";
import { getAuthenticatedOwnerFromRequest } from "@/lib/auth";
import {
  buildFinancialReportCsv,
  getOwnerFinancialReport,
} from "@/lib/reports/service";
import { jsonNoStore } from "@/app/api/v1/auth/_helpers";

export async function GET(request: NextRequest) {
  const owner = await getAuthenticatedOwnerFromRequest(request);
  if (!owner) {
    return jsonNoStore({ ok: false, code: "UNAUTHORIZED" }, 401);
  }

  const params = request.nextUrl.searchParams;
  const rawFrom = params.get("from");
  const rawTo = params.get("to");
  const format = params.get("format");

  const fromDate =
    rawFrom && dateOnlySchema.safeParse(rawFrom).success ? rawFrom : undefined;
  const toDate =
    rawTo && dateOnlySchema.safeParse(rawTo).success ? rawTo : undefined;

  const report = await getOwnerFinancialReport(owner.id, { fromDate, toDate });

  if (format === "csv") {
    const csv = buildFinancialReportCsv(report);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="hesabu-pay-report-${report.fromDate}-to-${report.toDate}.csv"`,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  }

  return jsonNoStore({ ok: true, ...report });
}
