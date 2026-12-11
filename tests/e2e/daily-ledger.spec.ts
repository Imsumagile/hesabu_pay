import { expect, test } from "@playwright/test";

function randomTestPhone(): string {
  const suffix = String(Math.floor(10_000_000 + Math.random() * 89_999_999));
  return `07${suffix}`;
}

function randomBajajiPlate(): string {
  const num = Math.floor(100 + Math.random() * 899);
  return `MC ${num} DKA`;
}

test.describe("Hesabu Pay Step 4 — Daily Hesabu Entry, Arrears & Audited Adjustments (Mobile)", () => {
  test("logs partial payment on /app/daily, clears arrears on /app/arrears, and records audited adjustment in vehicle ledger", async ({
    page,
  }) => {
    const ownerPhone = randomTestPhone();
    const plate = randomBajajiPlate();

    // 1. Register & verify owner
    await page.goto("/register");
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    await page.locator("#reg-name").fill("Mzee Juma");
    await page.locator("#reg-phone").fill(ownerPhone);
    await page.locator("#reg-password").fill("LedgerPass#2026");
    await page.locator("#reg-confirm-password").fill("LedgerPass#2026");
    await page.locator("#reg-pdpa").check();
    await page.getByRole("button", { name: "Jisajili" }).click();

    await expect(page).toHaveURL(/\/verify-otp\?flow=register/);
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    const otp = (await page.getByTestId("dev-otp-code").textContent())?.trim();
    await page.locator("#otp-code").fill(otp!);
    await page.getByRole("button", { name: "Thibitisha Namba" }).click();
    await expect(page).toHaveURL(/\/app$/);

    // 2. Create Bajaji (30,000/=, 0 rest days so even Sundays are active due days, 10,000/= opening arrears)
    await page.goto("/app/vehicles");
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    await page.locator("#veh-type").selectOption("BAJAJI");
    await page.locator("#veh-plate").fill(plate);
    await page.locator("#veh-opening-arrears").fill("10000");
    await page.locator("#create-ag-amount").fill("30000");
    // Unselect default Sunday rest day so test runs identically on any day of week
    await page.getByTestId("create-ag-rest-day-7").click();
    await page.getByTestId("submit-create-vehicle-btn").click();
    await expect(page).toHaveURL(/\/app\/vehicles\/.+/);

    const vehicleUrl = page.url();

    // 3. Open /app/daily -> Today's 30,000/= is Expected, while Overdue Arrears is strictly 10,000/=
    await page.goto("/app/daily");
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    await expect(page.getByTestId("daily-kpi-expected")).toContainText("30,000/=");
    await expect(page.getByTestId("daily-kpi-arrears")).toContainText("10,000/=");

    // Record 20,000/= Partial payment -> Today becomes PARTIAL (+10,000 shortfall), total arrears = 20,000/=
    await page.getByTestId(`btn-partial-${plate}`).click();
    await page.locator('input[id^="pay-amt-"]').fill("20000");
    await page.getByTestId(`confirm-custom-pay-${plate}`).click();

    await expect(page.getByTestId(`daily-status-${plate}`)).toContainText("Nusu");
    await expect(page.getByTestId("daily-kpi-arrears")).toContainText("20,000/=");

    // 4. Open /app/arrears -> verify 20,000/= debt & pay 20,000/= catch-up
    await page.goto("/app/arrears");
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    await expect(page.getByTestId(`arrears-amount-${plate}`)).toContainText(
      "20,000/="
    );

    await page.getByTestId(`catchup-btn-${plate}`).click();
    await page.getByTestId(`confirm-catchup-${plate}`).click();

    // Fleet now has zero overdue arrears!
    await expect(page.getByTestId("arrears-total-amount")).toContainText("0/=");

    // 5. Open Vehicle Detail Ledger Tab and record an audited -5,000/= adjustment
    await page.goto(vehicleUrl);
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    await page.getByTestId("tab-ledger").click();

    await page.locator('[data-testid^="open-adjust-btn-"]').first().click();
    await page.locator('input[id^="adj-delta-"]').fill("-5000");
    await page.locator('input[id^="adj-reason-"]').fill("Kosa la kuhesabu taslimu");
    await page.getByTestId("submit-adjustment-btn").click();

    await expect(page.getByTestId("adjustment-row")).toContainText(
      "Kosa la kuhesabu taslimu"
    );
    await expect(page.getByTestId("adjustment-row")).toContainText("-5,000/=");
  });
});
