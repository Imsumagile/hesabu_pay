import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["tests/audit/**/*.ts"],
    fileParallelism: false,
    testTimeout: 600000,
    hookTimeout: 120000,
    server: {
      deps: {
        inline: ["next-intl"],
      },
    },
    env: {
      HESABU_QUERY_METRICS: "1",
      AUTH_SECRET:
        "9f4c8e2a1b7d60354e8a9c2f1d7b6e4a8c3f2a1d9b7e5c4f8a2d6b1e9c3a7f5d",
      SMS_PROVIDER: "mock",
      OTP_DEV_DISPLAY: "true",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
