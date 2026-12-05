import { expect, test } from "@playwright/test";

function randomTestPhone(): string {
  const suffix = String(Math.floor(10_000_000 + Math.random() * 89_999_999));
  return `07${suffix}`;
}

test.describe("Hesabu Pay Complete Authentication Journey (Mobile-First)", () => {
  test("full lifecycle: register -> dev OTP verify -> logout -> password login (no OTP) -> password recovery -> old password rejected -> expired session protection + i18n", async ({
    page,
    context,
  }) => {
    const rawPhone = randomTestPhone();
    const initialPassword = "TajiriPass#2026";
    const newPassword = "RecoveredPass!2027";

    // 1. Visit Swahili Registration page & check mobile tap target height (>= 48px)
    await page.goto("/register");
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Fungua Akaunti ya Hesabu Pay" })
    ).toBeVisible();

    const submitBtn = page.getByRole("button", { name: "Jisajili" });
    const btnBox = await submitBtn.boundingBox();
    expect(btnBox?.height ?? 0).toBeGreaterThanOrEqual(48);

    // Check client validation error state on empty submit
    await submitBtn.click();
    await expect(page.getByText(/Tafadhali weka jina lako kamili/i)).toBeVisible();

    // Check show/hide password toggle does NOT submit the form
    const regPasswordInput = page.locator("#reg-password");
    await regPasswordInput.fill(initialPassword);
    await expect(regPasswordInput).toHaveAttribute("type", "password");
    await page
      .getByRole("button", { name: "Onyesha nenosiri" })
      .first()
      .click();
    await expect(regPasswordInput).toHaveAttribute("type", "text");
    await expect(page).toHaveURL(/\/register$/);

    // Fill complete registration form
    await page.locator("#reg-name").fill("Mzee Bakari");
    await page.locator("#reg-phone").fill(rawPhone);
    await page.locator("#reg-confirm-password").fill(initialPassword);
    await page.locator("#reg-pdpa").check();
    await submitBtn.click();

    // 2. Verify OTP screen with development OTP display
    await expect(page).toHaveURL(/\/verify-otp\?flow=register/);
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    const devOtpBanner = page.getByTestId("dev-otp-banner");
    await expect(devOtpBanner).toBeVisible();
    const regOtp = (
      await page.getByTestId("dev-otp-code").textContent()
    )?.trim();
    expect(regOtp).toMatch(/^[A-Z2-9]{6}$/);

    // Test developer OTP copy button
    await page.getByRole("button", { name: "Nakili" }).click();
    await expect(page.getByRole("button", { name: "Imenakiliwa" })).toBeVisible();

    await page.locator("#otp-code").fill(regOtp!.toLowerCase());
    // Input auto-uppercases
    await expect(page.locator("#otp-code")).toHaveValue(regOtp!);
    await page.getByRole("button", { name: "Thibitisha Namba" }).click();

    // Reach protected dashboard
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByTestId("dashboard-welcome-heading")).toContainText(
      "Karibu, Mzee Bakari"
    );

    // 3. Log out (progressive enhancement + JS fetch)
    await page.getByTestId("logout-button").click();
    await expect(page).toHaveURL(/\/login$/);

    // Unauthenticated access to /app redirects back to /login
    await page.goto("/app");
    await expect(page).toHaveURL(/\/login$/);

    // 4 & 5. Log in using English locale (/en/login) with phone + password (NO OTP!)
    await page.goto("/en/login");
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Log in to Hesabu Pay" })
    ).toBeVisible();

    await page.locator("#login-phone").fill(rawPhone);
    await page.locator("#login-password").fill(initialPassword);
    await page.getByRole("button", { name: "Login" }).click();

    // Directly lands on dashboard without visiting /verify-otp
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByTestId("dashboard-welcome-heading")).toBeVisible();

    // 6. Log out again
    await page.getByTestId("logout-button").click();
    await expect(page).toHaveURL(/\/login$/);

    // 7. Recover password via /forgot-password -> OTP -> /reset-password
    await page.goto("/forgot-password");
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    await page.locator("#forgot-phone").fill(rawPhone);
    await page.getByRole("button", { name: "Omba Namba ya OTP" }).click();

    await expect(page).toHaveURL(/\/verify-otp\?flow=recovery/);
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    const recoveryOtp = (
      await page.getByTestId("dev-otp-code").textContent()
    )?.trim();
    expect(recoveryOtp).toMatch(/^[A-Z2-9]{6}$/);

    await page.getByRole("button", { name: "Nakili" }).click();
    await expect(page.getByRole("button", { name: "Imenakiliwa" })).toBeVisible();

    await page.locator("#otp-code").fill(recoveryOtp!);
    await page.getByRole("button", { name: "Thibitisha Namba" }).click();

    await expect(page).toHaveURL(/\/reset-password$/);
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();

    // Test show/hide password icons on reset screen
    const resetPwdInput = page.locator("#reset-password");
    await resetPwdInput.fill(newPassword);
    await expect(resetPwdInput).toHaveAttribute("type", "password");
    await page
      .getByRole("button", { name: "Onyesha nenosiri" })
      .first()
      .click();
    await expect(resetPwdInput).toHaveAttribute("type", "text");

    await page.locator("#reset-confirm-password").fill(newPassword);
    await page.getByRole("button", { name: "Badilisha Nenosiri" }).click();

    await expect(page).toHaveURL(/\/login\?reset=success/);
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    await expect(
      page.getByText(/Nenosiri lako limebadilishwa kikamilifu/i)
    ).toBeVisible();

    // 9. Confirm old password no longer works
    await page.locator("#login-phone").fill(rawPhone);
    await page.locator("#login-password").fill(initialPassword);
    await page.getByRole("button", { name: "Ingia" }).click();
    await expect(
      page.getByText("Namba ya simu au nenosiri si sahihi.")
    ).toBeVisible();

    // 8. Log in using new password
    await page.locator("#login-password").fill(newPassword);
    await page.getByRole("button", { name: "Ingia" }).click();
    await expect(page).toHaveURL(/\/app$/);

    // 10. Tamper/expire session cookie and confirm /app requires re-authentication
    await context.addCookies([
      {
        name: "hesabu_session",
        value: "expired.or.tampered.token.value",
        domain: "127.0.0.1",
        path: "/",
        httpOnly: true,
      },
    ]);
    await page.goto("/app");
    await expect(page).toHaveURL(/\/login\?reason=expired/);
  });
});
