"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface SettingsViewProps {
  initialName: string;
  phone: string;
  initialLanguage: "sw" | "en";
  initialSmsEnabled: boolean;
}

export function SettingsView({
  initialName,
  phone,
  initialLanguage,
  initialSmsEnabled,
}: SettingsViewProps) {
  const t = useTranslations("settings");
  const tAuth = useTranslations("auth");
  const router = useRouter();
  const pathname = usePathname();

  const [name, setName] = useState(initialName);
  const [language, setLanguage] = useState<"sw" | "en">(initialLanguage);
  const [smsEnabled, setSmsEnabled] = useState(initialSmsEnabled);
  const [isSaving, setIsSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    setSavedToast(false);

    if (name.trim().length < 2) {
      setErrorBanner(tAuth("errors.NAME_REQUIRED"));
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/v1/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), language, smsEnabled }),
      });

      const data = (await res.json()) as { ok: boolean; code?: string };
      if (!res.ok || !data.ok) {
        setErrorBanner(tAuth("errors.GENERIC_ERROR"));
      } else {
        setSavedToast(true);
        if (language !== initialLanguage) {
          router.replace(pathname, { locale: language });
        } else {
          router.refresh();
        }
      }
    } catch {
      setErrorBanner(tAuth("errors.GENERIC_ERROR"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#1F2937] bg-[#0B0F19] p-6 text-white">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
          {t("eyebrow")}
        </span>
        <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-300">{t("subtitle")}</p>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="text-base">{t("title")}</CardTitle>
        </CardHeader>
        <CardContent>
          {savedToast && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-sm text-[#065F46]"
            >
              <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
              <span>{t("savedToast")}</span>
            </div>
          )}

          {errorBanner && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm text-[#991B1B]"
            >
              <AlertCircle className="h-4 w-4" />
              <span>{errorBanner}</span>
            </div>
          )}

          <form onSubmit={handleSave} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="set-name">{t("nameLabel")}</Label>
              <Input
                id="set-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-phone">{t("phoneLabel")}</Label>
              <Input
                id="set-phone"
                value={phone}
                disabled
                className="font-financial bg-[#FAFAFA]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-lang">{t("languageLabel")}</Label>
              <select
                id="set-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as "sw" | "en")}
                className="flex h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-base"
              >
                <option value="sw">{tAuth("register.langSw")}</option>
                <option value="en">{tAuth("register.langEn")}</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
              <input
                type="checkbox"
                checked={smsEnabled}
                onChange={(e) => setSmsEnabled(e.target.checked)}
                className="mt-1 h-5 w-5 rounded border-[#D1D5DB] text-[#0F766E]"
              />
              <div>
                <p className="text-sm font-bold text-[#0B0F19]">
                  {t("smsTitle")}
                </p>
                <p className="mt-0.5 text-xs text-[#4B5563]">{t("smsDesc")}</p>
              </div>
            </label>

            <Button type="submit" disabled={isSaving} className="h-12 px-6">
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("savingBtn")}
                </>
              ) : (
                t("saveBtn")
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
