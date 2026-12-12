import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { finishSetup, runSkillsCheck, solveTimes, unlockParents } from "./helpers";

const CHILD_ROUTES = ["", "math", "english", "daily", "progress", "settings", "times", "calculators", "calculators/fractions", "worksheets", "skills", "reading/the-lost-kite", "practice/math/mixed/2", "practice/english/synonyms/1"];

test.describe("practice flow", () => {
  test("setup, topic practice with hint and worked solution, results saved locally", async ({ page }) => {
    await finishSetup(page, { country: "UK", grade: "4" });
    await expect(page.getByText("Year 5 · United Kingdom")).toBeVisible();
    await page.getByRole("link", { name: /^Math/ }).first().click();
    await page.goto("./#/practice/math/multiplication-facts");
    await page.getByRole("link", { name: /Easy/ }).click();
    await expect(page.getByText("Question 1 of 10")).toBeVisible();

    // hint never shows the answer, a wrong answer shows the worked solution
    await page.getByRole("button", { name: "Hint" }).click();
    await expect(page.locator(".hint-note")).toContainText("Hint 1");
    await page.fill("#ans", "99999");
    await page.getByRole("button", { name: "Check answer" }).click();
    await expect(page.getByText("Not quite.")).toBeVisible();
    await expect(page.getByText("Worked solution")).toBeVisible();
    await page.getByRole("button", { name: "Next question" }).click();

    for (let i = 1; i < 10; i++) {
      const prompt = (await page.locator("legend.prompt").textContent()) ?? "";
      const ans = solveTimes(prompt);
      expect(ans, `could not solve: ${prompt}`).not.toBeNull();
      await page.fill("#ans", ans as string);
      await page.getByRole("button", { name: "Check answer" }).click();
      await expect(page.getByText("Correct! Well done.")).toBeVisible();
      await page.getByRole("button", { name: i < 9 ? "Next question" : "See my score" }).click();
    }
    await expect(page.getByText("9 out of 10")).toBeVisible();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("tsq.learning.v1") ?? "{}"));
    expect(saved.practice["math:multiplication-facts"]).toMatchObject({ sessions: 1, correct: 9, asked: 10 });
    expect(saved.settings).toMatchObject({ country: "UK", grade: 4, setupDone: true });
    await page.goto("./#/progress");
    await expect(page.getByText("90%")).toBeVisible();
  });

  test("English reading passage with multiple choice and daily challenge", async ({ page }) => {
    await finishSetup(page, { grade: "3" });
    await page.goto("./#/reading/the-lost-kite");
    await expect(page.getByRole("region", { name: /Reading passage/ })).toBeVisible();
    await page.locator("input[name=ans]").first().check({ force: true });
    await page.getByRole("button", { name: "Check answer" }).click();
    await expect(page.locator(".feedback")).toContainText(/Correct|Not quite/);
    await page.goto("./#/daily");
    await expect(page.getByText("Question 1 of 5")).toBeVisible();
    for (let i = 0; i < 5; i++) {
      await page.getByRole("button", { name: "I am not sure" }).click();
      await page.getByRole("button", { name: i < 4 ? "Next question" : "See my score" }).click();
    }
    await expect(page.getByText("0 out of 5")).toBeVisible();
    await page.goto("./#/math");
    await page.getByRole("link", { name: "Daily" }).click();
    await expect(page.getByText("Today's challenge is done")).toBeVisible();
    await page.goto("./");
    await expect(page.getByText("1 day streak")).toBeVisible();
  });

  test("times tables, calculator with steps, worksheet PDF", async ({ page }) => {
    await finishSetup(page);
    await page.goto("./#/times");
    await expect(page.locator("ts-multiplication-table")).toBeVisible();
    await page.getByRole("button", { name: /Start \(20 questions\)/ }).click();
    const prompt = (await page.locator("label[for=tp-a]").textContent()) ?? "";
    const m = prompt.match(/(\d+) × (\d+)/);
    await page.fill("#tp-a", String(Number(m?.[1]) * Number(m?.[2])));
    await page.getByRole("button", { name: "Check" }).click();
    await expect(page.getByText("Correct!")).toBeVisible();

    await page.goto("./#/calculators/fractions");
    await page.getByRole("button", { name: /Show me the answer/ }).click();
    await expect(page.locator(".calc-out .big")).toHaveText("11/12");
    await expect(page.locator(".calc-out .steps li").first()).toBeVisible();
    await page.fill("#f-a", "x/0");
    await page.getByRole("button", { name: /Show me the answer/ }).click();
    await expect(page.locator(".calc-out [role=alert]")).toBeVisible();

    await page.goto("./#/worksheets");
    await page.getByRole("button", { name: "Preview worksheet" }).click();
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save as PDF" }).click()]);
    const path = await dl.path();
    const fs = await import("node:fs");
    expect(fs.readFileSync(path).subarray(0, 5).toString()).toBe("%PDF-");
    expect(dl.suggestedFilename()).toMatch(/^worksheet-.*\.pdf$/);
  });
});

