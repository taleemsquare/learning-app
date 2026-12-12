import { PARENT_CHECKLIST, SUPPORT_QUESTIONS, SCORING, supportChecker } from "@taleemsquare/assessment";
import { getCurriculumTopic } from "@taleemsquare/curriculum";
import { BAND_COLOR, BAND_LABEL, buildReport, renderReportHtml, renderReportPdf, type ReportOptions } from "@taleemsquare/report-generator";
import type { SkillResult } from "@taleemsquare/assessment";
import { type View, go, head, randomSeed } from "../app";
import { gradeLabel, countryInfo } from "../grades";
import { CONCERNS, appUrl, bookingPath, tutoringPath, type Concern } from "../routing";
import { store, type SavedCheck } from "../store";
import { clearDataFlow } from "./home";
import { download, html, pct, printHtml, $ } from "../util";

/** The gate is a simple "ask a grown-up" check for young children, not security. It re-locks after 15 minutes. */
const UNLOCK_MS = 15 * 60 * 1000;
let unlockedUntil = 0;
export const isUnlocked = (now = Date.now()) => now < unlockedUntil;
export const lock = () => { unlockedUntil = 0; };

export interface GateQuestion { text: string; answer: number }
export function gateQuestion(seed: number): GateQuestion {
  const a = 12 + (seed % 8);
  const b = 3 + (Math.floor(seed / 8) % 7);
  const c = 11 + (Math.floor(seed / 56) % 19);
  return { text: `What is ${a} × ${b} + ${c}?`, answer: a * b + c };
}

const TABS: Array<[string, string]> = [["report", "Report"], ["gaps", "What the gaps mean"], ["next", "Free next steps"], ["help", "Get help from a teacher"], ["data", "Data and privacy"]];

export const parents: View = (root, args) => {
  if (!isUnlocked()) return showGate(root, args);
  const tab = TABS.some(([id]) => id === args[0]) ? (args[0] as string) : "report";
  root.innerHTML = html`${head("For parents and carers", "Results from your child's skills checks, what they mean, and what to do next. Everything here is calculated on this device.")}
    <nav class="tabs" aria-label="Parent area">${TABS.map(([id, label]) => html`<a href="#/parents/${id}" ${id === tab ? 'aria-current="page"' : ""}>${label}</a>`)}<button type="button" class="btn ghost small" id="lock">Lock</button></nav>
    <div id="tab"></div>`.v;
  $(root, "#lock")?.addEventListener("click", () => { lock(); go(""); });
  const box = $(root, "#tab") as HTMLElement;
  ({ report: tabReport, gaps: tabGaps, next: tabNext, help: tabHelp, data: tabData })[tab as "report"]?.(box);
};

function showGate(root: HTMLElement, args: string[]): void {
  let q = gateQuestion(randomSeed());
  root.innerHTML = html`<section class="card gate" aria-labelledby="page-h">
    <h1 id="page-h" tabindex="-1">For parents and carers</h1>
    <p>This area has your child's report and information for adults. To continue, please answer this question.</p>
    <form id="gate" novalidate><label for="gate-a" class="prompt" id="gate-q">${q.text}</label>
      <input id="gate-a" class="text-answer" inputmode="numeric" autocomplete="off" aria-describedby="gate-q">
      <p class="bad" id="gate-err" role="alert" hidden>That is not right. Here is a new question.</p>
      <div class="actions"><button class="btn primary" type="submit">Continue</button><a class="btn ghost" href="#/">Back to home</a></div></form>
    <p class="muted small">This simple check keeps young children out of the parent area. It is not a password.</p></section>`.v;
  const input = $<HTMLInputElement>(root, "#gate-a") as HTMLInputElement;
  $(root, "#gate")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (Number(input.value.trim()) === q.answer && input.value.trim() !== "") {
      unlockedUntil = Date.now() + UNLOCK_MS;
      go(`parents/${args[0] ?? "report"}`);
      return;
    }
    q = gateQuestion(randomSeed());
    ($(root, "#gate-q") as HTMLElement).textContent = q.text;
    ($(root, "#gate-err") as HTMLElement).hidden = false;
    input.value = "";
    input.focus();
  });
  input.focus();
}

/* --------------------------------- Report ---------------------------------- */

export function reportOptions(c: SavedCheck): ReportOptions {
  const subject = c.subject;
  return {
    date: c.at.slice(0, 10),
    paper: "letter",
    footerText: "Made on this device by TaleemSquare: Math & English Practice. Nothing was uploaded.",
    resourcesHeading: "Optional: talk to a teacher",
    resources: [
      { title: "Book a free 45-minute assessment with a TaleemSquare teacher", url: appUrl(bookingPath(subject), "report_pdf"), description: "TaleemSquare makes this app. A one-to-one session with a real teacher; booking needs no payment details" },
    ],
  };
}

