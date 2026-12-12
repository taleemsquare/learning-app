import { expect, type Page } from "@playwright/test";

export async function finishSetup(page: Page, opts: { country?: string; grade?: string } = {}) {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: /Welcome to TaleemSquare/ })).toBeVisible();
  if (opts.country) await page.selectOption("#country", opts.country);
  if (opts.grade) await page.selectOption("#grade", opts.grade);
  await page.getByRole("button", { name: "Start practicing" }).click();
  await expect(page.getByRole("heading", { name: "What shall we practice today?" })).toBeVisible();
}

/** Solves "a × b = ?", "a × ? = c" and "? × b = c" prompts. */
export function solveTimes(prompt: string): string | null {
  const t = prompt.replace(/\s+/g, " ");
  let m = t.match(/^(\d+) × (\d+) = \?/);
  if (m) return String(Number(m[1]) * Number(m[2]));
  m = t.match(/^(\d+) × \? = (\d+)/);
  if (m) return String(Number(m[2]) / Number(m[1]));
  m = t.match(/^\? × (\d+) = (\d+)/);
  if (m) return String(Number(m[2]) / Number(m[1]));
  m = t.match(/^(\d+) × _+ = (\d+)/);
  if (m) return String(Number(m[2]) / Number(m[1]));
  return null;
}

export async function unlockParents(page: Page) {
  await page.goto("./#/parents");
  const q = (await page.locator("#gate-q").textContent()) ?? "";
  const m = q.match(/(\d+) × (\d+) \+ (\d+)/);
  if (!m) throw new Error(`gate question not found: ${q}`);
  await page.fill("#gate-a", String(Number(m[1]) * Number(m[2]) + Number(m[3])));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("link", { name: "What the gaps mean" })).toBeVisible();
}

/** Answers every question of a skills check with the first choice or a guess, then waits for the finish screen. */
export async function runSkillsCheck(page: Page) {
  for (let i = 0; i < 80; i++) {
    if (await page.getByRole("heading", { name: /All done/ }).isVisible()) return;
    const radios = page.locator("input[name=ans]");
    if (await radios.count()) await radios.first().check({ force: true });
    else if (await page.locator("#ans").count()) await page.fill("#ans", i % 3 === 0 ? "1" : "2");
    if (i % 5 === 4 && (await page.locator("#skip").count())) await page.locator("#skip").click();
    else await page.getByRole("button", { name: "Next" }).click();
  }
  await expect(page.getByRole("heading", { name: /All done/ })).toBeVisible();
}
