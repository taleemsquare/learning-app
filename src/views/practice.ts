import { ENGLISH_ACTIVITIES, generateEnglishSet, getPassage, passageQuestions, passagesForGrade, PASSAGES, passageText } from "@taleemsquare/english-tools";
import { generateQuestionSet, getTopic, hasTopic, topicsForGrade, type Difficulty, type Question } from "@taleemsquare/math-engine";
import { STRAND_LABELS } from "@taleemsquare/curriculum";
import { type View, go, gradeText, head, randomSeed, variant } from "../app";
import { mountQuiz } from "../quiz";
import { dayKey, store } from "../store";
import { esc, html, pct, $, $$ } from "../util";

const DIFF: Array<{ id: Difficulty; label: string; note: string }> = [
  { id: 1, label: "Easy", note: "A gentle start" },
  { id: 2, label: "Medium", note: "Just right for most" },
  { id: 3, label: "Hard", note: "A real challenge" },
];

const strandName = (id: string) => STRAND_LABELS.us[id] ?? id.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
const badge = (key: string) => {
  const s = store.data.practice[key];
  return s ? `<span class="chip on" title="Best score">${s.best}% best</span>` : "";
};

export const mathHub: View = (root) => {
  const g = store.settings.grade;
  const topics = topicsForGrade(g, { includeReview: true });
  const own = new Set(topicsForGrade(g).map((t) => t.id));
  const byStrand = new Map<string, typeof topics>();
  for (const t of topics) byStrand.set(t.strand, [...(byStrand.get(t.strand) ?? []), t]);
  root.innerHTML = html`${head("Math", `Practice for ${gradeText()}. Pick a topic, or mix them all.`)}
    <ul class="tool-row">
      <li><a class="tool" href="#/practice/math/mixed"><strong>Mixed practice</strong><span>Questions from all ${gradeText()} topics</span></a></li>
      <li><a class="tool" href="#/times"><strong>Times tables</strong><span>Table grid and practice</span></a></li>
      <li><a class="tool" href="#/calculators"><strong>Calculators with steps</strong><span>See how every answer is worked out</span></a></li>
      <li><a class="tool" href="#/worksheets"><strong>Worksheets</strong><span>Make a printable PDF</span></a></li>
    </ul>
    <h2>Practice by topic</h2>
    ${[...byStrand.entries()].map(([strand, ts]) => html`<section class="topic-group" aria-labelledby="s-${strand}"><h3 id="s-${strand}">${strandName(strand)}</h3>
      <ul class="topic-list">${ts.map((t) => html`<li><a class="topic" href="#/practice/math/${t.id}"><span class="t">${t.title}${own.has(t.id) ? "" : " (review)"}</span><span class="d">${t.description}</span></a></li>`)}</ul></section>`)}
  `.v;
  // Add best-score chips without escaping issues.
  $$(root, ".topic").forEach((a) => {
    const id = a.getAttribute("href")?.split("/").pop() ?? "";
    const b = badge(`math:${id}`);
    if (b) a.insertAdjacentHTML("beforeend", b);
  });
};

export const englishHub: View = (root) => {
  const g = store.settings.grade;
  const acts = ENGLISH_ACTIVITIES.filter((a) => g >= a.grades[0] && g <= a.grades[1]);
  const shown = acts.length ? acts : ENGLISH_ACTIVITIES;
  const passages = passagesForGrade(g);
  const list = passages.length ? passages : PASSAGES.slice(0, 3);
  root.innerHTML = html`${head("English", `Reading, phonics, grammar, vocabulary and spelling for ${gradeText()}.`)}
    <h2>Reading passages</h2>
    <p class="muted">Read a short original text, then answer questions about it.</p>
    <ul class="topic-list">${list.map((p) => html`<li><a class="topic" href="#/reading/${p.id}"><span class="t">${p.title}</span><span class="d">${p.genre === "fiction" ? "Story" : "Non-fiction"} &middot; ${p.questions.length} questions</span></a></li>`)}</ul>
    <h2>Word and language skills</h2>
    <ul class="topic-list">${shown.map((a) => html`<li><a class="topic" href="#/practice/english/${a.id}"><span class="t">${a.title}</span><span class="d">${a.description}</span></a></li>`)}</ul>`.v;
  $$(root, ".topic").forEach((a) => {
    const href = a.getAttribute("href") ?? "";
    const id = href.split("/").pop() ?? "";
    const b = badge(href.includes("/reading/") ? `reading:${id}` : `english:${id}`);
    if (b) a.insertAdjacentHTML("beforeend", b);
  });
};

