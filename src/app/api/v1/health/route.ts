import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "hesabu-pay",
    timezone: "Africa/Dar_es_Salaam",
  });
}
