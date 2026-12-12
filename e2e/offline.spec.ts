import { expect, test } from "@playwright/test";
import { finishSetup } from "./helpers";

test.describe("PWA: installable and offline-first", () => {
  test("manifest is served, valid, and every icon and screenshot it lists is fetchable", async ({ page, request }) => {
    await page.goto("./");
    const href = await page.locator("link[rel=manifest]").getAttribute("href");
    expect(href).toBe("manifest.webmanifest");
    const res = await request.get("manifest.webmanifest");
    expect(res.ok()).toBe(true);
    const m = await res.json();
    expect(m.scope).toBe("/learning-app/");
    for (const i of [...m.icons, ...m.screenshots]) {
      const r = await request.get(i.src);
      expect(r.status(), i.src).toBe(200);
      expect(r.headers()["content-type"]).toContain("image/png");
    }
  });

  test("works offline after the first load: reload, navigate, practice, reports, policy pages", async ({ page, context }) => {
    await finishSetup(page);
    // the service worker takes control and has precached the app
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 15_000 }).toBe(true);
    const cached = await page.evaluate(async () => { const keys = await caches.keys(); let n = 0; for (const k of keys) n += (await (await caches.open(k)).keys()).length; return n; });
    expect(cached).toBeGreaterThan(30);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { name: "What shall we practice today?" })).toBeVisible();

    // practice works offline (lazy route chunks, worksheet PDF code and fonts come from the cache)
    await page.goto("./#/practice/math/multiplication-facts/1");
    await expect(page.getByText("Question 1 of 10")).toBeVisible();
    await page.getByRole("button", { name: "I am not sure" }).click();
    await expect(page.getByText("Worked solution")).toBeVisible();

    await page.goto("./#/calculators/percent");
    await page.getByRole("button", { name: /Show me the answer/ }).click();
    await expect(page.locator(".calc-out .big")).toBeVisible();

    await page.goto("./#/worksheets");
    await page.getByRole("button", { name: "Preview worksheet" }).click();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save as PDF" }).click()]);
    expect(dl.suggestedFilename()).toMatch(/\.pdf$/);

    await page.goto("./#/skills");
    await page.getByRole("link", { name: /Math, short/ }).click();
    await expect(page.getByText(/Question 1 of/)).toBeVisible();

    await page.goto("./#/parents");
    await expect(page.locator("#gate-a")).toBeVisible();

    await page.goto("./privacy.html");
    await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();
    await page.goto("./about.html");
    await expect(page.getByRole("heading", { name: "About this app" })).toBeVisible();

    // progress survives while offline
    const sessions = await page.evaluate(() => JSON.parse(localStorage.getItem("tsq.learning.v1") ?? "{}").settings.setupDone);
    expect(sessions).toBe(true);
    await context.setOffline(false);
  });

  test("the app also launches offline from a cold start at start_url", async ({ page, context }) => {
    await finishSetup(page);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await context.setOffline(true);
    const fresh = await context.newPage();
    await fresh.goto("./");
    await expect(fresh.getByRole("heading", { name: "What shall we practice today?" })).toBeVisible();
    await context.setOffline(false);
  });
});
