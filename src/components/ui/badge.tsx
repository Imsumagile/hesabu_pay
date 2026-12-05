import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        paid: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
        partial: "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
        missed: "bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]",
        neutral: "bg-[#F3F4F6] text-[#374151] border-[#D1D5DB]",
        teal: "bg-[#0F766E]/10 text-[#0F766E] border-[#0F766E]/25",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
