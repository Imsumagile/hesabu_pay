"use client";

import { CheckCircle2, Clock, MinusCircle, XCircle, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type PaymentObligationStatus =
  | "PAID"
  | "PARTIAL"
  | "PENDING"
  | "MISSED"
  | "REST_DAY"
  | "INACTIVE_GARAGE";

export function PaymentStatusBadge({
  status,
  label,
  className,
}: {
  status: PaymentObligationStatus;
  label: string;
  className?: string;
}) {
  const styles: Record<
    PaymentObligationStatus,
    { bg: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    PAID: {
      bg: "bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]",
      icon: CheckCircle2,
    },
    PARTIAL: {
      bg: "bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]",
      icon: AlertCircle,
    },
    PENDING: {
      bg: "bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]",
      icon: Clock,
    },
    MISSED: {
      bg: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]",
      icon: XCircle,
    },
    REST_DAY: {
      bg: "bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]",
      icon: MinusCircle,
    },
    INACTIVE_GARAGE: {
      bg: "bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]",
      icon: MinusCircle,
    },
  };

  const config = styles[status] ?? styles.PENDING;
  const Icon = config.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold",
        config.bg,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
