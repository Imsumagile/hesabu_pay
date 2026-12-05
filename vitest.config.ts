import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 30000,
    server: {
      deps: {
        inline: ["next-intl"],
      },
    },
    env: {
      DATABASE_URL:
        process.env.DATABASE_URL ||
        "postgresql://hesabupay@127.0.0.1:5433/hesabupay?schema=public",
      AUTH_SECRET:
        "9f4c8e2a1b7d60354e8a9c2f1d7b6e4a8c3f2a1d9b7e5c4f8a2d6b1e9c3a7f5d",
      SMS_PROVIDER: "mock",
      OTP_DEV_DISPLAY: "true",
      LOGIN_MAX_ATTEMPTS: "5",
      LOGIN_WINDOW_MINUTES: "15",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
