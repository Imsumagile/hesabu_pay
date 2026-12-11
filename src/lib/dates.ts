export const DAR_TIMEZONE = "Africa/Dar_es_Salaam";

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns the current calendar date ("YYYY-MM-DD") in Africa/Dar_es_Salaam (UTC+3).
 */
export function getTodayInDar(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: DAR_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

export function isValidDateOnlyString(dateStr: string): boolean {
  if (!DATE_ONLY_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Converts "YYYY-MM-DD" to a UTC-midnight Date suitable for Prisma @db.Date columns.
 */
export function parseDateOnly(dateStr: string): Date {
  if (!isValidDateOnlyString(dateStr)) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  return new Date(`${dateStr}T00:00:00.000Z`);
}

/**
 * Formats a Prisma @db.Date (UTC midnight Date) back to "YYYY-MM-DD".
 */
export function toDateOnlyString(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Formats "YYYY-MM-DD" or Prisma @db.Date to "DD/MM/YYYY" for Tanzanian display.
 */
export function formatDisplayDate(input: Date | string): string {
  const dateStr = typeof input === "string" ? input : toDateOnlyString(input);
  if (!DATE_ONLY_REGEX.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Adds/subtracts calendar days on a "YYYY-MM-DD" string without DST/timezone drift.
 */
export function addCalendarDays(dateStr: string, deltaDays: number): string {
  const dt = parseDateOnly(dateStr);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return toDateOnlyString(dt);
}

/**
 * Returns ISO weekday (1 = Monday ... 7 = Sunday) for a "YYYY-MM-DD" calendar date.
 */
export function getIsoWeekday(dateStr: string): number {
  const dt = parseDateOnly(dateStr);
  const jsDay = dt.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  return jsDay === 0 ? 7 : jsDay;
}

/**
 * Returns the number of days in the month of "YYYY-MM-DD".
 */
export function getDaysInMonth(dateStr: string): number {
  const [y, m] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * Formats an integer TZS amount with thousand separators (e.g. 30000 -> "30,000").
 */
export function formatTzsAmount(amount: number): string {
  return Math.trunc(amount).toLocaleString("en-US");
}