test.describe("skills check, parent gate and report", () => {
  test("skills check -> parent gate -> report, gaps, next steps, help links", async ({ page }) => {
    await finishSetup(page, { grade: "5" });
    await page.goto("./#/skills");
    await page.getByRole("link", { name: /Math, short/ }).click();
    await expect(page.getByText(/Question 1 of/)).toBeVisible();
    await runSkillsCheck(page);
    // the child never sees scores on the finish screen
    await expect(page.getByText(/out of \d+ correct|%/)).toHaveCount(0);

    // gate: wrong answer is rejected and re-asks
    await page.getByRole("link", { name: "For parents" }).first().click();
    await expect(page.getByRole("heading", { name: "For parents and carers" })).toBeVisible();
    await page.fill("#gate-a", "1");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("#gate-err")).toBeVisible();
    await expect(page.getByRole("link", { name: "What the gaps mean" })).toHaveCount(0);
    await unlockParents(page);

    // report
    await expect(page.getByRole("heading", { name: /Grade 5 Math skills check/ })).toBeVisible();
    await expect(page.locator("table").first()).toBeVisible();
    const [pdf] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save report as PDF" }).click()]);
    const fs = await import("node:fs");
    expect(fs.readFileSync(await pdf.path()).subarray(0, 5).toString()).toBe("%PDF-");

    await page.getByRole("link", { name: "What the gaps mean" }).click();
    await expect(page.getByText("How to read the results")).toBeVisible();
    await page.getByRole("link", { name: "Free next steps" }).click();
    await expect(page.getByText("Ideas that cost nothing")).toBeVisible();

    // help tab: labelled offer with verified, UTM-tagged links
    await page.getByRole("link", { name: "Get help from a teacher" }).click();
    await expect(page.getByText("Optional offer from TaleemSquare, the company that makes this app")).toBeVisible();
    const book = await page.locator("#book").getAttribute("href");
    const u = new URL(book as string);
    expect(u.origin + u.pathname).toBe("https://taleemsquare.com/free-math-assessment");
    expect(Object.fromEntries(u.searchParams)).toEqual({ utm_source: "windows_app", utm_medium: "app_referral", utm_campaign: "taleemsquare_learning", utm_content: "parents_book" });
    await expect(page.locator("#book")).toHaveAttribute("rel", /noopener/);
    await page.selectOption("#h-sub", "english");
    expect(await page.locator("#book").getAttribute("href")).toContain("/online-reading-tutoring?");
    const topic = new URL((await page.locator("#topic").getAttribute("href")) as string);
    expect(topic.searchParams.get("utm_content")).toBe("parents_topic");
    expect(topic.search).not.toMatch(/score|answer|name/i);

    // locking brings the gate back
    await page.getByRole("button", { name: "Lock" }).click();
    await page.goto("./#/parents");
    await expect(page.locator("#gate-a")).toBeVisible();
  });

  test("no tutoring or TaleemSquare site links anywhere in the child area", async ({ page }) => {
    await finishSetup(page);
    for (const r of CHILD_ROUTES) {
      await page.goto(`./#/${r}`);
      await page.waitForTimeout(250);
      const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => (a as HTMLAnchorElement).href));
      expect(hrefs.filter((h) => /taleemsquare\.com/.test(h)), `child route ${r}`).toEqual([]);
      expect(await page.locator("main").innerText()).not.toMatch(/free 45-minute assessment|book a|tutor/i);
    }
  });
});