const dateText = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

function tabReport(box: HTMLElement): void {
  const checks = (["math", "english"] as const).map((s) => store.latestCheck(s)).filter((c): c is SavedCheck => Boolean(c));
  if (!checks.length) {
    box.innerHTML = `<div class="card"><h2>No skills check yet</h2><p>A skills check takes about 10 to 25 minutes and makes a report here on this device. Ask your child to try one, or do one together.</p><p><a class="btn primary" href="#/skills">Go to Skills check</a></p></div>${practiceSummary()}`;
    return;
  }
  box.innerHTML = checks.map((c) => reportCard(c)).join("") + practiceSummary() + historyList();
  checks.forEach((c) => {
    const card = box.querySelector(`[data-check="${c.id}"]`) as HTMLElement;
    $(card, ".pdf")?.addEventListener("click", async () => {
      const msg = $(card, ".msg") as HTMLElement;
      msg.textContent = "Making your PDF...";
      try {
        const bytes = await renderReportPdf(c.result, reportOptions(c));
        download(`skills-report-${c.subject}-${c.at.slice(0, 10)}.pdf`, bytes as BlobPart, "application/pdf");
        msg.textContent = "Done. The PDF was saved to your Downloads folder.";
      } catch {
        msg.textContent = "Sorry, the PDF could not be made. You can still use Print.";
      }
    });
    $(card, ".print")?.addEventListener("click", () => printHtml(renderReportHtml(c.result, reportOptions(c))));
  });
}

function reportCard(c: SavedCheck): string {
  const m = buildReport(c.result, { date: c.at.slice(0, 10) });
  return html`<section class="card report" data-check="${c.id}" aria-labelledby="r-${c.id}">
    <h2 id="r-${c.id}">${m.title}</h2>
    <p class="muted">${dateText(c.at)} &middot; ${gradeLabel(c.grade, store.settings.country)} &middot; ${c.subject === "math" ? "Math" : "English"}</p>
    <p class="summary">${m.summary}</p>
    <div class="table-wrap"><table><thead><tr><th scope="col">Skill</th><th scope="col">Correct</th><th scope="col">Result</th><th scope="col">What to do next</th></tr></thead><tbody>
      ${m.skills.map((s) => html`<tr><td>${s.label}</td><td>${s.score}</td><td><span class="band" style="--c:${BAND_COLOR[s.band]}">${s.bandLabel}</span></td><td>${s.recommendation}</td></tr>`)}</tbody></table></div>
    <div class="actions"><button type="button" class="btn primary pdf">Save report as PDF</button><button type="button" class="btn ghost print">Print</button></div>
    <p class="muted small msg" role="status"></p>
    <p class="muted small">${c.result.disclaimer}</p></section>`.v;
}

function practiceSummary(): string {
  const rows = Object.entries(store.data.practice).sort((a, b) => b[1].last.localeCompare(a[1].last)).slice(0, 8);
  if (!rows.length) return "";
  const labelOf = (k: string) => store.data.recent.find((r) => `${r.kind}:${r.id}` === k)?.label ?? k;
  return html`<section class="card" aria-labelledby="ps-h"><h2 id="ps-h">Recent practice</h2><div class="table-wrap"><table><thead><tr><th scope="col">Activity</th><th scope="col">Sessions</th><th scope="col">Correct</th><th scope="col">Best</th></tr></thead><tbody>
    ${rows.map(([k, s]) => html`<tr><td>${labelOf(k)}</td><td>${s.sessions}</td><td>${pct(s.correct, s.asked)}%</td><td>${s.best}%</td></tr>`)}</tbody></table></div></section>`.v;
}

function historyList(): string {
  if (store.data.checks.length < 2) return "";
  return html`<section class="card" aria-labelledby="hist-h"><h2 id="hist-h">Earlier checks</h2><ul class="recent">${store.data.checks.map((c) => html`<li><span>${c.result.title}</span><span class="muted">${dateText(c.at)}</span><strong>${Math.round(c.result.overallAccuracy * 100)}%</strong></li>`)}</ul></section>`.v;
}

/* ----------------------------- What the gaps mean --------------------------- */

const BAND_MEANING: Record<SkillResult["band"], string> = {
  secure: "Your child answered these questions confidently. A little regular review keeps the skill strong.",
  developing: "Your child understands the basics but made some mistakes. Short, regular practice usually closes this kind of gap.",
  "needs-practice": "Several answers were wrong. This skill needs more practice, and it may help to go back to the skills it builds on.",
  "not-enough-evidence": "Too few questions were answered to say anything yet. Try the check again, or practice this skill and recheck.",
};

function weakSkills(): Array<{ c: SavedCheck; s: SkillResult }> {
  return (["math", "english"] as const).flatMap((sub) => {
    const c = store.latestCheck(sub);
    return c ? c.result.skills.filter((s) => s.band === "needs-practice" || s.band === "developing").map((s) => ({ c, s })) : [];
  });
}

