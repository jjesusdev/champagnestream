// language: TypeScript, file: apps/web/e2e/player.spec.ts
// E2E tests for video player.

import { test, expect } from "@playwright/test";

test.describe("Video Player", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth/signin");
    await page.fill('input[name="email"]', "demo@watched.local");
    await page.fill('input[name="password"]', "watched12345");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL("/home");
  });

  test("anime detail page loads and shows episodes", async ({ page }) => {
    await page.goto("/browse/anime/anilist-21");
    await expect(page.locator("text=Streaming episodes")).toBeVisible({ timeout: 10000 });
    await expect(page.locator('[data-testid="episode-link"]').first()).toBeVisible();
  });

  test("watch page loads with player", async ({ page }) => {
    await page.goto("/browse/movie/693134/watch");
    await expect(page.locator("video")).toBeVisible({ timeout: 10000 });
    await expect(page.locator("text=Quality")).toBeVisible();
    await expect(page.locator("text=Volume")).toBeVisible();
  });

  test("player keyboard shortcuts", async ({ page }) => {
    await page.goto("/browse/movie/693134/watch");
    await page.waitForSelector("video", { timeout: 10000 });

    const video = page.locator("video");
    await video.press(" "); // Space = play/pause
    await video.press("ArrowRight"); // Seek forward
    await video.press("ArrowLeft"); // Seek backward
    await video.press("m"); // Mute
    await video.press("f"); // Fullscreen
  });
});