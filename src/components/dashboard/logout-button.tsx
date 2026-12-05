"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AppLocale } from "@/i18n/routing";

export function LogoutButton() {
  const t = useTranslations("dashboard.nav");
  const locale = useLocale() as AppLocale;
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoggingOut(true);
    try {
      await fetch("/api/v1/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
    } finally {
      const prefix = locale === "en" ? "/en" : "";
      window.location.assign(`${prefix}/login`);
    }
  };

  return (
    <form action="/api/v1/auth/logout" method="POST" onSubmit={handleLogout}>
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={isLoggingOut}
        data-testid="logout-button"
        className="h-10 gap-1.5 px-3.5 text-xs font-semibold"
      >
        {isLoggingOut ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {t("loggingOut")}
          </>
        ) : (
          <>
            <LogOut className="h-3.5 w-3.5" />
            {t("logout")}
          </>
        )}
      </Button>
    </form>
  );
}
