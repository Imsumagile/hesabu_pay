import { z } from "zod";
import { isValidDateOnlyString } from "@/lib/dates";
import { normalizeTzPhone } from "@/lib/phone";

export function normalizePlateNumber(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, "")
    .replace(/\s+/g, " ");
}

export const tzPhoneSchema = z
  .string()
  .trim()
  .min(1, "PHONE_REQUIRED")
  .transform((val, ctx) => {
    const normalized = normalizeTzPhone(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "INVALID_TZ_PHONE",
      });
      return z.NEVER;
    }
    return normalized;
  });

export const passwordSchema = z
  .string()
  .min(8, "PASSWORD_TOO_SHORT")
  .max(128, "PASSWORD_TOO_LONG");

export const localeSchema = z.enum(["sw", "en"]).default("sw");

export const registerInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "NAME_REQUIRED")
      .max(120, "NAME_TOO_LONG"),
    phone: tzPhoneSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "CONFIRM_PASSWORD_REQUIRED"),
    language: localeSchema,
    pdpaConsent: z.boolean().refine((val) => val === true, {
      message: "PDPA_CONSENT_REQUIRED",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "PASSWORDS_DO_NOT_MATCH",
  });

export const loginInputSchema = z.object({
  phone: tzPhoneSchema,
  password: z.string().min(1, "PASSWORD_REQUIRED").max(128, "PASSWORD_TOO_LONG"),
});

export const requestOtpInputSchema = z.object({
  phone: tzPhoneSchema.optional(),
  flow: z.enum(["register", "recovery"]),
  locale: localeSchema.optional(),
});

export const verifyOtpInputSchema = z.object({
  phone: tzPhoneSchema.optional(),
  flow: z.enum(["register", "recovery"]).optional(),
  code: z
    .string()
    .trim()
    .transform((s) => s.replace(/\s+/g, "").toUpperCase())
    .refine((s) => /^[A-Z0-9]{6}$/.test(s), {
      message: "INVALID_OTP_FORMAT",
    }),
});

export const resetPasswordInputSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "CONFIRM_PASSWORD_REQUIRED"),
    resetToken: z.string().min(1).optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "PASSWORDS_DO_NOT_MATCH",
  });

// ============================================================================
// Fleet, Configurable Agreements, Crew & Vehicle Expenses Schemas
// ============================================================================

export const vehicleTypeSchema = z.enum([
  "BODA",
  "BAJAJI",
  "DALADALA",
  "OTHER",
]);

export const vehicleStatusSchema = z.enum([
  "ACTIVE",
  "MAINTENANCE",
  "INACTIVE",
]);

export const agreementFrequencySchema = z.enum([
  "DAILY",
  "WEEKLY",
  "MONTHLY",
]);

export const crewRoleSchema = z.enum(["DRIVER", "CONDUCTOR"]);

export const expenseCategorySchema = z.enum([
  "FUEL",
  "REPAIR",
  "FINE",
  "INSURANCE_LICENSE",
  "OTHER",
]);

export const dateOnlySchema = z
  .string()
  .trim()
  .refine((val) => isValidDateOnlyString(val), {
    message: "INVALID_DATE",
  });

export const plateNumberSchema = z
  .string()
  .trim()
  .min(1, "PLATE_REQUIRED")
  .transform((val) => normalizePlateNumber(val))
  .refine((val) => val.length >= 4 && val.length <= 18 && /[A-Z]/.test(val) && /\d/.test(val), {
    message: "INVALID_PLATE_NUMBER",
  });

export const tzsPositiveAmountSchema = z
  .number({ invalid_type_error: "INVALID_AMOUNT" })
  .int("AMOUNT_MUST_BE_INTEGER")
  .min(500, "AMOUNT_TOO_LOW")
  .max(100_000_000, "AMOUNT_TOO_HIGH");

export const tzsNonNegativeAmountSchema = z
  .number({ invalid_type_error: "INVALID_AMOUNT" })
  .int("AMOUNT_MUST_BE_INTEGER")
  .min(0, "AMOUNT_NEGATIVE")
  .max(500_000_000, "AMOUNT_TOO_HIGH");

export const agreementConfigSchema = z
  .object({
    agreedAmount: tzsPositiveAmountSchema,
    frequency: agreementFrequencySchema.default("DAILY"),
    restDays: z
      .array(z.number().int().min(1).max(7))
      .default([])
      .transform((arr) => Array.from(new Set(arr)).sort((a, b) => a - b)),
    dueDayOfWeek: z.number().int().min(1).max(7).nullable().optional(),
    dueDayOfMonth: z.number().int().min(1).max(31).nullable().optional(),
    effectiveFrom: dateOnlySchema.optional(),
    notes: z
      .string()
      .trim()
      .max(500, "NOTES_TOO_LONG")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined)),
  })
  .superRefine((data, ctx) => {
    if (data.frequency === "DAILY" && data.restDays.length >= 7) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["restDays"],
        message: "ALL_DAYS_REST_INVALID",
      });
    }
    if (data.frequency === "WEEKLY" && !data.dueDayOfWeek) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dueDayOfWeek"],
        message: "DUE_DAY_OF_WEEK_REQUIRED",
      });
    }
    if (data.frequency === "MONTHLY" && !data.dueDayOfMonth) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dueDayOfMonth"],
        message: "DUE_DAY_OF_MONTH_REQUIRED",
      });
    }
  });

