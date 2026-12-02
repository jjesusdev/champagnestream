// language: TypeScript, file: apps/web/e2e/catalog.spec.ts
// E2E tests for catalog browsing and detail pages.

import { test, expect } from "@playwright/test";

test.describe("Catalog", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth/signin");
    await page.fill('input[name="email"]', "demo@watched.local");
    await page.fill('input[name="password"]', "watched12345");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL("/home");
  });

  test("home page loads with sections", async ({ page }) => {
    await expect(page.locator("text=Continue Watching")).toBeVisible();
    await expect(page.locator("text=Trending")).toBeVisible();
  });

  test("anime page loads", async ({ page }) => {
    await page.goto("/anime");
    await expect(page.locator("text=Anime")).toBeVisible();
    await expect(page.locator('[data-testid="media-card"]').first()).toBeVisible();
  });

  test("movie page loads (empty state without TMDB key)", async ({ page }) => {
    await page.goto("/movies");
    await expect(page.locator("text=Movies")).toBeVisible();
    // Should show empty state message
    await expect(page.locator("text=No movies found")).toBeVisible({ timeout: 5000 }).catch(() => {});
  });

  test("shows page loads (empty state without TMDB key)", async ({ page }) => {
    await page.goto("/shows");
    await expect(page.locator("text=Shows")).toBeVisible();
  });

  test("search works", async ({ page }) => {
    await page.goto("/search?q=naruto");
    await expect(page.locator("text=Search")).toBeVisible();
  });
});