test.describe("privacy, data and network", () => {
  test("makes no network requests except to the app's own origin, across the whole app", async ({ page }) => {
    const external: string[] = [];
    page.on("request", (r) => { const u = new URL(r.url()); if (!/^(localhost|127\.0\.0\.1)$/.test(u.hostname) && u.protocol.startsWith("http")) external.push(r.url()); });
    await finishSetup(page);
    for (const r of [...CHILD_ROUTES, "parents/help"]) { await page.goto(`./#/${r}`); await page.waitForTimeout(150); }
    await page.goto("./privacy.html");
    await page.goto("./about.html");
    expect(external).toEqual([]);
    const cookies = await page.context().cookies();
    expect(cookies).toEqual([]);
  });

  test("clear data button removes everything and returns to the welcome screen", async ({ page }) => {
    await finishSetup(page);
    await page.goto("./#/practice/english/synonyms/1");
    await page.getByRole("button", { name: "I am not sure" }).click();
    await page.evaluate(() => localStorage.setItem("ts-multiplication-progress-v1", "{}"));
    await page.goto("./#/settings");
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Clear all my data" }).click();
    await expect(page.getByRole("heading", { name: /Welcome to TaleemSquare/ })).toBeVisible();
    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("tsq.") || k.startsWith("ts-")));
    expect(keys.filter((k) => k !== "tsq.learning.v1")).toEqual([]);
    const setup = await page.evaluate(() => JSON.parse(localStorage.getItem("tsq.learning.v1") ?? "null"));
    expect(setup === null || setup.setupDone === false).toBe(true);
  });

  test("privacy policy and about pages work and link back to the app", async ({ page }) => {
    await page.goto("./privacy.html");
    await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();
    await expect(page.getByText("No accounts")).toBeVisible();
    await page.getByRole("link", { name: /Back to the app/ }).click();
    await expect(page).toHaveURL(/\/learning-app\/(#.*)?$/);
  });
});

test.describe("accessibility and layout", () => {
  test("keyboard: skip link first, focus visible, can answer a question without a mouse", async ({ page }) => {
    await finishSetup(page);
    await page.goto("./#/practice/english/synonyms/1");
    await page.reload();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.locator("input[name=ans]").first().focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("Enter");
    await expect(page.locator(".feedback")).toContainText(/Correct|Not quite/);
    await expect(page.getByRole("button", { name: /Next question|See my score/ })).toBeFocused();
  });

  for (const route of ["", "math", "english", "practice/math/mixed/2", "calculators/fractions", "skills", "parents", "settings"]) {
    for (const scheme of ["light", "dark"] as const) {
      test(`axe: no serious or critical issues on /${route} (${scheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await finishSetup(page);
        await page.goto(`./#/${route}`);
        await page.waitForTimeout(400);
        const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
        const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      });
    }
  }

  test("axe on privacy and about pages", async ({ page }) => {
    for (const p of ["privacy.html", "about.html"]) {
      await page.goto(`./${p}`);
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(res.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    }
  });

  for (const size of [{ w: 1366, h: 768 }, { w: 1024, h: 600 }, { w: 800, h: 1280 }, { w: 500, h: 900 }, { w: 375, h: 667 }]) {
    test(`no horizontal scrolling at ${size.w}x${size.h}`, async ({ page }) => {
      await page.setViewportSize({ width: size.w, height: size.h });
      await finishSetup(page);
      for (const r of ["", "math", "english", "practice/math/mixed/2", "calculators/area", "worksheets", "times", "skills", "progress", "settings"]) {
        await page.goto(`./#/${r}`);
        await page.waitForTimeout(200);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over, `/${r}`).toBeLessThanOrEqual(1);
      }
    });
  }

  test("dark mode follows the system and can be overridden in settings; reduced motion is respected", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await finishSetup(page);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.goto("./#/settings");
    await page.selectOption("#theme", "light");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const dur = await page.evaluate(() => getComputedStyle(document.querySelector(".btn, .rail a") as Element).transitionDuration);
    expect(dur).toMatch(/^0s/);
  });

  test("narrow layout uses the bottom navigation, wide layout the side rail", async ({ page }) => {
    await finishSetup(page);
    const wide = await page.locator("#rail").boundingBox();
    expect(wide?.x).toBe(0);
    expect(wide?.height).toBeGreaterThan(600);
    await page.setViewportSize({ width: 390, height: 800 });
    const narrow = await page.locator("#rail").boundingBox();
    expect(narrow?.y).toBeGreaterThan(600);
  });
});
