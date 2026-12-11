import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hesabu Pay — Fleet & Hesabu Ledger",
    short_name: "Hesabu Pay",
    description:
      "Daily hesabu, arrears, expenses, and net-profit ledger for Tanzanian commercial vehicle owners.",
    start_url: "/app",
    display: "standalone",
    background_color: "#FAFAFA",
    theme_color: "#0F766E",
    orientation: "portrait",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
