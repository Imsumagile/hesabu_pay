/**
 * Masks E.164 phone numbers for least-privilege administrator display
 * (e.g., +255712345678 -> +255712***678).
 */
export function maskPhoneForAdmin(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 6) return "***";
  if (trimmed.length <= 9) {
    return `${trimmed.slice(0, 3)}***${trimmed.slice(-2)}`;
  }
  return `${trimmed.slice(0, 7)}***${trimmed.slice(-3)}`;
}

/**
 * Sanitizes internal provider or runtime errors so stack traces,
 * credentials, or connection strings are never surfaced in the admin UI.
 */
export function sanitizeErrorSummary(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const firstLine = raw.split(/\r?\n/)[0]?.trim() ?? "";
  if (!firstLine) return null;
  const redacted = firstLine
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[REDACTED_DB_URL]")
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1[REDACTED]")
    .replace(/(api[_-]?key|secret|password|token)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]");
  return redacted.length > 220 ? `${redacted.slice(0, 217)}...` : redacted;
}
