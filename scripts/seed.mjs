// Builds realistic saved data (one math and one English skills check, some practice) for screenshots.
import { AssessmentSession, gradeDiagnostic, readingSkillsCheck } from "@taleemsquare/assessment";

function run(blueprint, seed, accuracy) {
  const s = new AssessmentSession(blueprint, seed);
  let i = 0;
  while (!s.isComplete) {
    const q = s.current();
    if (!q) break;
    const right = (i * 7 + seed) % 10 < accuracy * 10;
    s.answer(right ? q.answer : q.kind === "choice" ? (q.choices ?? []).find((c) => c !== q.answer) ?? "x" : "0.123");
    i++;
  }
  return s.result();
}

export function makeSeed(now = new Date()) {
  const iso = now.toISOString();
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return {
    v: 1,
    settings: { country: "US", grade: 4, theme: "light", setupDone: true },
    practice: {
      "math:add-unlike-fractions": { sessions: 3, correct: 24, asked: 30, best: 90, last: key(now) },
      "math:multiplication-facts": { sessions: 2, correct: 15, asked: 20, best: 80, last: key(now) },
      "english:synonyms": { sessions: 1, correct: 6, asked: 8, best: 75, last: key(now) },
    },
    recent: [
      { at: iso, kind: "math", id: "add-unlike-fractions", label: "Add fractions with unlike denominators", correct: 9, total: 10 },
      { at: iso, kind: "math", id: "multiplication-facts", label: "Multiplication facts", correct: 8, total: 10 },
      { at: iso, kind: "english", id: "synonyms", label: "Synonyms", correct: 6, total: 8 },
    ],
    daily: { last: key(yesterday), streak: 3, best: 5, results: { [key(yesterday)]: { correct: 4, total: 5 } } },
    checks: [
      { id: "1", at: iso, subject: "math", grade: 4, result: run(gradeDiagnostic("math", 4, "standard"), 11, 0.68) },
      { id: "2", at: iso, subject: "english", grade: 4, result: run(readingSkillsCheck(4), 5, 0.75) },
    ],
    pendingCheck: null,
  };
}
