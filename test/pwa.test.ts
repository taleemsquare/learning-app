// @vitest-environment node
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { manifest } from "../src/manifest";

const root = join(__dirname, "..");
const m = manifest("/learning-app/");
const pub = (rel: string) => join(root, "public", rel);

describe("web app manifest (Microsoft Store / PWABuilder)", () => {
  it("has the required identity, scope and display fields", () => {
    expect(m.id).toBe("/learning-app/");
    expect(m.start_url).toBe("/learning-app/");
    expect(m.scope).toBe("/learning-app/");
    expect(m.start_url.startsWith(m.scope)).toBe(true);
    expect(m.display).toBe("standalone");
    expect(m.name).toBe("TaleemSquare: Math & English Practice");
    expect(m.name.length).toBeLessThanOrEqual(256);
    expect(m.short_name.length).toBeLessThanOrEqual(12);
    expect(m.description.length).toBeGreaterThan(40);
    expect(m.categories).toEqual(["education", "kids"]);
    expect(m.launch_handler.client_mode).toContain("navigate-existing");
    expect(m.theme_color).toMatch(/^#[0-9a-f]{6}$/);
    expect(m.background_color).toMatch(/^#[0-9a-f]{6}$/);
    expect(m.prefer_related_applications).toBe(false);
  });
  it("lists every icon size PWABuilder's Windows package and the Store use, plus maskable", () => {
    const sizes = new Set(m.icons.filter((i) => i.purpose === "any").map((i) => i.sizes));
    const need = [
      // Level 2 and 3 tiles, store logo, splash
      ...[44, 55, 66, 88, 176, 71, 89, 107, 142, 284, 150, 188, 225, 300, 600, 310, 388, 465, 620, 1240, 50, 63, 75, 100, 200].map((s) => `${s}x${s}`),
      "310x150", "350x150", "388x188", "465x225", "620x300", "775x375", "930x450", "1240x600", "2480x1200",
      // Level 4 target sizes
      ...[16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 256].map((s) => `${s}x${s}`),
      "192x192", "512x512",
    ];
    for (const n of need) expect(sizes.has(n), `missing ${n}`).toBe(true);
    const maskable = m.icons.filter((i) => i.purpose === "maskable").map((i) => i.sizes);
    expect(maskable).toEqual(expect.arrayContaining(["192x192", "512x512"]));
  });
  it("every icon file exists, is a PNG, and has exactly the declared dimensions", async () => {
    for (const i of m.icons) {
      const file = pub(i.src);
      expect(existsSync(file), i.src).toBe(true);
      const meta = await sharp(file).metadata();
      expect(meta.format).toBe("png");
      expect(`${meta.width}x${meta.height}`, i.src).toBe(i.sizes);
    }
  });
  it("has real screenshots, wide and narrow, that match their declared size", async () => {
    const wide = m.screenshots.filter((s) => s.form_factor === "wide");
    const narrow = m.screenshots.filter((s) => s.form_factor === "narrow");
    expect(wide.length).toBeGreaterThanOrEqual(3);
    expect(narrow.length).toBeGreaterThanOrEqual(1);
    for (const s of m.screenshots) {
      expect(statSync(pub(s.src)).size, s.src).toBeGreaterThan(10_000);
      const meta = await sharp(pub(s.src)).metadata();
      expect(`${meta.width}x${meta.height}`, s.src).toBe(s.sizes);
      expect(s.label.length).toBeGreaterThan(3);
    }
  });
  it("has shortcuts inside the scope, each with a name and url", () => {
    expect(m.shortcuts.length).toBeGreaterThanOrEqual(3);
    expect(m.shortcuts.length).toBeLessThanOrEqual(10);
    for (const s of m.shortcuts) {
      expect(s.name.length).toBeGreaterThan(2);
      expect(s.url.startsWith("/learning-app/")).toBe(true);
    }
  });
});

describe("privacy and offline guarantees in the HTML", () => {
  const index = readFileSync(join(root, "index.html"), "utf8");
  it("the app's content security policy only allows connections to itself", () => {
    expect(index).toMatch(/connect-src 'self'/);
    expect(index).toMatch(/default-src 'self'/);
    expect(index).not.toMatch(/https?:\/\/(?!localhost)[^"']*\.(js|css)/);
  });
  it("privacy.html and about.html exist and say the important things", () => {
    const p = readFileSync(join(root, "privacy.html"), "utf8");
    for (const phrase of ["No accounts", "no analytics", "Clear all my data", "children", "taleemsquare.com/contact"]) expect(p.toLowerCase()).toContain(phrase.toLowerCase());
    expect(existsSync(join(root, "about.html"))).toBe(true);
  });
  it("source files contain no analytics or tracking SDKs and no taleemsquare.com links outside the routing module and policy pages", () => {
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));
    for (const f of files(join(root, "src")).filter((x) => /\.(ts|css)$/.test(x))) {
      const t = readFileSync(f, "utf8");
      expect(t, f).not.toMatch(/google-analytics|gtag\(|googletagmanager|facebook\.net|segment\.com|mixpanel|hotjar|clarity\.ms|sentry|fetch\(\s*["'`]https?:/i);
      if (!/routing\.ts$/.test(f)) expect(t, f).not.toMatch(/https?:\/\/[^"'` ]*taleemsquare\.com/);
    }
  });
});