function tabGaps(box: HTMLElement): void {
  const weak = weakSkills();
  const prereq = (id: string): string[] => {
    try { return getCurriculumTopic(id).prerequisites.map((p) => { try { return getCurriculumTopic(p).title; } catch { return p; } }); } catch { return []; }
  };
  box.innerHTML = html`<section class="card"><h2>How to read the results</h2>
      <ul class="plain">${(Object.keys(BAND_LABEL) as Array<SkillResult["band"]>).map((b) => html`<li><span class="band" style="--c:${BAND_COLOR[b]}">${BAND_LABEL[b]}</span> ${BAND_MEANING[b]}</li>`)}</ul>
      <p class="muted small">How the bands are decided: ${SCORING.secure} ${SCORING.developing} ${SCORING.needsPractice}</p></section>
    <section class="card"><h2>What a gap is, and is not</h2>
      <p>A gap is a skill that has not quite set yet. Maths and reading skills build on each other, so a small gap early on can make later topics feel hard. That is common and fixable.</p>
      <p>A gap is not a label for your child, a school grade or a diagnosis. One short check shows how your child did on those questions today, which can be affected by tiredness, mood or an unfamiliar question style. If you have concerns about learning, talk to your child's teacher.</p></section>
    <section class="card"><h2>Your child's gaps</h2>${weak.length ? html`<ul class="plain gaps">${weak.map(({ s }) => html`<li><strong>${s.label}</strong> <span class="band" style="--c:${BAND_COLOR[s.band]}">${BAND_LABEL[s.band]}</span><br>${s.recommendation}${prereq(s.skill).length ? html`<br><span class="muted">Builds on: ${prereq(s.skill).join(", ")}.</span>` : ""}</li>`)}</ul>` : html`<p>${store.data.checks.length ? "No skill is in the developing or needs-practice bands in the latest checks. Nicely done." : "Complete a skills check to see this section."}</p>`}</section>`.v;
}

/* ------------------------------- Free next steps ---------------------------- */

function practiceHref(c: SavedCheck, s: SkillResult): string {
  return s.source === "passage" ? `#/reading/${s.skill}` : `#/practice/${s.source === "english" ? "english" : "math"}/${s.skill}`;
}

function tabNext(box: HTMLElement): void {
  const weak = weakSkills();
  box.innerHTML = html`<section class="card"><h2>Practice the gaps, free</h2>
      ${weak.length ? html`<p>Ten minutes a day on one skill at a time works better than a long session once a week. Start with the first one below.</p><ul class="plain">${weak.map(({ c, s }) => html`<li><a href="${practiceHref(c, s)}">Practice: ${s.label}</a></li>`)}</ul>` : html`<p>Do a <a href="#/skills">skills check</a> to get practice suggestions that match your child, or pick any topic in <a href="#/math">Math</a> or <a href="#/english">English</a>.</p>`}
      <ul class="plain"><li><a href="#/daily">Daily challenge</a>: five questions, a few minutes.</li><li><a href="#/worksheets">Worksheet maker</a>: print a sheet with an answer key.</li><li><a href="#/times">Times tables</a>: quick daily facts.</li></ul></section>
    <section class="card"><h2>Ideas that cost nothing</h2><ul class="plain">${PARENT_CHECKLIST.map((i) => html`<li>${i}</li>`)}</ul></section>
    <section class="card" aria-labelledby="sc-h"><h2 id="sc-h">Do we need extra help?</h2><p class="muted">Six quick questions about what you see at home. The answer lists free options first.</p>
      <form id="sc" novalidate>${SUPPORT_QUESTIONS.map((q) => html`<fieldset class="qfield"><legend>${q.question}</legend><div class="choices">${q.options.map((o, i) => html`<label class="choice"><input type="radio" name="${q.id}" value="${i}"><span>${o.label}</span></label>`)}</div></fieldset>`)}
        <div class="actions"><button class="btn primary" type="submit">See suggestions</button></div></form><div id="sc-out" role="status" aria-live="polite"></div></section>`.v;
  $(box, "#sc")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const answers: Record<string, number> = {};
    for (const q of SUPPORT_QUESTIONS) {
      const v = $<HTMLInputElement>(box, `input[name="${q.id}"]:checked`)?.value;
      if (v !== undefined) answers[q.id] = Number(v);
    }
    const r = supportChecker(answers);
    ($(box, "#sc-out") as HTMLElement).innerHTML = html`<div class="note card"><h3>${r.headline}</h3><p>${r.summary}</p><ul class="plain">${r.options.map((o) => html`<li><strong>${o.title}</strong> (${o.cost}): ${o.description}</li>`)}</ul><p class="muted small">${r.note}</p>${r.level === "structured-support" || r.level === "talk-to-school" ? html`<p><a href="#/parents/help">See the optional teacher help</a></p>` : ""}</div>`.v;
  });
}

