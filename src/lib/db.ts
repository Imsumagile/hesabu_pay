import { PrismaClient } from "@prisma/client";

export interface QueryMetricsAccumulator {
  count: number;
  dbTimeMs: number;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  __hesabuQueryMetrics?: QueryMetricsAccumulator;
};

const enableMetrics = process.env.HESABU_QUERY_METRICS === "1";

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: enableMetrics
      ? [{ emit: "event", level: "query" }, "error"]
      : process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });

if (enableMetrics) {
  (db as unknown as { $on: (e: string, cb: (ev: { duration: number }) => void) => void }).$on(
    "query",
    (e) => {
      if (globalForPrisma.__hesabuQueryMetrics) {
        globalForPrisma.__hesabuQueryMetrics.count += 1;
        globalForPrisma.__hesabuQueryMetrics.dbTimeMs += e.duration;
      }
    }
  );
}

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}

export async function measureDbOperation<T>(
  fn: () => Promise<T>
): Promise<{ result: T; totalMs: number; queryCount: number; dbTimeMs: number }> {
  const acc: QueryMetricsAccumulator = { count: 0, dbTimeMs: 0 };
  globalForPrisma.__hesabuQueryMetrics = acc;
  const start = performance.now();
  try {
    const result = await fn();
    const totalMs = performance.now() - start;
    return {
      result,
      totalMs,
      queryCount: acc.count,
      dbTimeMs: acc.dbTimeMs,
    };
  } finally {
    globalForPrisma.__hesabuQueryMetrics = undefined;
  }
}
