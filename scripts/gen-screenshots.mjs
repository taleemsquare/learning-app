// Real screenshots of the built app (wide 1366x768 and narrow 750x1334) for the manifest and the Store listing.
// Run: npm run build && npm run shots   (starts its own preview server if none is running)
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { makeSeed } from "./seed.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const URL_BASE = "http://localhost:4173/learning-app/";
const out = join(root, "public", "screenshots");
const store = join(root, "store", "screenshots");
mkdirSync(out, { recursive: true });
mkdirSync(store, { recursive: true });

async function up() { try { return (await fetch(URL_BASE)).ok; } catch { return false; } }
let server;
if (!(await up())) {
  server = spawn("npx", ["vite", "preview", "--port", "4173", "--strictPort"], { cwd: root, stdio: "ignore" });
  for (let i = 0; i < 40 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const seed = makeSeed();

async function session(viewport, deviceScaleFactor = 1) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor, reducedMotion: "reduce", serviceWorkers: "block" });
  await ctx.addInitScript((s) => { if (!localStorage.getItem("tsq.learning.v1")) localStorage.setItem("tsq.learning.v1", JSON.stringify(s)); }, seed);
  return ctx.newPage();
}
const go = async (p, hash) => { await p.goto(URL_BASE + "#/" + hash); await p.waitForTimeout(700); };
let outDir = out;
const snap = async (p, name) => { await p.screenshot({ path: join(outDir, name) }); };

// Wide: 1366x768 (manifest and Store) and 1920x1080 (Store only)
for (const [vw, vh, dir, prefix] of [[1366, 768, out, "wide-"], [1920, 1080, store, "1920x1080-"]]) {
  outDir = dir;
  const W = (n) => n.replace("wide-", prefix);
  const p = await session({ width: vw, height: vh });
  await go(p, "");
  await snap(p, W("wide-home.png"));

  await go(p, "practice/math/add-unlike-fractions/2");
  await p.click("button.hint");
  await p.click("button.hint");
  await p.click("button.reveal");
  await p.waitForTimeout(300);
  await snap(p, W("wide-practice.png"));

  await go(p, "calculators/fractions");
  await p.click("button:has-text('Show me the answer')");
  await p.waitForTimeout(300);
  await snap(p, W("wide-calculators.png"));

  await go(p, "parents");
  const q = await p.locator("#gate-q").textContent();
  const m = q.match(/(\d+) × (\d+) \+ (\d+)/);
  await p.fill("#gate-a", String(Number(m[1]) * Number(m[2]) + Number(m[3])));
  await p.click("button:has-text('Continue')");
  await p.waitForTimeout(700);
  await snap(p, W("wide-parents.png"));

  await go(p, "parents/help");
  await snap(p, W("wide-parents-help.png"));

  await go(p, "times");
  await snap(p, W("wide-times.png"));
  await go(p, "english");
  await snap(p, W("wide-english.png"));
  await go(p, "skills");
  await snap(p, W("wide-skills.png"));
  await p.context().close();
}

outDir = out;
// Narrow 750x1334 (375x667 at 2x)
{
  const p = await session({ width: 375, height: 667 }, 2);
  await go(p, "");
  await snap(p, "narrow-home.png");
  await go(p, "practice/math/multiplication-facts/1");
  await p.click("button.hint");
  await snap(p, "narrow-practice.png");
  await go(p, "times");
  await snap(p, "narrow-times.png");
  await p.context().close();
}
await browser.close();
server?.kill();
for (const f of ["wide-home", "wide-practice", "wide-calculators", "wide-parents", "wide-parents-help", "wide-times", "wide-english", "wide-skills"]) copyFileSync(join(out, `${f}.png`), join(store, `${f}.png`));
console.log("screenshots written");
