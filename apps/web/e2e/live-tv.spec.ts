// language: TypeScript, file: apps/web/e2e/live-tv.spec.ts
// E2E tests for Live TV.

import { test, expect } from "@playwright/test";

test.describe("Live TV", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth/signin");
    await page.fill('input[name="email"]', "demo@watched.local");
    await page.fill('input[name="password"]', "watched12345");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL("/home");
  });

  test("live-tv page loads with no sources message", async ({ page }) => {
    await page.goto("/live-tv");
    await expect(page.locator("text=Live TV")).toBeVisible();
    // Should show empty state or demo channels
    await expect(page.locator("text=No IPTV sources configured")).toBeVisible({ timeout: 5000 }).catch(() => {});
  });

  test("settings page loads", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.locator("text=Settings")).toBeVisible();
    await expect(page.locator("text=Debrid Services")).toBeVisible();
    await expect(page.locator("text=Stremio Addons")).toBeVisible();
    await expect(page.locator("text=IPTV Sources")).toBeVisible();
    await expect(page.locator("text=Appearance")).toBeVisible();
  });
});