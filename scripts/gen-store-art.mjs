// Store listing art rendered from real app screenshots and the brand emblem, using the app's own font.
// Run after `npm run shots`: node scripts/gen-store-art.mjs
import { chromium } from "playwright-core";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";
import { readdirSync } from "node:fs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "store", "art");
mkdirSync(out, { recursive: true });
const font = join(root, "src", "fonts", "reddit-sans-latin-wght-normal.woff2");
const b64 = (f) => readFileSync(f).toString("base64");
const img = (f) => `data:image/png;base64,${b64(f)}`;
const emblem = img(join(root, "public", "icons", "icon-512x512.png"));
const wideShot = img(join(root, "public", "screenshots", "wide-home.png"));
const wideShot2 = img(join(root, "public", "screenshots", "wide-practice.png"));
const narrowShot = img(join(root, "public", "screenshots", "narrow-home.png"));

const css = `
@font-face{font-family:RS;src:url(data:font/woff2;base64,${b64(font)}) format("woff2");font-weight:300 900}
*{box-sizing:border-box;margin:0}
body{font-family:RS,sans-serif;color:#132a46;overflow:hidden}
.art{position:relative;width:100vw;height:100vh;background:#f4f6fb;--u:calc(min(100vw,100vh*1.6)/100)}
.band{position:absolute;inset:0;background:linear-gradient(115deg,#d5f3ee 0 38%,#f4f6fb 38% 62%,#fbdcec 62% 100%)}
.shot{position:absolute;border-radius:calc(var(--u)*1.2);box-shadow:0 calc(var(--u)*1.5) calc(var(--u)*5) rgba(19,42,70,.28);border:calc(var(--u)*.25) solid #fff;background:#fff}
.logo{position:absolute;width:calc(var(--u)*9);height:calc(var(--u)*9);border-radius:calc(var(--u)*2);box-shadow:0 calc(var(--u)*.6) calc(var(--u)*2.4) rgba(19,42,70,.25)}
h1{position:absolute;font-weight:800;letter-spacing:-.025em;line-height:1.04}
p.sub{position:absolute;font-weight:500;color:#34475f;line-height:1.35}
.chips{position:absolute;display:flex;flex-wrap:wrap;gap:calc(var(--u)*1)}
.chip{background:#132a46;color:#fff;font-weight:650;padding:calc(var(--u)*.7) calc(var(--u)*1.6);border-radius:99px;font-size:calc(var(--u)*1.9)}
.chip.m{background:#0f766e}.chip.e{background:#b4236a}
`;
const layouts = {
  hero2x1: (w, h) => `
    <div class="band"></div>
    <img class="logo" src="${emblem}" style="left:6%;top:9%">
    <h1 style="left:6%;top:24%;width:44%;font-size:calc(var(--u)*6.6)">Math and English practice for K-12</h1>
    <p class="sub" style="left:6%;top:60%;width:40%;font-size:calc(var(--u)*2.7)">Hints, worked solutions, daily challenge, calculators with steps and a parent report. Works offline. No account.</p>
    <div class="chips" style="left:6%;top:82%"><span class="chip m">Math</span><span class="chip e">English</span><span class="chip">Offline</span><span class="chip">No account</span></div>
    <img class="shot" src="${wideShot}" style="left:50%;top:13%;width:46%;transform:rotate(2deg)">
    <img class="shot" src="${wideShot2}" style="left:57%;top:46%;width:38%;transform:rotate(-1.5deg)">`,
  hero16x9: (w, h) => `
    <div class="band"></div>
    <img class="logo" src="${emblem}" style="left:6%;top:8%">
    <h1 style="left:6%;top:23%;width:50%;font-size:calc(var(--u)*5.6)">Math and English practice for K-12</h1>
    <p class="sub" style="left:6%;top:58%;width:44%;font-size:calc(var(--u)*2.4)">Hints, worked solutions, daily challenge and a parent report. Works offline. No account.</p>
    <div class="chips" style="left:6%;top:80%"><span class="chip m">Math</span><span class="chip e">English</span><span class="chip">Offline</span></div>
    <img class="shot" src="${wideShot}" style="left:52%;top:16%;width:44%;transform:rotate(2deg)">
    <img class="shot" src="${wideShot2}" style="left:58%;top:52%;width:36%;transform:rotate(-1.5deg)">`,
  box1x1: (w, h) => `
    <div class="band" style="background:linear-gradient(160deg,#d5f3ee 0 48%,#fbdcec 48% 100%)"></div>
    <img class="logo" src="${emblem}" style="left:50%;top:8%;width:18%;height:auto;aspect-ratio:1;transform:translateX(-50%)">
    <h1 style="left:0;right:0;top:30%;text-align:center;font-size:7.4vw;padding:0 6%">TaleemSquare Math &amp; English Practice</h1>
    <p class="sub" style="left:0;right:0;top:58%;text-align:center;font-size:3.6vw;padding:0 10%">K-12 practice, hints and worked solutions. Works offline.</p>
    <img class="shot" src="${wideShot}" style="left:14%;top:72%;width:72%;border-radius:1.4vw">`,
  poster2x3: (w, h) => `
    <div class="band" style="background:linear-gradient(165deg,#d5f3ee 0 45%,#fbdcec 45% 100%)"></div>
    <img class="logo" src="${emblem}" style="left:50%;top:5%;width:22%;height:auto;aspect-ratio:1;transform:translateX(-50%)">
    <h1 style="left:0;right:0;top:22%;text-align:center;font-size:9vw;padding:0 7%">Math &amp; English Practice</h1>
    <p class="sub" style="left:0;right:0;top:40%;text-align:center;font-size:4.2vw;padding:0 9%">Hints, worked solutions, daily challenge and a parent report. No account. Works offline.</p>
    <img class="shot" src="${narrowShot}" style="left:27%;top:54%;width:46%;border-radius:2vw">`,
};
const jobs = [
  ["hero-2x1-2400x1200.png", "hero2x1", 2400, 1200],
  ["hero-16x9-1920x1080.png", "hero16x9", 1920, 1080],
  ["box-art-1x1-1080x1080.png", "box1x1", 1080, 1080],
  ["poster-2x3-720x1080.png", "poster2x3", 720, 1080],
  ["poster-2x3-1440x2160.png", "poster2x3", 1440, 2160],
];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
for (const [file, layout, w, h] of jobs) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<style>${css}</style><div class="art">${layouts[layout](w, h)}</div>`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, file) });
  await page.close();
}
await browser.close();
// 300x300 Store logo and 150x150 from the app icon.
const { default: sharp } = await import("sharp");
await sharp(join(root, "public", "icons", "icon-300x300.png")).toFile(join(out, "store-logo-1x1-300x300.png"));
await sharp(join(root, "public", "icons", "icon-1024x1024.png")).toFile(join(out, "store-logo-1x1-1024x1024.png"));
console.log(readdirSync(out).join("\n"));
void pathToFileURL;
