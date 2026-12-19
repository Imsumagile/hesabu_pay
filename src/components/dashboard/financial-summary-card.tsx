"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff } from "lucide-react";
import { formatTzsAmount } from "@/lib/dates";
import { CollectionProgressRing } from "./collection-progress-ring";

const VISIBILITY_STORAGE_KEY = "hesabu_hide_balances";

export function FinancialSummaryCard({
  collectedToday,
  expectedToday,
  outstandingToday,
}: {
  collectedToday: number;
  expectedToday: number;
  outstandingToday: number;
}) {
  const t = useTranslations("dashboard.home");
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VISIBILITY_STORAGE_KEY);
      if (saved === "true") setHidden(true);
    } catch {
      // Ignore storage errors
    }
  }, []);

  function toggleHidden() {
    setHidden((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(VISIBILITY_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  const collectedDisplay = hidden
    ? "TZS ••••••"
    : `TZS ${formatTzsAmount(collectedToday)}`;
  const expectedDisplay = hidden
    ? "TZS ••••••"
    : `TZS ${formatTzsAmount(expectedToday)}`;
  const outstandingDisplay = hidden
    ? "TZS ••••••"
    : `TZS ${formatTzsAmount(outstandingToday)}`;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#071C35] p-5 text-white shadow-sm sm:p-6">
      {/* Subtle Decorative Teal Contour Lines */}
      <svg
        className="pointer-events-none absolute -right-8 -top-8 h-56 w-72 opacity-25"
        viewBox="0 0 300 220"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M20 180 C 90 120, 140 160, 220 70 C 255 32, 285 20, 310 25"
          stroke="#5EEAD4"
          strokeWidth="1.2"
        />
        <path
          d="M35 205 C 105 145, 160 180, 240 90 C 270 55, 295 45, 315 50"
          stroke="#5EEAD4"
          strokeWidth="1.2"
        />
        <path
          d="M55 225 C 125 165, 180 198, 260 110 C 285 82, 305 72, 325 75"
          stroke="#5EEAD4"
          strokeWidth="1.2"
        />
        <path
          d="M0 155 C 75 95, 125 135, 205 45 C 240 8, 270 0, 295 5"
          stroke="#5EEAD4"
          strokeWidth="1.2"
        />
      </svg>

      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-slate-300">
              {t("collectedTodayLabel")}
            </span>
            <button
              type="button"
              onClick={toggleHidden}
              aria-label={hidden ? t("showBalances") : t("hideBalances")}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4]"
            >
              {hidden ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          <p className="font-financial mt-1.5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {collectedDisplay}
          </p>

          <p className="mt-1.5 text-sm text-slate-300">
            {t("ofExpectedLabel", { amount: expectedDisplay })}
          </p>
        </div>

        <CollectionProgressRing
          collected={collectedToday}
          expected={expectedToday}
          size={92}
          strokeWidth={9}
          ariaLabel={t("progressAria")}
        />
      </div>

      {/* Mobile Integrated Outstanding Footer */}
      <div className="relative z-10 mt-4 flex items-center justify-between border-t border-white/15 pt-3.5 lg:hidden">
        <span className="text-sm text-slate-300">{t("outstandingLabel")}</span>
        <span className="font-financial text-lg font-bold text-white">
          {outstandingDisplay}
        </span>
      </div>
    </div>
  );
}
