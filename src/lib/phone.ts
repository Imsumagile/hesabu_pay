/**
 * Tanzanian Phone Normalization & Formatting Utilities
 * Supported inputs:
 *  - 07XXXXXXXX / 06XXXXXXXX
 *  - 2557XXXXXXXX / 2556XXXXXXXX
 *  - +2557XXXXXXXX / +2556XXXXXXXX
 * Normalized output: +255[67]XXXXXXXX (E.164)
 */

const E164_TZ_MOBILE_REGEX = /^\+255[67]\d{8}$/;

export function normalizeTzPhone(input: string): string | null {
  if (typeof input !== "string") return null;

  // Strip spaces, hyphens, dots, and parentheses
  const cleaned = input.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return null;

  let candidate = cleaned;

  if (/^0[67]\d{8}$/.test(cleaned)) {
    candidate = `+255${cleaned.slice(1)}`;
  } else if (/^255[67]\d{8}$/.test(cleaned)) {
    candidate = `+${cleaned}`;
  } else if (/^\+255[67]\d{8}$/.test(cleaned)) {
    candidate = cleaned;
  } else {
    return null;
  }

  return E164_TZ_MOBILE_REGEX.test(candidate) ? candidate : null;
}

export function isValidTzPhone(input: string): boolean {
  return normalizeTzPhone(input) !== null;
}

export function maskTzPhone(phone: string): string {
  const normalized = normalizeTzPhone(phone) ?? phone;
  if (/^\+255\d{9}$/.test(normalized)) {
    // +255712345678 -> +255 712 ••• 678
    return `${normalized.slice(0, 4)} ${normalized.slice(4, 7)} ••• ${normalized.slice(10)}`;
  }
  return "+255 ••• •••";
}
