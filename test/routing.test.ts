import { describe, expect, it } from "vitest";
import { CONCERNS, NOINDEX_PATHS, SITE, UTM, VERIFIED_PATHS, appUrl, bookingPath, isVerified, tutoringPath, type Country } from "../src/routing";
import { helpLinks } from "../src/views/parents";

const COUNTRIES: Country[] = ["US", "UK", "CA", "AU", "AE"];

describe("tutoringPath and bookingPath only return verified taleemsquare.com paths", () => {
  it("every concern x grade K-12 x country resolves to a verified path", () => {
    let n = 0;
    for (const c of CONCERNS) for (let g = 0; g <= 12; g++) for (const country of COUNTRIES) {
      const p = tutoringPath(c.id, g, country);
      expect(isVerified(p), `${c.id} g${g} ${country} -> ${p}`).toBe(true);
      n++;
    }
    expect(n).toBe(CONCERNS.length * 13 * COUNTRIES.length);
  });
  it("booking goes to the math assessment or the reading page", () => {
    expect(bookingPath("math")).toBe("/free-math-assessment");
    expect(bookingPath("english")).toBe("/online-reading-tutoring");
  });
  it("the verified list has no duplicates, every path starts with a slash and has no query", () => {
    expect(new Set(VERIFIED_PATHS).size).toBe(VERIFIED_PATHS.length);
    for (const p of [...VERIFIED_PATHS, ...NOINDEX_PATHS]) expect(p).toMatch(/^\/[a-z0-9-/]*$/);
  });
  it("picks sensible grade pages", () => {
    expect(tutoringPath("math-general", 5, "US")).toBe("/5th-grade-math-tutoring");
    expect(tutoringPath("math-general", 4, "UK")).toBe("/year-5-maths-tutoring-uk");
    expect(tutoringPath("math-general", 4, "AU")).toBe("/year-4-maths-tutoring-australia");
    expect(tutoringPath("fractions", 4, "US")).toBe("/fractions-tutoring");
    expect(tutoringPath("grammar", 4, "US")).toBe("/grammar-tutoring");
  });
});

describe("appUrl adds the Windows app UTMs and nothing else", () => {
  it("uses the exact campaign values", () => {
    const u = new URL(appUrl("/free-math-assessment", "parents_book"));
    expect(u.origin).toBe(SITE);
    expect(u.pathname).toBe("/free-math-assessment");
    expect(Object.fromEntries(u.searchParams)).toEqual({
      utm_source: "windows_app",
      utm_medium: "app_referral",
      utm_campaign: "taleemsquare_learning",
      utm_content: "parents_book",
    });
    expect(UTM).toEqual({ utm_source: "windows_app", utm_medium: "app_referral", utm_campaign: "taleemsquare_learning" });
  });
  it("lowercases and limits utm_content to 40 safe characters", () => {
    const u = new URL(appUrl("/pricing", "Parents Report: Grade 5 (Ava)!! ".repeat(4)));
    const c = u.searchParams.get("utm_content") ?? "";
    expect(c.length).toBeLessThanOrEqual(40);
    expect(c).toMatch(/^[a-z0-9_-]+$/);
  });
  it("refuses a path that is not verified", () => {
    expect(() => appUrl("/made-up-page" as never, "x")).toThrow(/unverified/);
  });
  it("help links carry no child data: only four utm keys and only settings-chosen paths", () => {
    for (const country of COUNTRIES) for (const concern of CONCERNS) {
      const links = helpLinks(concern.subject, concern.id, 5, country);
      for (const url of Object.values(links)) {
        const u = new URL(url);
        expect([...u.searchParams.keys()].sort()).toEqual(["utm_campaign", "utm_content", "utm_medium", "utm_source"]);
        expect(isVerified(u.pathname)).toBe(true);
        expect(u.pathname + u.search).not.toMatch(/score|answer|name|email|result|report=|grade=/i);
        expect(u.searchParams.get("utm_source")).toBe("windows_app");
      }
    }
  });
});
