"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { tzPhoneSchema } from "@/domain/validation/schemas";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AppLocale } from "@/i18n/routing";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const locale = useLocale() as AppLocale;

  const [hydrated, setHydrated] = useState(false);
  const [phone, setPhone] = useState("");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const translateError = (code: string): string => {
    return t.has(`errors.${code}`)
      ? t(`errors.${code}`)
      : t("errors.GENERIC_ERROR");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorCode(null);
    setErrorMessage(null);

    const parsedPhone = tzPhoneSchema.safeParse(phone);
    if (!parsedPhone.success) {
      const firstIssue =
        parsedPhone.error.issues[0]?.message || "INVALID_TZ_PHONE";
      setErrorCode(firstIssue);
      setErrorMessage(translateError(firstIssue));
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/v1/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          flow: "recovery",
          locale,
        }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        redirectTo?: string;
      };

      if (!res.ok || !data.ok) {
        const resolvedCode = data.code || "GENERIC_ERROR";
        setErrorCode(resolvedCode);
        setErrorMessage(translateError(resolvedCode));
        setIsSubmitting(false);
        return;
      }

      window.location.assign(data.redirectTo || "/verify-otp?flow=recovery");
    } catch {
      setErrorCode("GENERIC_ERROR");
      setErrorMessage(t("errors.GENERIC_ERROR"));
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
          {t("forgot.badge")}
        </span>
        <CardTitle className="text-2xl font-extrabold text-[#0B0F19]">
          {t("forgot.title")}
        </CardTitle>
        <p className="text-sm leading-relaxed text-[#4B5563]">
          {t("forgot.subtitle")}
        </p>
      </CardHeader>

      <CardContent>
        {errorMessage && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1.5">
              <p>{errorMessage}</p>
              {errorCode === "PHONE_NOT_REGISTERED" && (
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1 font-bold text-[#0F766E] underline underline-offset-2"
                >
                  {t("forgot.registerCta")}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="forgot-phone">{t("forgot.phoneLabel")}</Label>
            <Input
              id="forgot-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              className="font-financial"
              placeholder={t("forgot.phonePlaceholder")}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <p className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3 text-xs leading-relaxed text-[#4B5563]">
            {t("forgot.privacyNote")}
          </p>

          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="h-12 w-full text-base"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("forgot.submitting")}
              </>
            ) : (
              <>
                {t("forgot.submit")}
                <ArrowRight className="h-4 w-4" />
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
            {t("forgot.backToLogin")}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
