import { expect, test } from "@playwright/test";
import { db } from "../../src/lib/db";
import { hashPassword } from "../../src/lib/auth/password";
import { addCalendarDays, getTodayInDar, parseDateOnly } from "../../src/lib/dates";

const E2E_PHONE = "+255746660001";
const ARTIFACT_DIR =
  "C:/Users/Administrator/.gemini/antigravity/brain/a8930418-3cab-4855-a8a6-10397a0892e3";

async function cleanupE2eOwner() {
  const scope = { vehicle: { owner: { phone: E2E_PHONE } } };
  await db.adjustment.deleteMany({ where: { payment: scope } });
  await db.notification.deleteMany({ where: { owner: { phone: E2E_PHONE } } });
  await db.payment.deleteMany({ where: scope });
  await db.expense.deleteMany({ where: scope });
  await db.dailyObligation.deleteMany({ where: scope });
  await db.assignment.deleteMany({ where: scope });
  await db.agreement.deleteMany({ where: scope });
  await db.person.deleteMany({ where: { owner: { phone: E2E_PHONE } } });
  await db.vehicle.deleteMany({ where: { owner: { phone: E2E_PHONE } } });
  await db.owner.deleteMany({ where: { phone: E2E_PHONE } });
}

test.describe("Dashboard & Daily Payments Redesign E2E + Visual Verification", () => {
  test.beforeAll(async () => {
    await cleanupE2eOwner();
    const pwHash = await hashPassword("JumaPass#2026");
    const todayStr = getTodayInDar();
    const startStr = addCalendarDays(todayStr, -6);

    const owner = await db.owner.create({
      data: {
        name: "Juma Mushi",
        phone: E2E_PHONE,
        passwordHash: pwHash,
        language: "en",
        pdpaConsentAt: new Date(),
      },
    });

    const fleet = [
      { plate: "T 458 ABC", driver: "John Mwakyusa", phone: "+255712100001", rate: 50000, todayPaid: 20000, status: "PARTIAL" as const },
      { plate: "T 712 DFG", driver: "Asha Said", phone: "+255712100002", rate: 50000, todayPaid: 0, status: "PENDING" as const },
      { plate: "T 306 BKT", driver: "Rehema Ali", phone: "+255712100003", rate: 50000, todayPaid: 30000, status: "PARTIAL" as const },
      { plate: "T 540 CJK", driver: "Grace Paul", phone: "+255712100004", rate: 50000, todayPaid: 50000, status: "PAID" as const },
    ];

    for (const item of fleet) {
      const v = await db.vehicle.create({
        data: {
          ownerId: owner.id,
          type: "DALADALA",
          plateNumber: item.plate,
          status: "ACTIVE",
        },
      });
      await db.agreement.create({
        data: {
          vehicleId: v.id,
          agreedAmount: item.rate,
          frequency: "DAILY",
          restDays: [],
          effectiveFrom: parseDateOnly(startStr),
        },
      });
      const driver = await db.person.create({
        data: { ownerId: owner.id, name: item.driver, phone: item.phone },
      });
      await db.assignment.create({
        data: {
          vehicleId: v.id,
          personId: driver.id,
          role: "DRIVER",
          startDate: parseDateOnly(startStr),
        },
      });

      // Past 6 days paid for realistic trend chart
      for (let i = 0; i < 6; i++) {
        const dStr = addCalendarDays(startStr, i);
        const ob = await db.dailyObligation.create({
          data: {
            vehicleId: v.id,
            date: parseDateOnly(dStr),
            expectedAmount: item.rate,
            status: "PAID",
          },
        });
        await db.payment.create({
          data: {
            obligationId: ob.id,
            vehicleId: v.id,
            date: parseDateOnly(dStr),
            paidAmount: i % 2 === 0 ? item.rate : 40000,
            method: "CASH",
            handedOverById: driver.id,
            idempotencyKey: `e2e_${v.id}_${dStr}`,
            createdById: owner.id,
          },
        });
      }

      // Today's obligation
      const todayOb = await db.dailyObligation.create({
        data: {
          vehicleId: v.id,
          date: parseDateOnly(todayStr),
          expectedAmount: item.rate,
          status: item.status,
        },
      });
      if (item.todayPaid > 0) {
        await db.payment.create({
          data: {
            obligationId: todayOb.id,
            vehicleId: v.id,
            date: parseDateOnly(todayStr),
            paidAmount: item.todayPaid,
            method: "CASH",
            handedOverById: driver.id,
            idempotencyKey: `e2e_${v.id}_${todayStr}`,
            createdById: owner.id,
          },
        });
      }
    }
  });

  test.afterAll(async () => {
    await cleanupE2eOwner();
    await db.$disconnect();
  });

  test("verifies Desktop & Mobile Dashboard, Daily Payments, Payment Drawer, and captures screenshots", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    // Sign in via English login page
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/en/login");
    await page.getByLabel("Mobile Number").fill(E2E_PHONE);
    await page.getByRole("textbox", { name: "Password" }).fill("JumaPass#2026");
    await page.getByRole("button", { name: "Login" }).click();
    await page.waitForURL("**/en/app");

    // 1. Desktop Dashboard
    await expect(page.getByTestId("dashboard-welcome-heading")).toContainText(
      "Juma"
    );
    await page.screenshot({
      path: `${ARTIFACT_DIR}/desktop-dashboard.png`,
      fullPage: false,
    });

    // Test collapsible sidebar toggle
    const collapseBtn = page.getByRole("button", { name: /Minimize menu/i });
    await collapseBtn.click();
    await expect(
      page.getByRole("button", { name: /Expand menu/i })
    ).toBeVisible();
    await page.getByRole("button", { name: /Expand menu/i }).click();

    // 2. Desktop Daily Payments
    await page.goto("/en/app/daily");
    await expect(page.getByRole("table").getByText("T 458 ABC")).toBeVisible();
    await page.screenshot({
      path: `${ARTIFACT_DIR}/desktop-daily-payments.png`,
      fullPage: false,
    });

    // Test Search & Filter Chips
    await page.getByPlaceholder("Search plate or driver").fill("T 712");
    await expect(page.getByRole("table").getByText("T 712 DFG")).toBeVisible();
    await expect(page.getByRole("table").getByText("T 458 ABC")).toBeHidden();
    await page.getByRole("button", { name: /Clear search/i }).click();
    await expect(page.getByRole("table").getByText("T 458 ABC")).toBeVisible();

    // 3. Desktop Payment Drawer
    await page
      .locator("tr", { hasText: "T 458 ABC" })
      .getByRole("button", { name: "Record payment" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.screenshot({
      path: `${ARTIFACT_DIR}/desktop-payment-drawer.png`,
      fullPage: false,
    });
    await page.getByRole("button", { name: "Cancel" }).first().click();

    // 4. Mobile Dashboard (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/en/app");
    await expect(page.getByTestId("dashboard-welcome-heading")).toBeVisible();
    const hasOverflowDash = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflowDash).toBe(false);
    await page.screenshot({
      path: `${ARTIFACT_DIR}/mobile-dashboard.png`,
      fullPage: false,
    });

    // 5. Mobile Daily Payments
    await page.goto("/en/app/daily");
    await expect(page.getByText("T 458 ABC").nth(1)).toBeVisible();
    const hasOverflowDaily = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflowDaily).toBe(false);
    await page.screenshot({
      path: `${ARTIFACT_DIR}/mobile-daily-payments.png`,
      fullPage: false,
    });

    // 6. Mobile Payment Bottom Sheet + actual payment submission
    await page.getByRole("button", { name: /Record TZS 30,000/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.screenshot({
      path: `${ARTIFACT_DIR}/mobile-payment-bottom-sheet.png`,
      fullPage: false,
    });
    await page.getByRole("button", { name: "Confirm payment" }).click();
    await expect(page.getByRole("status")).toContainText("T 458 ABC", {
      timeout: 30000,
    });
  });
});
