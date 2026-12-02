// language: TypeScript, file: apps/web/e2e/auth.spec.ts
// E2E tests for authentication flow.

import { test, expect } from "@playwright/test";

test.describe("Authentication", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth/signin");
  });

  test("sign in with credentials", async ({ page }) => {
    await page.fill('input[name="email"]', "demo@watched.local");
    await page.fill('input[name="password"]', "watched12345");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL("/home");
    await expect(page.locator("text=Welcome")).toBeVisible();
  });

  test("rejects invalid credentials", async ({ page }) => {
    await page.fill('input[name="email"]', "demo@watched.local");
    await page.fill('input[name="password"]', "wrongpassword");
    await page.click('button[type="submit"]');
    await expect(page.locator("text=Invalid credentials")).toBeVisible();
  });

  test("register new user", async ({ page }) => {
    await page.goto("/auth/register");
    const email = `test${Date.now()}@example.com`;
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="name"]', "Test User");
    await page.fill('input[name="password"]', "password123");
    await page.fill('input[name="confirmPassword"]', "password123");
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL("/home");
  });

  test("rejects duplicate registration", async ({ page }) => {
    await page.goto("/auth/register");
    await page.fill('input[name="email"]', "demo@watched.local");
    await page.fill('input[name="name"]', "Test User");
    await page.fill('input[name="password"]', "password123");
    await page.fill('input[name="confirmPassword"]', "password123");
    await page.click('button[type="submit"]');
    await expect(page.locator("text=already exists")).toBeVisible();
  });
});