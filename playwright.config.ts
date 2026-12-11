import { defineConfig, devices } from "@playwright/test";

// Ensure local loopback requests never route through system HTTP_PROXY
process.env.NO_PROXY = "127.0.0.1,localhost";
delete process.env.HTTP_PROXY;
delete process.env.HTTPS_PROXY;
delete process.env.http_proxy;
delete process.env.https_proxy;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: 0,
  workers: 1,
  timeout: 90_000,
  expect: {
    timeout: 15_000,
  },
  use: {
    baseURL: "http://127.0.0.1:3129",
    permissions: ["clipboard-read", "clipboard-write"],
    trace: "on-first-retry",
    launchOptions: {
      args: ["--no-proxy-server"],
    },
  },
  projects: [
    {
      name: "mobile-chrome",
      use: { ...devices["Pixel 5"] },
    },
  ],
  webServer: {
    command: "npx next dev --turbopack -p 3129",
    port: 3129,
    reuseExistingServer: false,
    timeout: 90_000,
    env: {
      NO_PROXY: "127.0.0.1,localhost",
      NODE_ENV: "development",
      OTP_DEV_DISPLAY: "true",
      SMS_PROVIDER: "mock",
      DATABASE_URL:
        process.env.DATABASE_URL ||
        "postgresql://hesabupay@127.0.0.1:5433/hesabupay?schema=public",
      AUTH_SECRET:
        "9f4c8e2a1b7d60354e8a9c2f1d7b6e4a8c3f2a1d9b7e5c4f8a2d6b1e9c3a7f5d",
    },
  },
});