function levelPicker(root: HTMLElement, title: string, sub: string, base: string, back: { href: string; label: string }): void {
  root.innerHTML = html`${head(title, sub, back)}
    <div class="level-grid" role="group" aria-label="Choose a level">${DIFF.map((d) => html`<a class="level" href="#/${base}/${d.id}"><strong>${d.label}</strong><span>${d.note}</span></a>`)}</div>`.v;
}

export const practice: View = (root, args) => {
  const [kind, id = "", lvl] = args;
  const g = store.settings.grade;
  if (kind === "math") {
    const mixed = id === "mixed";
    if (!mixed && !hasTopic(id)) return go("math");
    const title = mixed ? `Mixed ${gradeText()} practice` : getTopic(id).title;
    if (!lvl) return levelPicker(root, title, "Choose a level to begin.", `practice/math/${id}`, { href: "math", label: "Math" });
    const diff = Number(lvl) as Difficulty;
    const topics = mixed ? topicsForGrade(g).map((t) => t.id) : [id];
    const questions = generateQuestionSet({ topics, count: 10, seed: randomSeed(), difficulty: diff });
    root.innerHTML = head(title, "", { href: "math", label: "Math" }) + `<div id="quiz"></div>`;
    mountQuiz($(root, "#quiz") as HTMLElement, {
      heading: title,
      sub: "Check each answer. Use a hint if you get stuck.",
      questions,
      onDone: (r) => store.recordSession("math", id, title, r.correct, r.total),
      doneActions: () => `<a class="btn primary" href="#/practice/math/${id}/${lvl}" data-again>Practice again</a><a class="btn ghost" href="#/math">Back to Math</a>`,
    });
    return;
  }
  if (kind === "english") {
    const act = ENGLISH_ACTIVITIES.find((a) => a.id === id);
    if (!act) return go("english");
    if (!lvl) return levelPicker(root, act.title, "Choose a level to begin.", `practice/english/${id}`, { href: "english", label: "English" });
    const questions = generateEnglishSet({ activities: [id], count: 8, seed: randomSeed(), difficulty: Number(lvl) as Difficulty, variant: variant() });
    root.innerHTML = head(act.title, "", { href: "english", label: "English" }) + `<div id="quiz"></div>`;
    mountQuiz($(root, "#quiz") as HTMLElement, {
      heading: act.title,
      sub: "Choose an answer, then read why it is right.",
      questions,
      onDone: (r) => store.recordSession("english", id, act.title, r.correct, r.total),
      doneActions: () => `<a class="btn primary" href="#/practice/english/${id}/${lvl}" data-again>Practice again</a><a class="btn ghost" href="#/english">Back to English</a>`,
    });
    return;
  }
  go("");
};

export const reading: View = (root, args) => {
  const id = args[0] ?? "";
  const p = PASSAGES.find((x) => x.id === id);
  if (!p) return go("english");
  const v = variant();
  root.innerHTML = head(`Reading: ${esc(p.title)}`, "", { href: "english", label: "English" }) + `<div id="quiz"></div>`;
  mountQuiz($(root, "#quiz") as HTMLElement, {
    heading: p.title,
    sub: "Read the text first. You can look back at it while you answer.",
    passage: { title: p.title, text: passageText(getPassage(id), v) },
    questions: passageQuestions(getPassage(id), v),
    onDone: (r) => store.recordSession("reading", id, `Reading: ${p.title}`, r.correct, r.total),
    doneActions: () => `<a class="btn primary" href="#/reading/${id}">Read it again</a><a class="btn ghost" href="#/english">Back to English</a>`,
  });
};

