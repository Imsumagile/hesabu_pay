export const ADMIN_SESSION_COOKIE_NAME = "hesabu_admin_session";
export const ADMIN_SESSION_DURATION_SECONDS = 3600; // Strictly 1 hour

export type AdminRoleType =
  | "SUPER_ADMIN"
  | "SUPPORT_ADMIN"
  | "OPERATIONS_ADMIN"
  | "FINANCE_ADMIN"
  | "READ_ONLY_ADMIN";

export function getAdminLoginRateLimitConfig(): {
  maxAttempts: number;
  windowMs: number;
} {
  const maxAttempts = Math.max(
    1,
    Number.parseInt(process.env.ADMIN_LOGIN_MAX_ATTEMPTS || "5", 10) || 5
  );
  const windowMinutes = Math.max(
    1,
    Number.parseInt(process.env.ADMIN_LOGIN_WINDOW_MINUTES || "15", 10) || 15
  );
  return {
    maxAttempts,
    windowMs: windowMinutes * 60 * 1000,
  };
}
