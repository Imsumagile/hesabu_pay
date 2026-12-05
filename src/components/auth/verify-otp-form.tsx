"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  RefreshCw,
  Terminal,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AppLocale } from "@/i18n/routing";

interface VerifyOtpFormProps {
  flow: "register" | "recovery";
  maskedPhone: string;
  initialExpiresAtMs: number;
  initialDevOtp?: string;
}

function formatRemainingTime(remainingSeconds: number): string {
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function VerifyOtpForm({
  flow,
  maskedPhone,
  initialExpiresAtMs,
  initialDevOtp,
}: VerifyOtpFormProps) {
  const t = useTranslations("auth");
  const locale = useLocale() as AppLocale;

  const inputRef = useRef<HTMLInputElement>(null);
  const [hydrated, setHydrated] = useState(false);
  const [code, setCode] = useState("");
  const [expiresAtMs, setExpiresAtMs] = useState(initialExpiresAtMs);
  const [remainingSeconds, setRemainingSeconds] = useState(600);
  const [resendCooldown, setResendCooldown] = useState(30);
  const [devOtp, setDevOtp] = useState<string | undefined>(initialDevOtp);
  const [copied, setCopied] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    setHydrated(true);
    setRemainingSeconds(
      Math.max(0, Math.floor((initialExpiresAtMs - Date.now()) / 1000))
    );
    // Preserve & uppercase any OTP characters typed on slow 3G before React hydration completed
    const domVal = inputRef.current?.value;
    if (domVal) {
      const normalized = domVal
        .replace(/[^a-zA-Z0-9]/g, "")
        .toUpperCase()
        .slice(0, 6);
      if (normalized) {
        setCode(normalized);
      }
    }
  }, [initialExpiresAtMs]);

  useEffect(() => {
    const updateTimers = () => {
      setRemainingSeconds(
        Math.max(0, Math.floor((expiresAtMs - Date.now()) / 1000))
      );
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    };

    const timer = window.setInterval(updateTimers, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAtMs]);

  const translateError = (errCode: string, remainingAttempts?: number): string => {
    if (errCode === "INVALID_OTP_CODE" && remainingAttempts !== undefined) {
      return t("errors.INVALID_OTP_CODE", { remaining: remainingAttempts });
    }
    return t.has(`errors.${errCode}`)
      ? t(`errors.${errCode}`)
      : t("errors.GENERIC_ERROR");
  };

  const handleCodeChange = (raw: string) => {
    const cleaned = raw
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 6);
    setCode(cleaned);
  };

  const handleCopyDevOtp = async () => {
    if (!devOtp) return;
    try {
      await navigator.clipboard.writeText(devOtp);
    } catch {
      // Fallback for non-HTTPS IP contexts in local dev
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (code.length !== 6) {
      setErrorMessage(t("errors.INVALID_OTP_FORMAT"));
      return;
    }

    setIsVerifying(true);
    try {
      const res = await fetch("/api/v1/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, flow }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        remainingAttempts?: number;
        redirectTo?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorMessage(
          translateError(
            data.code || "INVALID_OR_EXPIRED_OTP",
            data.remainingAttempts
          )
        );
        setIsVerifying(false);
        return;
      }

      window.location.assign(
        data.redirectTo || (flow === "register" ? "/app" : "/reset-password")
      );
    } catch {
      setErrorMessage(t("errors.GENERIC_ERROR"));
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || isResending) return;
    setErrorMessage(null);
    setInfoMessage(null);
    setIsResending(true);

    try {
      const res = await fetch("/api/v1/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flow, locale }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        expiresAtMs?: number;
        devOtp?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorMessage(translateError(data.code || "GENERIC_ERROR"));
        setIsResending(false);
        return;
      }

      if (data.expiresAtMs) {
        setExpiresAtMs(data.expiresAtMs);
        setRemainingSeconds(
          Math.max(0, Math.floor((data.expiresAtMs - Date.now()) / 1000))
        );
      }
      if (data.devOtp) {
        setDevOtp(data.devOtp);
      }
      setCode("");
      setResendCooldown(60);
      setInfoMessage(t("verifyOtp.resentSuccess"));
    } catch {
      setErrorMessage(t("errors.GENERIC_ERROR"));
    } finally {
      setIsResending(false);
    }
  };

  const isExpired = remainingSeconds <= 0;

  return (
    <Card
      data-hydrated={hydrated ? "true" : "false"}
      className="border-[#E5E7EB] shadow-sm"
    >
      <CardHeader className="space-y-2 pb-4">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-md border border-[#0F766E]/25 bg-[#0F766E]/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-[#0F766E]">
          {flow === "register"
            ? t("verifyOtp.badgeRegister")
            : t("verifyOtp.badgeRecovery")}
        </span>
        <CardTitle className="text-2xl font-extrabold text-[#0B0F19]">
          {flow === "register"
            ? t("verifyOtp.titleRegister")
            : t("verifyOtp.titleRecovery")}
        </CardTitle>
        <p className="text-sm leading-relaxed text-[#4B5563]">
          {t("verifyOtp.subtitle")}{" "}
          <span className="font-financial font-semibold text-[#0B0F19]">
            {maskedPhone}
          </span>
        </p>
      </CardHeader>

      <CardContent>
        {/* Development-Only OTP Display Box */}
        {devOtp && (
          <div
            data-testid="dev-otp-banner"
            className="mb-5 rounded-xl border border-[#1F2937] bg-[#0B0F19] p-4 text-white"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
                <Terminal className="h-3.5 w-3.5" />
                {t("verifyOtp.devBoxTitle")}
              </span>
              <button
                type="button"
                onClick={handleCopyDevOtp}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#111827] px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#10B981]" />
                    {t("verifyOtp.copiedBtn")}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {t("verifyOtp.copyBtn")}
                  </>
                )}
              </button>
            </div>
            <p
              data-testid="dev-otp-code"
              className="font-financial mt-2 text-2xl font-extrabold tracking-[0.28em] text-white"
            >
              {devOtp}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              {t("verifyOtp.devBoxDesc")}
            </p>
          </div>
        )}

        {/* Remaining Validity Indicator */}
        <div className="mb-4 flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#4B5563]">
            <Clock className="h-3.5 w-3.5 text-[#0F766E]" />
            {t("verifyOtp.validityLabel")}
          </span>
          {isExpired ? (
            <span className="font-semibold text-[#991B1B]">
              {t("verifyOtp.expiredBadge")}
            </span>
          ) : (
            <span className="font-financial font-bold text-[#0B0F19]">
              {formatRemainingTime(remainingSeconds)}
            </span>
          )}
        </div>

        {infoMessage && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-sm text-[#065F46]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            <span>{infoMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="otp-code">{t("verifyOtp.codeLabel")}</Label>
            <Input
              ref={inputRef}
              id="otp-code"
              name="code"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder={t("verifyOtp.codePlaceholder")}
              value={code}
              onChange={(e) => handleCodeChange(e.target.value)}
              className="font-financial h-14 text-center text-xl font-bold uppercase tracking-[0.35em]"
            />
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={isVerifying || code.length !== 6}
            className="h-12 w-full text-base"
          >
            {isVerifying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("verifyOtp.submitting")}
              </>
            ) : (
              t("verifyOtp.submit")
            )}
          </Button>
        </form>

        <div className="mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={handleResend}
            disabled={resendCooldown > 0 || isResending}
            className="h-12 w-full"
          >
            {isResending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("verifyOtp.resending")}
              </>
            ) : resendCooldown > 0 ? (
              t("verifyOtp.resendIn", { seconds: resendCooldown })
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                {t("verifyOtp.resend")}
              </>
            )}
          </Button>
        </div>

        <div className="mt-6 border-t border-[#E5E7EB] pt-4 text-center text-sm">
          <Link
            href={flow === "register" ? "/register" : "/login"}
            className="font-semibold text-[#0F766E] hover:underline"
          >
            {flow === "register"
              ? t("verifyOtp.backToRegister")
              : t("verifyOtp.backToLogin")}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
