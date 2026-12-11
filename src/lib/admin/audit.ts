import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export interface RecordAdminAuditInput {
  adminId?: string | null;
  adminEmail?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  outcome: "SUCCESS" | "FAILURE";
  reason?: string | null;
  previousStatus?: string | null;
  newStatus?: string | null;
  metadata?: Prisma.InputJsonValue;
}

/**
 * Appends an immutable administrator audit event.
 * Never store passwords, OTP codes, session tokens, or secrets in metadata.
 */
export async function recordAdminAuditLog(
  input: RecordAdminAuditInput,
  executor: Prisma.TransactionClient | typeof db = db
) {
  return executor.adminAuditLog.create({
    data: {
      adminId: input.adminId ?? null,
      adminEmail: input.adminEmail ?? null,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      outcome: input.outcome,
      reason: input.reason ?? null,
      previousStatus: input.previousStatus ?? null,
      newStatus: input.newStatus ?? null,
      metadata: input.metadata,
    },
    select: { id: true },
  });
}
