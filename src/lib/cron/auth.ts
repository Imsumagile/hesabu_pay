import crypto from "node:crypto";
import { NextRequest } from "next/server";

export function verifyCronBearer(request: NextRequest): boolean {
  const expected = process.env.CRON_SECRET?.trim() ?? "";
  if (!expected || expected === "replace-with-cron-bearer-secret") {
    return false;
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return false;
  }

  const provided = authHeader.slice(7).trim();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) {
    return false;
  }

  return crypto.timingSafeEqual(a, b);
}
