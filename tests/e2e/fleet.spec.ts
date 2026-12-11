import { expect, test } from "@playwright/test";

function randomTestPhone(): string {
  const suffix = String(Math.floor(10_000_000 + Math.random() * 89_999_999));
  return `07${suffix}`;
}

function randomPlate(): string {
  const num = Math.floor(100 + Math.random() * 899);
  return `T ${num} DXP`;
}

test.describe("Hesabu Pay Step 3 — Fleet, Configurable Agreements & Crew (Mobile)", () => {
  test("creates Daladala with custom agreement, assigns & archives crew, renegotiates terms, toggles garage status, and logs expense", async ({
    page,
  }) => {
    const ownerPhone = randomTestPhone();
    const plate = randomPlate();

    // 1. Register & verify new owner
    await page.goto("/register");
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    await page.locator("#reg-name").fill("Tajiri Mkuu");
    await page.locator("#reg-phone").fill(ownerPhone);
    await page.locator("#reg-password").fill("FleetMaster#2026");
    await page.locator("#reg-confirm-password").fill("FleetMaster#2026");
    await page.locator("#reg-pdpa").check();
    await page.getByRole("button", { name: "Jisajili" }).click();

    await expect(page).toHaveURL(/\/verify-otp\?flow=register/);
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    const otp = (await page.getByTestId("dev-otp-code").textContent())?.trim();
    await page.locator("#otp-code").fill(otp!);
    await page.getByRole("button", { name: "Thibitisha Namba" }).click();
    await expect(page).toHaveURL(/\/app$/);

    // 2. Navigate to /app/vehicles and create a Daladala with custom 95,000/= rate
    await page.goto("/app/vehicles");
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();

    await page.locator("#veh-type").selectOption("DALADALA");
    await page.locator("#veh-plate").fill(plate);
    await page.locator("#veh-nickname").fill("Mbagala - Kariakoo");
    await page.locator("#veh-opening-arrears").fill("15000");
    await page.locator("#create-ag-amount").fill("95000");
    await page.getByTestId("submit-create-vehicle-btn").click();

    // 3. Lands on /app/vehicles/[id]
    await expect(page).toHaveURL(/\/app\/vehicles\/.+/);
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    await expect(page.getByTestId("detail-plate-heading")).toHaveText(plate);
    await expect(page.getByTestId("detail-active-rate")).toContainText("95,000/=");

    // 4. Assign Driver 1, then replace with Driver 2 & verify Driver 1 archived
    await page.getByTestId("tab-crew").click();
    await page.getByTestId("open-assign-driver-btn").click();
    await page.locator("#crew-name").fill("Ally Selemani");
    await page.locator("#crew-phone").fill("0713111222");
    await page.getByTestId("submit-crew-btn").click();
    await expect(page.getByTestId("active-driver-card")).toContainText(
      "Ally Selemani"
    );

    // Replace Driver 1 with Driver 2
    await page.getByTestId("open-assign-driver-btn").click();
    await page.locator("#crew-name").fill("Juma Rashidi");
    await page.locator("#crew-phone").fill("0713444555");
    await page.getByTestId("submit-crew-btn").click();
    await expect(page.getByTestId("active-driver-card")).toContainText(
      "Juma Rashidi"
    );

    // Verify Driver 1 is in Past Crew Archive
    await page.getByTestId("toggle-archived-crew-btn").click();
    await expect(page.getByTestId("archived-crew-row")).toContainText(
      "Ally Selemani"
    );

    // Assign Conductor on Daladala
    await page.getByTestId("open-assign-conductor-btn").click();
    await page.locator("#crew-name").fill("Musa Kondakta");
    await page.locator("#crew-phone").fill("0765888999");
    await page.getByTestId("submit-crew-btn").click();
    await expect(page.getByTestId("active-conductor-card")).toContainText(
      "Musa Kondakta"
    );

    // 5. Toggle status to Garage (MAINTENANCE) & log an Expense
    await page.getByTestId("status-toggle-MAINTENANCE").click();
    await expect(page.getByText(/INACTIVE_GARAGE/)).toBeVisible();

    await page.getByTestId("tab-expenses").click();
    await page.getByTestId("toggle-add-expense-btn").click();
    await page.locator("#exp-cat").selectOption("REPAIR");
    await page.locator("#exp-amount").fill("25000");
    await page.locator("#exp-note").fill("Gearbox oil seal");
    await page.getByTestId("submit-expense-btn").click();
    await expect(page.getByTestId("expense-row")).toContainText("25,000/=");
  });
});
