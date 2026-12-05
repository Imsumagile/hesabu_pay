"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { loginInputSchema } from "@/domain/validation/schemas";
import { Link } from "@/i18n/navigation";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface LoginFormProps {
  resetSuccess?: boolean;
  sessionExpired?: boolean;
}

export function LoginForm({
  resetSuccess = false,
  sessionExpired = false,
}: LoginFormProps) {
  const t = useTranslations("auth");

  const [hydrated, setHydrated] = useState(false);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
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

    const parsed = loginInputSchema.safeParse({ phone, password });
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
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, password }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        fieldErrors?: Record<string, string>;
        redirectTo?: string;
      };

      if (!res.ok || !data.ok) {
        if (data.fieldErrors) {
          const mapped: Record<string, string> = {};
          for (const [k, v] of Object.entries(data.fieldErrors)) {
            mapped[k] = translateError(v);
          }
          setFieldErrors(mapped);
        } else {
          setServerError(translateError(data.code || "INVALID_CREDENTIALS"));
        }
        setIsSubmitting(false);
        return;
      }

      window.location.assign(data.redirectTo || "/app");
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
          {t("login.badge")}
        </span>
        <CardTitle className="text-2xl font-extrabold text-[#0B0F19]">
          {t("login.title")}
        </CardTitle>
        <p className="text-sm leading-relaxed text-[#4B5563]">
          {t("login.subtitle")}
        </p>
      </CardHeader>

      <CardContent>
        {resetSuccess && !serverError && (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-sm text-[#065F46]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            <span>{t("login.resetSuccess")}</span>
          </div>
        )}

        {sessionExpired && !serverError && !resetSuccess && (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-sm text-[#92400E]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t("login.sessionExpired")}</span>
          </div>
        )}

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
            <Label htmlFor="login-phone">{t("login.phoneLabel")}</Label>
            <Input
              id="login-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              className="font-financial"
              placeholder={t("login.phonePlaceholder")}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={Boolean(fieldErrors.phone)}
            />
            {fieldErrors.phone && (
              <p className="text-xs font-medium text-[#991B1B]">
                {fieldErrors.phone}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="login-password">{t("login.passwordLabel")}</Label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-[#0F766E] hover:underline"
              >
                {t("login.forgotLink")}
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              name="password"
              autoComplete="current-password"
              placeholder={t("login.passwordPlaceholder")}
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

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="mt-2 h-12 w-full text-base"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("login.submitting")}
              </>
            ) : (
              <>
                {t("login.submit")}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        <div className="mt-6 border-t border-[#E5E7EB] pt-5 text-center text-sm text-[#4B5563]">
          {t("login.noAccount")}{" "}
          <Link
            href="/register"
            className="font-semibold text-[#0F766E] hover:underline"
          >
            {t("login.registerLink")}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
