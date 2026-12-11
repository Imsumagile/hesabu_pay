import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { sanitizeErrorSummary } from "./privacy";

export const TRACKED_CRON_JOBS = [
  "generate-obligations",
  "owner-reminders",
  "retry-sms",
] as const;

export type TrackedCronJobName = (typeof TRACKED_CRON_JOBS)[number];

/**
 * Wraps a scheduled cron handler so execution start, duration, status,
 * summary, and sanitized errors are persisted in JobExecution.
 */
export async function trackJobExecution<T>(
  jobName: TrackedCronJobName,
  fn: () => Promise<T>
): Promise<T> {
  const startedAt = new Date();
  const row = await db.jobExecution.create({
    data: {
      jobName,
      status: "RUNNING",
      startedAt,
    },
    select: { id: true },
  });

  try {
    const result = await fn();
    const finishedAt = new Date();
    await db.jobExecution.update({
      where: { id: row.id },
      data: {
        status: "SUCCESS",
        finishedAt,
        durationMs: Math.max(0, finishedAt.getTime() - startedAt.getTime()),
        summary: result as Prisma.InputJsonValue,
      },
    });
    return result;
  } catch (err) {
    const finishedAt = new Date();
    const message = err instanceof Error ? err.message : String(err);
    await db.jobExecution.update({
      where: { id: row.id },
      data: {
        status: "FAILED",
        finishedAt,
        durationMs: Math.max(0, finishedAt.getTime() - startedAt.getTime()),
        errorSummary: sanitizeErrorSummary(message) ?? "Job execution failed",
      },
    });
    throw err;
  }
}

export async function getSystemHealthOverview() {
  const checkedAt = new Date();
  let dbConnected = false;
  let dbLatencyMs: number | null = null;
  let dbError: string | null = null;

  const t0 = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
    dbConnected = true;
    dbLatencyMs = Date.now() - t0;
  } catch (err) {
    dbConnected = false;
    dbLatencyMs = Date.now() - t0;
    dbError = sanitizeErrorSummary(
      err instanceof Error ? err.message : String(err)
    );
  }

  const [pendingBacklog, failedCount, jobStats] = await Promise.all([
    db.notification.count({ where: { status: "QUEUED" } }),
    db.notification.count({ where: { status: "FAILED" } }),
    Promise.all(
      TRACKED_CRON_JOBS.map(async (jobName) => {
        const [latest, lastSuccess, lastFailed] = await Promise.all([
          db.jobExecution.findFirst({
            where: { jobName },
            orderBy: { startedAt: "desc" },
          }),
          db.jobExecution.findFirst({
            where: { jobName, status: "SUCCESS" },
            orderBy: { startedAt: "desc" },
            select: { startedAt: true },
          }),
          db.jobExecution.findFirst({
            where: { jobName, status: "FAILED" },
            orderBy: { startedAt: "desc" },
            select: { startedAt: true, errorSummary: true },
          }),
        ]);

        return {
          jobName,
          status: latest?.status ?? "NOT_YET_EXECUTED",
          lastExecutedAt: latest?.startedAt.toISOString() ?? null,
          lastSuccessAt: lastSuccess?.startedAt.toISOString() ?? null,
          lastFailedAt: lastFailed?.startedAt.toISOString() ?? null,
          durationMs: latest?.durationMs ?? null,
          summary: latest?.summary ?? null,
          sanitizedError: latest?.errorSummary ?? lastFailed?.errorSummary ?? null,
        };
      })
    ),
  ]);

  return {
    applicationStatus: dbConnected ? "HEALTHY" : "DEGRADED",
    database: {
      connected: dbConnected,
      latencyMs: dbLatencyMs,
      lastCheckedAt: checkedAt.toISOString(),
      error: dbError,
    },
    notifications: {
      pendingBacklog,
      failedCount,
    },
    jobs: jobStats,
  };
}
