"use client";

import { cn } from "@/lib/utils";

export type DailyStatusFilter =
  | "ALL"
  | "PENDING"
  | "PARTIAL"
  | "PAID"
  | "MISSED";

export function PaymentFilterChips({
  value,
  onChange,
  counts,
  labels,
}: {
  value: DailyStatusFilter;
  onChange: (next: DailyStatusFilter) => void;
  counts: Record<DailyStatusFilter, number>;
  labels: Record<DailyStatusFilter, string>;
}) {
  const options: DailyStatusFilter[] = [
    "ALL",
    "PENDING",
    "PARTIAL",
    "PAID",
    "MISSED",
  ];

  return (
    <div
      role="tablist"
      aria-label="Payment status filter"
      className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0"
    >
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt)}
            className={cn(
              "inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]",
              active
                ? "border-[#0F766E] bg-[#0F766E] text-white shadow-xs"
                : "border-[#E2E8F0] bg-white text-[#0B0F19] hover:border-[#0F766E]/40 hover:bg-[#F8FAFC]"
            )}
          >
            <span>{labels[opt]}</span>
            {opt !== "ALL" && (
              <span
                className={cn(
                  "font-financial rounded-full px-1.5 py-0.5 text-[10px]",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-[#F8FAFC] text-[#64748B]"
                )}
              >
                {counts[opt]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
