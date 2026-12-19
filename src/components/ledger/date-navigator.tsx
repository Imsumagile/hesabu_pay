"use client";

import { AlertTriangle, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { addCalendarDays } from "@/lib/dates";
import { cn } from "@/lib/utils";

export function DateNavigator({
  selectedDate,
  todayInDar,
  locale,
  unloggedPastDates,
  onNavigateDate,
  labels,
}: {
  selectedDate: string;
  todayInDar: string;
  locale: "sw" | "en";
  unloggedPastDates: string[];
  onNavigateDate: (dateStr: string) => void;
  labels: {
    prevDay: string;
    nextDay: string;
    todayShortcut: string;
    todayPrefix: string;
    pickDate: string;
    unloggedHint: string;
  };
}) {
  const isToday = selectedDate === todayInDar;
  const dateObj = new Date(`${selectedDate}T12:00:00Z`);

  const desktopFormatted = new Intl.DateTimeFormat(
    locale === "sw" ? "sw-TZ" : "en-GB",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }
  ).format(dateObj);

  const mobileShort = new Intl.DateTimeFormat(
    locale === "sw" ? "sw-TZ" : "en-GB",
    {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }
  ).format(dateObj);

  const mobileLabel = isToday
    ? `${labels.todayPrefix}, ${mobileShort}`
    : desktopFormatted;

  return (
    <div className="space-y-2.5">
      <div className="sticky top-16 z-30 -mx-4 border-b border-[#E2E8F0] bg-[#F8FAFC]/95 px-4 py-2.5 backdrop-blur sm:static sm:mx-0 sm:border-none sm:bg-transparent sm:p-0">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex w-full items-center justify-between rounded-2xl border border-[#E2E8F0] bg-white px-2 py-1.5 shadow-xs sm:w-auto sm:justify-start sm:gap-2">
            <button
              type="button"
              onClick={() => onNavigateDate(addCalendarDays(selectedDate, -1))}
              aria-label={labels.prevDay}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#0B0F19] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <label className="relative flex min-w-0 cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-semibold text-[#0B0F19] hover:bg-[#F8FAFC]">
              <Calendar className="h-4 w-4 shrink-0 text-[#0F766E]" />
              <span className="truncate sm:hidden">{mobileLabel}</span>
              <span className="hidden sm:inline">{desktopFormatted}</span>
              <input
                type="date"
                value={selectedDate}
                max={todayInDar}
                aria-label={labels.pickDate}
                onChange={(e) => {
                  if (e.target.value && e.target.value <= todayInDar) {
                    onNavigateDate(e.target.value);
                  }
                }}
                className="sr-only"
              />
            </label>

            <button
              type="button"
              disabled={isToday}
              onClick={() => onNavigateDate(addCalendarDays(selectedDate, 1))}
              aria-label={labels.nextDay}
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]",
                isToday
                  ? "cursor-not-allowed text-slate-300"
                  : "text-[#0B0F19] hover:bg-[#F8FAFC]"
              )}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {!isToday && (
            <button
              type="button"
              onClick={() => onNavigateDate(todayInDar)}
              className="inline-flex h-10 items-center rounded-xl border border-[#E2E8F0] bg-white px-3.5 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#E6F7F4]"
            >
              {labels.todayShortcut}
            </button>
          )}
        </div>
      </div>

      {unloggedPastDates.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {labels.unloggedHint}
          </span>
          {unloggedPastDates.slice(0, 5).map((d) => (
            <Link
              key={d}
              href={`/app/daily?date=${d}`}
              className={cn(
                "font-financial rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors",
                d === selectedDate
                  ? "border-[#D97706] bg-[#D97706] text-white"
                  : "border-[#FDE68A] bg-white text-[#92400E] hover:bg-amber-50"
              )}
            >
              {d}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