/* ----------------------------------- Help ---------------------------------- */

export function helpLinks(subject: "math" | "english", concern: Concern, grade = store.settings.grade, country = store.settings.country) {
  return {
    book: appUrl(bookingPath(subject), "parents_book"),
    topic: appUrl(tutoringPath(concern, grade, country), "parents_topic"),
    pricing: appUrl("/pricing", "parents_pricing"),
    safety: appUrl("/child-safety", "parents_safety"),
  };
}

function tabHelp(box: HTMLElement): void {
  const last = store.data.checks[0];
  let subject: "math" | "english" = last?.subject ?? "math";
  const concernFor = (s: "math" | "english") => CONCERNS.filter((c) => c.subject === s);
  const render = (concern: Concern) => {
    const l = helpLinks(subject, concern);
    box.innerHTML = html`<section class="card offer" aria-labelledby="offer-h">
        <p class="label-tag">Optional offer from TaleemSquare, the company that makes this app</p>
        <h2 id="offer-h">Get help from a TaleemSquare teacher: book a free 45-minute assessment</h2>
        <p>Everything else in this app is free and stays free. If you would like a real teacher to look at your child's needs, this is how.</p>
        <div class="field-row"><div class="field"><label for="h-sub">Subject</label><select id="h-sub"><option value="math" ${subject === "math" ? "selected" : ""}>Math</option><option value="english" ${subject === "english" ? "selected" : ""}>English</option></select></div>
          <div class="field"><label for="h-con">What would you like help with?</label><select id="h-con">${concernFor(subject).map((c) => html`<option value="${c.id}" ${c.id === concern ? "selected" : ""}>${c.label}</option>`)}</select></div></div>
        <div class="actions"><a class="btn primary" id="book" href="${l.book}" target="_blank" rel="noopener noreferrer">Book a free 45-minute assessment</a><a class="btn ghost" id="topic" href="${l.topic}" target="_blank" rel="noopener noreferrer">See teaching for this topic</a></div>
        <ul class="plain"><li>Live one-to-one online classes with a real teacher, not AI, on Google Meet or Zoom.</li><li>Math and English for K-12, following US, UK, Canadian and Australian curricula.</li><li>A female supervisor joins every class, every class is recorded, and parents can join any class.</li><li>The same teacher every class, and you can switch teacher at no extra cost.</li><li>The first step is a free 45-minute one-to-one assessment. You book it without payment or card details.</li><li>Plans are monthly with no contract, and you can cancel anytime.</li></ul>
        <p class="muted small">These links open taleemsquare.com in your browser. Each link contains only the name of this app and the screen you were on, so TaleemSquare knows which app you came from. Nothing about your child, such as name, answers or scores, is in the link or sent anywhere. The topic page is chosen from the school year set in Settings (${gradeLabel(store.settings.grade, store.settings.country)}, ${countryInfo(store.settings.country).label}).</p>
        <p class="small"><a href="${l.pricing}" target="_blank" rel="noopener noreferrer">Plans and pricing</a> &middot; <a href="${l.safety}" target="_blank" rel="noopener noreferrer">How TaleemSquare keeps children safe</a></p></section>`.v;
    $<HTMLSelectElement>(box, "#h-sub")?.addEventListener("change", (e) => {
      subject = (e.target as HTMLSelectElement).value as "math" | "english";
      render(concernFor(subject)[0]?.id ?? "math-general");
    });
    $<HTMLSelectElement>(box, "#h-con")?.addEventListener("change", (e) => render((e.target as HTMLSelectElement).value as Concern));
  };
  render(concernFor(subject)[0]?.id ?? "math-general");
}

/* ----------------------------------- Data ---------------------------------- */

function tabData(box: HTMLElement): void {
  const s = store.summary();
  box.innerHTML = html`<section class="card"><h2>Your data stays on this device</h2>
      <ul class="plain"><li>This app has no accounts, no ads, no analytics and no tracking.</li><li>It makes no network requests except to load the app itself. After the first load it works fully offline.</li><li>Stored here: ${s.sessions} practice session${s.sessions === 1 ? "" : "s"}, ${s.checks} saved skills check${s.checks === 1 ? "" : "s"}, ${s.dailyDays} day${s.dailyDays === 1 ? "" : "s"} of daily challenge results, and your school year setting.</li><li>No child names, emails or other personal details are asked for or stored.</li></ul>
      <p><a href="privacy.html">Read the privacy policy</a> &middot; <a href="about.html">About this app</a></p>
      <button class="btn danger" id="clear" type="button">Clear all data from this device</button></section>`.v;
  $(box, "#clear")?.addEventListener("click", () => clearDataFlow());
}
