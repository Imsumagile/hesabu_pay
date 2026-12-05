"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, ArrowLeft, Check, Loader2 } from "lucide-react";
import { resetPasswordInputSchema } from "@/domain/validation/schemas";
import { Link } from "@/i18n/navigation";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import type { AppLocale } from "@/i18n/routing";

export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const locale = useLocale() as AppLocale;

  const [hydrated, setHydrated] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const translateError = (code: string): string => {
    return t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.GENERIC_ERROR");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFieldErrors({});
    setServerError(null);

    const parsed = resetPasswordInputSchema.safeParse({
      password,
      confirmPassword,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "form";
        if (!nextErrors[key]) {
          nextErrors[key] = translateError(issue.message);
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmPassword }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        fieldErrors?: Record<string, string>;
      };

      if (!res.ok || !data.ok) {
        if (data.fieldErrors) {
          const mapped: Record<string, string> = {};
          for (const [k, v] of Object.entries(data.fieldErrors)) {
            mapped[k] = translateError(v);
          }
          setFieldErrors(mapped);
        } else {
          setServerError(
            translateError(data.code || "RESET_SESSION_INVALID_OR_EXPIRED")
          );
        }
        setIsSubmitting(false);
        return;
      }

      const prefix = locale === "en" ? "/en" : "";
      window.location.assign(`${prefix}/login?reset=success`);
    } catch {
      setServerError(t("errors.GENERIC_ERROR"));
      setIsSubmitting(false);
    }
  };

  return (
    <Card
      data-hydrated={hydrated ? "true" : "false"}
      className="border-[#E5E7EB] shadow-sm"
    >
      <CardHeader className="space-y-2 pb-4">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-md border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-[#0F766E]">
          {t("reset.badge")}
        </span>
        <CardTitle className="text-2xl font-extrabold text-[#0B0F19]">
          {t("reset.title")}
        </CardTitle>
        <p className="text-sm leading-relaxed text-[#4B5563]">
          {t("reset.subtitle")}
        </p>
      </CardHeader>

      <CardContent>
        {serverError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-password">{t("reset.passwordLabel")}</Label>
            <PasswordInput
              id="reset-password"
              name="password"
              autoComplete="new-password"
              placeholder={t("reset.passwordPlaceholder")}
              showLabel={t("password.show")}
              hideLabel={t("password.hide")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
            />
            {fieldErrors.password && (
              <p className="text-xs font-medium text-[#991B1B]">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm-password">
              {t("reset.confirmPasswordLabel")}
            </Label>
            <PasswordInput
              id="reset-confirm-password"
              name="confirmPassword"
              autoComplete="new-password"
              placeholder={t("reset.confirmPasswordPlaceholder")}
              showLabel={t("password.show")}
              hideLabel={t("password.hide")}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
            />
            {fieldErrors.confirmPassword && (
              <p className="text-xs font-medium text-[#991B1B]">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="mt-2 h-12 w-full text-base"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("reset.submitting")}
              </>
            ) : (
              <>
                <Check className="h-4 w-4" />
                {t("reset.submit")}
              </>
            )}
          </Button>
        </form>

        <div className="mt-6 border-t border-[#E5E7EB] pt-4 text-center text-sm">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("reset.backToLogin")}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
