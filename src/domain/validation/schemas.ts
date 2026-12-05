import { z } from "zod";
import { normalizeTzPhone } from "@/lib/phone";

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
