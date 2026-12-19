"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { registerInputSchema } from "@/domain/validation/schemas";
import { Link } from "@/i18n/navigation";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AppLocale } from "@/i18n/routing";

export function RegisterForm() {
  const t = useTranslations("auth");
  const currentLocale = useLocale() as AppLocale;

  const [hydrated, setHydrated] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [language, setLanguage] = useState<"sw" | "en">(currentLocale);
  const [pdpaConsent, setPdpaConsent] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const translateError = (code: string): string => {
    return t.has(`errors.${code}`) ? t(`errors.${code}`) : t("errors.GENERIC_ERROR");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFieldErrors({});
    setServerError(null);

    const parsed = registerInputSchema.safeParse({
      name,
      phone,
      password,
      confirmPassword,
      language,
      pdpaConsent,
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
      const res = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          password,
          confirmPassword,
          language,
          pdpaConsent,
        }),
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
          setServerError(translateError(data.code || "GENERIC_ERROR"));
        }
        setIsSubmitting(false);
        return;
      }

      window.location.assign(data.redirectTo || "/verify-otp?flow=register");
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
          {t("register.badge")}
        </span>
        <CardTitle className="text-2xl font-extrabold text-[#0B0F19]">
          {t("register.title")}
        </CardTitle>
        <p className="text-sm leading-relaxed text-[#4B5563]">
          {t("register.subtitle")}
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
            <Label htmlFor="reg-name">{t("register.nameLabel")}</Label>
            <Input
              id="reg-name"
              name="name"
              autoComplete="name"
              placeholder={t("register.namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
            />
            {fieldErrors.name && (
              <p className="text-xs font-medium text-[#991B1B]">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-phone">{t("register.phoneLabel")}</Label>
            <Input
              id="reg-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              className="font-financial"
              placeholder={t("register.phonePlaceholder")}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              aria-invalid={Boolean(fieldErrors.phone)}
            />
            <p className="text-xs text-[#6B7280]">{t("register.phoneHint")}</p>
            {fieldErrors.phone && (
              <p className="text-xs font-medium text-[#991B1B]">
                {fieldErrors.phone}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-password">{t("register.passwordLabel")}</Label>
            <PasswordInput
              id="reg-password"
              name="password"
              autoComplete="new-password"
              placeholder={t("register.passwordPlaceholder")}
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
            <Label htmlFor="reg-confirm-password">
              {t("register.confirmPasswordLabel")}
            </Label>
            <PasswordInput
              id="reg-confirm-password"
              name="confirmPassword"
              autoComplete="new-password"
              placeholder={t("register.confirmPasswordPlaceholder")}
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

          <div className="space-y-1.5">
            <Label htmlFor="reg-language">{t("register.languageLabel")}</Label>
            <select
              id="reg-language"
              name="language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as "sw" | "en")}
              className="flex h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-base text-[#0B0F19] shadow-sm focus-visible:border-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/20"
            >
              <option value="sw">{t("register.langSw")}</option>
              <option value="en">{t("register.langEn")}</option>
            </select>
          </div>

          <div className="space-y-1.5 pt-1">
            <label
              htmlFor="reg-pdpa"
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5 text-xs leading-relaxed text-[#374151]"
            >
              <input
                id="reg-pdpa"
                name="pdpaConsent"
                type="checkbox"
                checked={pdpaConsent}
                onChange={(e) => setPdpaConsent(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-[#D1D5DB] text-[#0F766E] focus:ring-[#0F766E]"
              />
              <span>
                {t("register.pdpaLabel")}{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  className="font-semibold text-[#0F766E] hover:underline"
                >
                  {t("register.privacyLink")}
                </Link>{" "}
                &bull;{" "}
                <Link
                  href="/terms"
                  target="_blank"
                  className="font-semibold text-[#0F766E] hover:underline"
                >
                  {t("register.termsLink")}
                </Link>
              </span>
            </label>
            {fieldErrors.pdpaConsent && (
              <p className="text-xs font-medium text-[#991B1B]">
                {fieldErrors.pdpaConsent}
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
                {t("register.submitting")}
              </>
            ) : (
              <>
                {t("register.submit")}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        <div className="mt-6 border-t border-[#E5E7EB] pt-5 text-center text-sm text-[#4B5563]">
          {t("register.haveAccount")}{" "}
          <Link
            href="/login"
            className="font-semibold text-[#0F766E] hover:underline"
          >
            {t("register.loginLink")}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
