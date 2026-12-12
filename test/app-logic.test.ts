import { generateQuestion, TOPICS } from "@taleemsquare/math-engine";
import { ENGLISH_ACTIVITIES, generateEnglishQuestion } from "@taleemsquare/english-tools";
import { AssessmentSession, gradeDiagnostic } from "@taleemsquare/assessment";
import { describe, expect, it } from "vitest";
import { hintsFor } from "../src/quiz";
import { gateQuestion, isUnlocked, lock, reportOptions } from "../src/views/parents";
import { dailyQuestions } from "../src/views/practice";
import { CALCULATORS } from "../src/views/tools";
import { COUNTRIES, GRADES, gradeLabel } from "../src/grades";
import { isVerified } from "../src/routing";

describe("hints", () => {
  it("give a nudge, never the final answer, for every math topic and English activity", () => {
    for (const t of TOPICS) for (const diff of [1, 2, 3] as const) {
      const q = generateQuestion(t.id, { seed: 7, difficulty: diff });
      const hints = hintsFor(q);
      expect(hints.length).toBeGreaterThan(0);
      expect(hints.length).toBeLessThanOrEqual(2);
      if (q.answer.length >= 4 && !t.description.includes(q.answer)) for (const h of hints) expect(h, `${t.id}`).not.toContain(q.answer);
    }
    for (const a of ENGLISH_ACTIVITIES) {
      const q = generateEnglishQuestion(a.id, { seed: 3 });
      expect(hintsFor(q).length).toBeGreaterThan(0);
    }
  });
});

describe("parent gate", () => {
  it("asks an arithmetic question with the right answer", () => {
    for (let s = 0; s < 500; s++) {
      const q = gateQuestion(s);
      const m = q.text.match(/(\d+) × (\d+) \+ (\d+)/);
      expect(m).not.toBeNull();
      expect(q.answer).toBe(Number(m?.[1]) * Number(m?.[2]) + Number(m?.[3]));
      expect(q.answer).toBeGreaterThan(40);
    }
  });
  it("is locked by default", () => {
    lock();
    expect(isUnlocked()).toBe(false);
  });
});

describe("daily challenge", () => {
  it("is the same for a given date and grade, and changes by date and grade", () => {
    const a = dailyQuestions(new Date(2026, 11, 12), 4, "en-US").map((q) => q.id);
    expect(dailyQuestions(new Date(2026, 11, 12), 4, "en-US").map((q) => q.id)).toEqual(a);
    expect(dailyQuestions(new Date(2026, 11, 13), 4, "en-US").map((q) => q.id)).not.toEqual(a);
    expect(dailyQuestions(new Date(2026, 11, 12), 8, "en-US").map((q) => q.id)).not.toEqual(a);
    expect(a).toHaveLength(5);
  });
  it("works for every grade K-12", () => {
    for (const g of GRADES) expect(dailyQuestions(new Date(2026, 11, 12), g, "en-GB")).toHaveLength(5);
  });
});

describe("calculators", () => {
  it("every calculator runs with its default values and shows steps", () => {
    for (const c of CALCULATORS) {
      const v: Record<string, string> = {};
      c.fields.forEach((f, i) => { v[f.id] = f.type === "select" ? (f.options?.[f.id === "to" ? 1 : 0]?.[0] ?? "") : (f.value ?? ""); void i; });
      const r = c.run(v);
      expect(r.result, c.id).toBeTruthy();
      expect(r.steps.length, c.id).toBeGreaterThan(0);
    }
  });
  it("gives a friendly error for bad input", () => {
    const fr = CALCULATORS.find((c) => c.id === "percent");
    expect(() => fr?.run({ mode: "of", p: "abc", q: "5" })).toThrow(/number/i);
  });
});

describe("grades and countries", () => {
  it("labels K-12 for all four school systems", () => {
    expect(gradeLabel(0, "US")).toBe("Kindergarten");
    expect(gradeLabel(4, "UK")).toBe("Year 5");
    expect(gradeLabel(0, "AU")).toBe("Foundation");
    expect(gradeLabel(12, "CA")).toBe("Grade 12");
    for (const c of COUNTRIES) for (const g of GRADES) expect(gradeLabel(g, c.id)).toBeTruthy();
  });
});

describe("skills check and report", () => {
  it("completes a check for every grade and produces a result with skills", () => {
    for (const g of GRADES) {
      const s = new AssessmentSession(gradeDiagnostic("math", g, "short"), 1);
      while (!s.isComplete) { const q = s.current(); if (!q) break; s.answer(q.answer); }
      const r = s.result();
      expect(r.totalCorrect).toBe(r.totalAttempted);
      expect(r.skills.length).toBeGreaterThan(0);
    }
  });
  it("the report's only outside link is a verified, UTM-tagged TaleemSquare booking link", () => {
    const s = new AssessmentSession(gradeDiagnostic("english", 3, "short"), 2);
    const opts = reportOptions({ id: "1", at: new Date().toISOString(), subject: "english", grade: 3, result: s.result() });
    expect(opts.resources).toHaveLength(1);
    const u = new URL(opts.resources?.[0]?.url ?? "");
    expect(isVerified(u.pathname)).toBe(true);
    expect(u.searchParams.get("utm_source")).toBe("windows_app");
    expect(u.searchParams.get("utm_content")).toBe("report_pdf");
    expect([...u.searchParams.keys()]).toHaveLength(4);
  });
});
