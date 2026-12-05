export const OTP_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const OTP_LENGTH = 6;
export const OTP_EXPIRY_MINUTES = 10;
export const OTP_EXPIRY_MS = OTP_EXPIRY_MINUTES * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_REQUESTS_PER_WINDOW = 3;
export const OTP_RATE_WINDOW_MINUTES = 15;
export const OTP_RATE_WINDOW_MS = OTP_RATE_WINDOW_MINUTES * 60 * 1000;

export const PENDING_REGISTRATION_EXPIRY_MS = 30 * 60 * 1000;
export const PASSWORD_RESET_TOKEN_EXPIRY_MS = 10 * 60 * 1000;

export const SESSION_DURATION_SECONDS = 3600; // Strictly 1 hour (no sliding expiration)

export const SESSION_COOKIE_NAME = "hesabu_session";
export const OTP_CHALLENGE_COOKIE_NAME = "hesabu_otp_ctx";
export const RESET_AUTH_COOKIE_NAME = "hesabu_pw_reset";

const INSECURE_PLACEHOLDER_SECRETS = new Set([
  "replace-with-32-char-random-secret",
  "generate-a-strong-random-secret",
  "generate-a-strong-random-secret-at-least-32-chars",
]);

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim() ?? "";

  if (!secret || secret.length < 32 || INSECURE_PLACEHOLDER_SECRETS.has(secret)) {
    throw new Error(
      "Invalid or missing AUTH_SECRET: must be a strong random secret of at least 32 characters."
    );
  }

  return secret;
}

export function isDevOtpDisplayEnabled(): boolean {
  if (process.env.NODE_ENV === "production") {
    return false;
  }
  return (
    process.env.NODE_ENV === "development" &&
    process.env.OTP_DEV_DISPLAY === "true"
  );
}

export function getLoginRateLimitConfig(): {
  maxAttempts: number;
  windowMs: number;
} {
  const maxAttempts = Math.max(
    1,
    Number.parseInt(process.env.LOGIN_MAX_ATTEMPTS || "5", 10) || 5
  );
  const windowMinutes = Math.max(
    1,
    Number.parseInt(process.env.LOGIN_WINDOW_MINUTES || "15", 10) || 15
  );
  return {
    maxAttempts,
    windowMs: windowMinutes * 60 * 1000,
  };
}
