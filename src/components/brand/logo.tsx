import { cn } from "@/lib/utils";

interface LogoProps {
  dark?: boolean;
  compact?: boolean;
  className?: string;
}

export function Logo({ dark = false, compact = false, className }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F766E] text-white shadow-sm ring-1 ring-inset ring-white/15">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="3.5"
            y="3.5"
            width="17"
            height="17"
            rx="4"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M8 8.5H16M8 12H13M8 15.5H11"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="15.5" cy="15.5" r="2" fill="#10B981" />
        </svg>
      </span>
      {!compact && (
        <span
          className={cn(
            "text-lg font-bold tracking-tight",
            dark ? "text-white" : "text-[#0B0F19]"
          )}
        >
          Hesabu<span className="text-[#0F766E]">Pay</span>
        </span>
      )}
    </span>
  );
}