/** Five questions that are the same for a given day and grade: three math, two English. */
export function dailyQuestions(date = new Date(), grade = store.settings.grade, spelling: "en-US" | "en-GB" = variant()): Question[] {
  const seed = `daily:${dayKey(date)}:${grade}`;
  const math = generateQuestionSet({ topics: topicsForGrade(grade).map((t) => t.id), count: 3, seed, difficulty: 2 });
  const acts = ENGLISH_ACTIVITIES.filter((a) => grade >= a.grades[0] && grade <= a.grades[1]).map((a) => a.id);
  const eng = generateEnglishSet({ activities: acts.length ? acts : ["antonyms"], count: 2, seed, difficulty: 2, variant: spelling });
  return [...math, ...eng];
}

export const daily: View = (root) => {
  const today = dayKey();
  const done = store.data.daily.results[today];
  const streak = store.currentStreak();
  root.innerHTML = head("Daily challenge", `Five new questions every day for ${gradeText()}. Same for everyone, so you can try it with a friend.`) + `<p class="chip-row"><span class="chip ${streak ? "on" : ""}">${streak} day streak</span><span class="chip">Best: ${store.data.daily.best}</span></p>` + (done ? `<div class="card"><h2>Today's challenge is done</h2><p>You got ${done.correct} out of ${done.total}. Come back tomorrow for a new one and keep your streak going.</p><p><a class="btn primary" href="#/math">Practice some more</a></p></div>` : "") + `<div id="quiz"></div>`;
  if (done) return;
  mountQuiz($(root, "#quiz") as HTMLElement, {
    heading: "Today's challenge",
    sub: "Three math questions and two English questions.",
    questions: dailyQuestions(),
    onDone: (r) => {
      store.recordDaily(r.correct, r.total);
      store.recordSession("daily", today, "Daily challenge", r.correct, r.total);
    },
    doneNote: "Your streak grows by one each day you finish the challenge.",
    doneActions: () => `<a class="btn primary" href="#/">Home</a><a class="btn ghost" href="#/progress">My progress</a>`,
  });
};

export const progress: View = (root) => {
  const sessions = store.summary().sessions;
  const streak = store.currentStreak();
  const entries = Object.entries(store.data.practice);
  const stars = entries.filter(([, s]) => s.best >= 80).length;
  root.innerHTML = html`${head("My progress", "Stars, streaks and what you practiced. Only you and your family can see this: it never leaves this device.")}
    <div class="stat-grid">
      <div class="stat"><span class="n">${sessions}</span><span class="l">practice sessions</span></div>
      <div class="stat"><span class="n">${stars}</span><span class="l">topics with 80%+ <span aria-hidden="true">&#9733;</span></span></div>
      <div class="stat"><span class="n">${streak}</span><span class="l">day streak</span></div>
      <div class="stat"><span class="n">${store.data.daily.best}</span><span class="l">best streak</span></div>
    </div>
    <h2>Recent practice</h2>
    ${store.data.recent.length ? html`<ul class="recent">${store.data.recent.slice(0, 12).map((r) => html`<li><span>${r.label}</span><span class="muted">${new Date(r.at).toLocaleDateString()}</span><strong>${pct(r.correct, r.total)}%${pct(r.correct, r.total) >= 80 ? " ★" : ""}</strong></li>`)}</ul>` : html`<p class="muted">Nothing yet. Try a <a href="#/math">math topic</a> or an <a href="#/english">English passage</a>.</p>`}`.v;
};
