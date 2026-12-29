"use client";

import * as React from "react";
import Image from "next/image";
import { Bus } from "lucide-react";
import { cn } from "@/lib/utils";

export type VehicleVisualCategory = "BODA" | "BAJAJI" | "DALADALA" | "OTHER";

export const VEHICLE_VISUAL_MAP: Record<VehicleVisualCategory, string> = {
  BODA: "/images/vehicles/boda.webp",
  BAJAJI: "/images/vehicles/bajaji.webp",
  DALADALA: "/images/vehicles/bus.webp",
  OTHER: "/images/vehicles/other.webp",
};

const FALLBACK_VISUAL_SRC = VEHICLE_VISUAL_MAP.OTHER;

const DEFAULT_ALT_BY_CATEGORY: Record<VehicleVisualCategory, string> = {
  BODA: "Boda Boda motorcycle",
  BAJAJI: "Bajaji three-wheeler",
  DALADALA: "Daladala minibus",
  OTHER: "Commercial vehicle",
};

export type VehicleVisualSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_CONFIG: Record<
  VehicleVisualSize,
  { px: number; boxClass: string; iconClass: string; padClass: string }
> = {
  xs: { px: 28, boxClass: "h-7 w-7 rounded-lg", iconClass: "h-4 w-4", padClass: "p-0.5" },
  sm: { px: 36, boxClass: "h-9 w-9 rounded-xl", iconClass: "h-4 w-4", padClass: "p-0.5" },
  md: { px: 44, boxClass: "h-11 w-11 rounded-xl", iconClass: "h-5 w-5", padClass: "p-1" },
  lg: { px: 72, boxClass: "h-[72px] w-[72px] rounded-2xl", iconClass: "h-7 w-7", padClass: "p-1.5" },
  xl: { px: 104, boxClass: "h-24 w-24 sm:h-[104px] sm:w-[104px] rounded-2xl", iconClass: "h-9 w-9", padClass: "p-2" },
};

export function normalizeVehicleVisualCategory(
  type?: string | null
): VehicleVisualCategory | null {
  if (!type) return null;
  const upper = type.toUpperCase();
  if (upper === "BODA" || upper === "BAJAJI" || upper === "DALADALA" || upper === "OTHER") {
    return upper;
  }
  return null;
}

export function getVehicleVisualSrc(type?: string | null): string {
  const category = normalizeVehicleVisualCategory(type);
  return category ? VEHICLE_VISUAL_MAP[category] : FALLBACK_VISUAL_SRC;
}

export interface VehicleVisualProps {
  type?: string | null;
  size?: VehicleVisualSize;
  alt?: string;
  decorative?: boolean;
  priority?: boolean;
  framed?: boolean;
  className?: string;
  imageClassName?: string;
}

export function VehicleVisual({
  type,
  size = "sm",
  alt,
  decorative = false,
  priority = false,
  framed = true,
  className,
  imageClassName,
}: VehicleVisualProps) {
  const [hasError, setHasError] = React.useState(false);
  const category = normalizeVehicleVisualCategory(type);
  const src = getVehicleVisualSrc(type);
  const { px, boxClass, iconClass, padClass } = SIZE_CONFIG[size];

  React.useEffect(() => {
    setHasError(false);
  }, [src]);

  const resolvedAlt = decorative
    ? ""
    : alt ?? (category ? DEFAULT_ALT_BY_CATEGORY[category] : DEFAULT_ALT_BY_CATEGORY.OTHER);

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden select-none",
        boxClass,
        framed && "border border-[#E2E8F0] bg-[#F8FAFC]",
        padClass,
        className
      )}
      aria-hidden={decorative ? true : undefined}
    >
      {hasError ? (
        <Bus className={cn("text-[#0F766E]", iconClass)} aria-hidden="true" />
      ) : (
        <Image
          src={src}
          alt={resolvedAlt}
          width={px}
          height={px}
          sizes={`${px}px`}
          priority={priority}
          loading={priority ? undefined : "lazy"}
          onError={() => setHasError(true)}
          className={cn("h-full w-full object-contain", imageClassName)}
        />
      )}
    </span>
  );
}
