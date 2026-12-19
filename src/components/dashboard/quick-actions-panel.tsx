"use client";

import { Bus, ChevronRight, Coins, FileText } from "lucide-react";
import { Link } from "@/i18n/navigation";

export function QuickActionsPanel({
  labels,
}: {
  labels: {
    title: string;
    addExpense: string;
    addVehicle: string;
    viewArrears: string;
  };
}) {
  const actions = [
    { href: "/app/expenses", label: labels.addExpense, icon: Coins },
    { href: "/app/vehicles", label: labels.addVehicle, icon: Bus },
    { href: "/app/arrears", label: labels.viewArrears, icon: FileText },
  ] as const;

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
      <h2 className="mb-3.5 text-base font-bold text-[#0B0F19]">
        {labels.title}
      </h2>

      <div className="space-y-2.5">
        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-[52px] items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0B0F19] transition-colors duration-150 hover:border-[#0F766E]/40 hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E6F7F4] text-[#0F766E]">
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.label}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#64748B]" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
