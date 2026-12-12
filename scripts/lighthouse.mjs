// Runs Lighthouse (desktop) against the built app and checks Chrome's own installability test through CDP.
// Run: npm run build && npm run lighthouse
// Lighthouse 12+ no longer has a PWA category, so installability is checked with Chrome's DevTools protocol
// (Page.getInstallabilityErrors and Page.getAppManifest), which is what decides whether Edge/Chrome offer "Install".
import lighthouse from "lighthouse";
import * as chromeLauncher from "chrome-launcher";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const URL_BASE = "http://localhost:4173/learning-app/";
const chromePath = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const up = async () => { try { return (await fetch(URL_BASE)).ok; } catch { return false; } };
let server;
if (!(await up())) {
  server = spawn("npx", ["vite", "preview", "--port", "4173", "--strictPort"], { cwd: root, stdio: "ignore" });
  for (let i = 0; i < 40 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}
const report = { date: new Date().toISOString(), pages: {} };

const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ["--headless=new", "--no-sandbox"] });
for (const [name, path] of [["app", ""], ["privacy", "privacy.html"], ["about", "about.html"]]) {
  const r = await lighthouse(URL_BASE + path, { port: chrome.port, output: "json", logLevel: "error", onlyCategories: ["performance", "accessibility", "best-practices", "seo"], formFactor: "desktop", screenEmulation: { mobile: false, width: 1366, height: 768, deviceScaleFactor: 1, disabled: false }, throttlingMethod: "provided" }, undefined);
  const cats = Object.fromEntries(Object.entries(r.lhr.categories).map(([k, v]) => [k, Math.round((v.score ?? 0) * 100)]));
  const m = r.lhr.audits; const metrics = Object.fromEntries(["first-contentful-paint","largest-contentful-paint","total-blocking-time","cumulative-layout-shift","speed-index"].map((k) => [k, m[k]?.displayValue]));
  const failed = Object.values(r.lhr.audits).filter((a) => a.score !== null && a.score < 1 && a.scoreDisplayMode === "binary").map((a) => a.id);
  report.pages[name] = { scores: cats, metrics, failedAudits: failed };
}
await chrome.kill();

const browser = await chromium.launch({ executablePath: chromePath, args: ["--no-sandbox"] });
const ctx = await browser.newContext();
const page = await ctx.newPage();
await page.goto(URL_BASE);
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload();
const cdp = await ctx.newCDPSession(page);
const errs = await cdp.send("Page.getInstallabilityErrors");
const mf = await cdp.send("Page.getAppManifest");
report.installability = { errors: errs.installabilityErrors.filter((e) => e.errorId !== "in-incognito"), ignored: "in-incognito (the test browser context is a private window)", manifestErrors: mf.errors, manifestUrl: mf.url };
await browser.close();
server?.kill();

mkdirSync(join(root, "reports"), { recursive: true });
writeFileSync(join(root, "reports", "lighthouse.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
const bad = Object.entries(report.pages).filter(([, p]) => p.scores.accessibility < 95 || p.scores["best-practices"] < 90);
if (report.installability.errors.length || report.installability.manifestErrors.length || bad.length) process.exit(1);
