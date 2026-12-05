import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["sw", "en"],
  defaultLocale: "sw",
  localePrefix: "as-needed",
  localeDetection: false,
});

export type AppLocale = (typeof routing.locales)[number];
