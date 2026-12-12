import { beforeEach, describe, expect, it } from "vitest";
import { STORE_KEY, Store, WIDGET_KEYS, dayKey } from "../src/store";

let s: Store;
beforeEach(() => { localStorage.clear(); s = new Store(); });
const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);

describe("local progress store", () => {
  it("starts with defaults and records practice sessions as counts only", () => {
    s.recordSession("math", "fractions", "Fractions", 8, 10, d(2026, 12, 1));
    s.recordSession("math", "fractions", "Fractions", 10, 10, d(2026, 12, 2));
    const p = s.data.practice["math:fractions"];
    expect(p).toMatchObject({ sessions: 2, correct: 18, asked: 20, best: 100, last: "2026-12-02" });
    expect(JSON.stringify(s.data)).not.toMatch(/email|name":/);
    expect(JSON.parse(localStorage.getItem(STORE_KEY) as string).practice["math:fractions"].sessions).toBe(2);
  });
  it("ignores empty sessions and caps the recent list", () => {
    s.recordSession("math", "x", "X", 0, 0);
    expect(s.data.recent).toHaveLength(0);
    for (let i = 0; i < 80; i++) s.recordSession("math", "x", "X", 1, 2);
    expect(s.data.recent.length).toBe(60);
  });
  it("counts a daily streak across consecutive days and resets after a gap", () => {
    s.recordDaily(4, 5, d(2026, 12, 1));
    s.recordDaily(5, 5, d(2026, 12, 2));
    expect(s.recordDaily(3, 5, d(2026, 12, 3)).streak).toBe(3);
    expect(s.currentStreak(d(2026, 12, 4))).toBe(3);
    expect(s.currentStreak(d(2026, 12, 6))).toBe(0);
    expect(s.recordDaily(5, 5, d(2026, 12, 10)).streak).toBe(1);
    expect(s.data.daily.best).toBe(3);
  });
  it("only counts the first daily result of a day", () => {
    s.recordDaily(1, 5, d(2026, 12, 1));
    expect(s.recordDaily(5, 5, d(2026, 12, 1)).results["2026-12-01"]).toEqual({ correct: 1, total: 5 });
    expect(s.data.daily.streak).toBe(1);
  });
  it("survives corrupt storage", () => {
    localStorage.setItem(STORE_KEY, "{not json");
    expect(new Store().settings.grade).toBe(4);
  });
  it("clearAll removes the app key and the widget keys", () => {
    for (const k of WIDGET_KEYS) localStorage.setItem(k, "{}");
    s.updateSettings({ grade: 7, setupDone: true });
    s.recordSession("math", "x", "X", 1, 2);
    s.clearAll();
    expect(localStorage.getItem(STORE_KEY)).toBeNull();
    for (const k of WIDGET_KEYS) expect(localStorage.getItem(k)).toBeNull();
    expect(s.settings).toMatchObject({ grade: 4, setupDone: false });
    expect(s.summary()).toEqual({ sessions: 0, checks: 0, dailyDays: 0 });
  });
  it("dayKey uses local calendar dates", () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});
