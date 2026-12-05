"use client";

import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { AppLocale } from "@/i18n/routing";

export function LanguageToggle({ className }: { className?: string }) {
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();

  const switchLocale = (nextLocale: AppLocale) => {
    if (nextLocale === locale) return;
    router.replace(pathname, { locale: nextLocale });
  };

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] p-0.5 text-xs font-semibold",
        className
      )}
      role="group"
      aria-label="Language switcher"
    >
      <button
        type="button"
        onClick={() => switchLocale("sw")}
        className={cn(
          "rounded-md px-2.5 py-1.5 transition-colors",
          locale === "sw"
            ? "bg-[#0B0F19] text-white shadow-sm"
            : "text-[#4B5563] hover:text-[#0B0F19]"
        )}
        aria-pressed={locale === "sw"}
      >
        SW
      </button>
      <button
        type="button"
        onClick={() => switchLocale("en")}
        className={cn(
          "rounded-md px-2.5 py-1.5 transition-colors",
          locale === "en"
            ? "bg-[#0B0F19] text-white shadow-sm"
            : "text-[#4B5563] hover:text-[#0B0F19]"
        )}
        aria-pressed={locale === "en"}
      >
        EN
      </button>
    </div>
  );
}