export const createVehicleInputSchema = z.object({
  type: vehicleTypeSchema,
  plateNumber: plateNumberSchema,
  nickname: z
    .string()
    .trim()
    .max(80, "NICKNAME_TOO_LONG")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  status: vehicleStatusSchema.default("ACTIVE"),
  openingArrearsBalance: tzsNonNegativeAmountSchema.default(0),
  agreement: agreementConfigSchema,
});

export const updateVehicleInputSchema = z
  .object({
    type: vehicleTypeSchema.optional(),
    plateNumber: plateNumberSchema.optional(),
    nickname: z
      .string()
      .trim()
      .max(80, "NICKNAME_TOO_LONG")
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
    status: vehicleStatusSchema.optional(),
    openingArrearsBalance: tzsNonNegativeAmountSchema.optional(),
  })
  .refine((obj) => Object.values(obj).some((v) => v !== undefined), {
    message: "NO_FIELDS_TO_UPDATE",
  });

export const assignCrewInputSchema = z.object({
  role: crewRoleSchema,
  name: z
    .string()
    .trim()
    .min(2, "CREW_NAME_REQUIRED")
    .max(120, "NAME_TOO_LONG"),
  phone: tzPhoneSchema,
  nationalId: z
    .string()
    .trim()
    .max(40, "NATIONAL_ID_TOO_LONG")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  startDate: dateOnlySchema.optional(),
});

export const unassignCrewInputSchema = z.object({
  assignmentId: z.string().min(1, "ASSIGNMENT_ID_REQUIRED"),
});

export const createVehicleExpenseInputSchema = z.object({
  category: expenseCategorySchema,
  amount: tzsPositiveAmountSchema,
  date: dateOnlySchema.optional(),
  note: z
    .string()
    .trim()
    .max(300, "NOTES_TOO_LONG")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

// ============================================================================
// Daily Hesabu Entry & Audited Adjustments Schemas
// ============================================================================

export const paymentMethodSchema = z.enum(["CASH", "MOBILE_MONEY"]);

export const recordPaymentActionSchema = z.object({
  action: z.literal("PAY"),
  vehicleId: z.string().min(1, "VEHICLE_ID_REQUIRED"),
  date: dateOnlySchema,
  paidAmount: z
    .number({ invalid_type_error: "INVALID_AMOUNT" })
    .int("AMOUNT_MUST_BE_INTEGER")
    .min(100, "PAYMENT_TOO_LOW")
    .max(100_000_000, "AMOUNT_TOO_HIGH"),
  method: paymentMethodSchema.default("CASH"),
  handedOverById: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  note: z
    .string()
    .trim()
    .max(300, "NOTES_TOO_LONG")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  idempotencyKey: z
    .string()
    .trim()
    .min(8, "IDEMPOTENCY_KEY_REQUIRED")
    .max(128, "IDEMPOTENCY_KEY_TOO_LONG"),
});

export const markMissedActionSchema = z.object({
  action: z.literal("MARK_MISSED"),
  vehicleId: z.string().min(1, "VEHICLE_ID_REQUIRED"),
  date: dateOnlySchema,
  note: z
    .string()
    .trim()
    .max(300, "NOTES_TOO_LONG")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const dailyEntryPostSchema = z.discriminatedUnion("action", [
  recordPaymentActionSchema,
  markMissedActionSchema,
]);

export const createAdjustmentInputSchema = z.object({
  deltaAmount: z
    .number({ invalid_type_error: "INVALID_AMOUNT" })
    .int("AMOUNT_MUST_BE_INTEGER")
    .refine((n) => n !== 0, { message: "ADJUSTMENT_ZERO_INVALID" })
    .refine((n) => Math.abs(n) <= 100_000_000, {
      message: "AMOUNT_TOO_HIGH",
    }),
  reason: z
    .string()
    .trim()
    .min(3, "ADJUSTMENT_REASON_REQUIRED")
    .max(300, "NOTES_TOO_LONG"),
  notifyCrew: z.boolean().default(false),
});

export const createFleetExpenseInputSchema = createVehicleExpenseInputSchema.extend({
  vehicleId: z.string().min(1, "VEHICLE_ID_REQUIRED"),
});

export const updateOwnerSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "NAME_REQUIRED")
    .max(120, "NAME_TOO_LONG"),
  language: z.enum(["sw", "en"]),
  smsEnabled: z.boolean(),
});

