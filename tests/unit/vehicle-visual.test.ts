import { describe, expect, it } from "vitest";
import {
  VEHICLE_VISUAL_MAP,
  getVehicleVisualSrc,
  normalizeVehicleVisualCategory,
} from "@/components/fleet/vehicle-visual";

describe("VehicleVisual mapping and fallbacks", () => {
  it("maps all 4 supported categories to their dedicated WebP asset", () => {
    expect(VEHICLE_VISUAL_MAP).toEqual({
      BODA: "/images/vehicles/boda.webp",
      BAJAJI: "/images/vehicles/bajaji.webp",
      DALADALA: "/images/vehicles/bus.webp",
      OTHER: "/images/vehicles/other.webp",
    });

    expect(getVehicleVisualSrc("BODA")).toBe("/images/vehicles/boda.webp");
    expect(getVehicleVisualSrc("BAJAJI")).toBe("/images/vehicles/bajaji.webp");
    expect(getVehicleVisualSrc("DALADALA")).toBe("/images/vehicles/bus.webp");
    expect(getVehicleVisualSrc("OTHER")).toBe("/images/vehicles/other.webp");
  });

  it("handles case-insensitive input and unknown/missing categories with OTHER fallback", () => {
    expect(normalizeVehicleVisualCategory("boda")).toBe("BODA");
    expect(getVehicleVisualSrc("daladala")).toBe("/images/vehicles/bus.webp");

    expect(normalizeVehicleVisualCategory("TAXI")).toBeNull();
    expect(normalizeVehicleVisualCategory(null)).toBeNull();
    expect(getVehicleVisualSrc("TAXI")).toBe("/images/vehicles/other.webp");
    expect(getVehicleVisualSrc(undefined)).toBe("/images/vehicles/other.webp");
    expect(getVehicleVisualSrc("")).toBe("/images/vehicles/other.webp");
  });
});
