import { checkAnswer, getTopic, type Question } from "@taleemsquare/math-engine";
import { esc, html, pct, $, $$ } from "./util";

export interface QuizResult { correct: number; total: number; hintsUsed: number; missed: Question[] }

export interface QuizOptions {
  heading: string;
  sub?: string;
  questions: Question[];
  /** Reading passage shown above each question. */
  passage?: { title: string; text: string };
  onDone: (r: QuizResult) => void;
  /** Rendered under the score at the end (buttons added by the caller). */
  doneActions?: (r: QuizResult) => string;
  doneNote?: string;
}

/** Up to two hints that never give away the answer: what the skill is, then the first step of the method. */
export function hintsFor(q: Question): string[] {
  const out: string[] = [];
  try {
    const t = getTopic(q.topic);
    out.push(`Think about it like this: ${t.description.replace(/\.$/, "")}.`);
  } catch {
    /* english activities are not math topics */
  }
  const first = q.solution[0];
  if (q.solution.length > 1 && first) out.push(`First step: ${first.text}`);
  if (out.length === 0 && first && q.solution.length > 1) out.push(first.text);
  if (out.length === 0) out.push("Read the question slowly. Underline the important words, then try it step by step.");
  return out.slice(0, 2);
}

export function mountQuiz(root: HTMLElement, o: QuizOptions): void {
  let i = 0;
  let correct = 0;
  let hintsUsed = 0;
  const missed: Question[] = [];

  const showQuestion = () => {
    const q = o.questions[i];
    if (!q) return finish();
    const n = o.questions.length;
    const hints = hintsFor(q);
    let hintsShown = 0;
    let answered = false;
    const choiceMode = q.kind === "choice";
    root.innerHTML = html`
      <section class="quiz card" aria-label="${o.heading}">
        ${o.sub ? html`<p class="muted">${o.sub}</p>` : ""}
        <div class="meta"><span>Question ${i + 1} of ${n}</span><span>${correct} correct</span></div>
        <div class="bar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${i}"><span style="width:${(i / n) * 100}%"></span></div>
        ${o.passage ? html`<div class="passage" tabindex="0" role="region" aria-label="Reading passage: ${o.passage.title}"><h3>${o.passage.title}</h3>${o.passage.text.split(/\n\n+/).map((p) => html`<p>${p}</p>`)}</div>` : ""}
        <form novalidate>
          <fieldset class="qfield">
            <legend class="prompt" id="qp">${q.prompt}</legend>
            ${choiceMode
              ? html`<div class="choices">${(q.choices ?? []).map((c) => html`<label class="choice"><input type="radio" name="ans" value="${c}"><span>${c}</span></label>`)}</div>`
              : html`<label for="ans" class="sr-only">Your answer</label><input id="ans" name="ans" class="text-answer" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="text" aria-describedby="qfmt">${q.hint ? html`<p class="muted small" id="qfmt">${q.hint}</p>` : ""}`}
          </fieldset>
          <div class="actions">
            <button type="submit" class="btn primary check">Check answer</button>
            <button type="button" class="btn ghost hint">Hint</button>
            <button type="button" class="btn ghost reveal">I am not sure</button>
          </div>
        </form>
        <div class="hints" aria-live="polite"></div>
        <div class="feedback" role="status" aria-live="polite"></div>
      </section>`.v;

    const form = $<HTMLFormElement>(root, "form") as HTMLFormElement;
    const fb = $(root, ".feedback") as HTMLElement;
    const hintBox = $(root, ".hints") as HTMLElement;
    const checkBtn = $<HTMLButtonElement>(root, ".check") as HTMLButtonElement;
    const hintBtn = $<HTMLButtonElement>(root, ".hint") as HTMLButtonElement;
    const revealBtn = $<HTMLButtonElement>(root, ".reveal") as HTMLButtonElement;

    const value = () =>
      choiceMode
        ? ($<HTMLInputElement>(root, "input[name=ans]:checked")?.value ?? "")
        : ($<HTMLInputElement>(root, "#ans")?.value ?? "");

    const lock = () => {
      answered = true;
      $$<HTMLInputElement>(root, "input").forEach((x) => (x.disabled = true));
      hintBtn.hidden = true;
      revealBtn.hidden = true;
      checkBtn.textContent = i + 1 < n ? "Next question" : "See my score";
      checkBtn.focus();
    };
    const solution = (open: boolean) =>
      html`<details class="solution" ${open ? "open" : ""}><summary>Worked solution</summary><ol class="steps">${q.solution.map((s) => html`<li>${s.text}${s.math ? html`<br><code>${s.math}</code>` : ""}</li>`)}</ol></details>`.v;

    const grade = (given: string, revealed: boolean) => {
      if (!revealed && !given.trim()) {
        fb.innerHTML = `<p class="bad">${choiceMode ? "Choose an answer first." : "Type your answer first."}</p>`;
        return;
      }
      const res = revealed ? { correct: false, feedback: "", almost: false } : (checkAnswer(q, given) as { correct: boolean; feedback: string; almost?: boolean });
      if (!revealed && !res.correct && res.almost) {
        fb.innerHTML = `<p class="bad">${esc(res.feedback)}</p>`;
        return;
      }
      if (res.correct) correct++;
      else missed.push(q);
      fb.innerHTML = `<p class="${res.correct ? "good" : revealed ? "" : "bad"}"><strong>${res.correct ? "Correct! Well done." : revealed ? "No problem. Here is the answer." : "Not quite."}</strong>${res.correct ? "" : ` The answer is <strong>${esc(q.answer)}</strong>.`}</p>${solution(!res.correct)}`;
      lock();
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (answered) {
        i++;
        showQuestion();
        window.scrollTo(0, 0);
        return;
      }
      grade(value(), false);
    });
    hintBtn.addEventListener("click", () => {
      if (hintsShown < hints.length) {
        hintsShown++;
        hintsUsed++;
        hintBox.innerHTML = hints
          .slice(0, hintsShown)
          .map((h, k) => `<p class="hint-note"><strong>Hint ${k + 1}.</strong> ${esc(h)}</p>`)
          .join("");
      }
      if (hintsShown >= hints.length) {
        hintBtn.disabled = true;
        hintBtn.textContent = "No more hints";
      } else hintBtn.textContent = "Another hint";
    });
    revealBtn.addEventListener("click", () => grade("", true));
    $<HTMLInputElement>(root, "#ans")?.focus();
  };

  const finish = () => {
    const r: QuizResult = { correct, total: o.questions.length, hintsUsed, missed };
    const p = pct(correct, r.total);
    const msg = p >= 80 ? "Great work! You are ready for something a little harder." : p >= 50 ? "Good effort. A bit more practice will make this strong." : "Keep going. Read the worked solutions, then try again.";
    root.innerHTML = html`<section class="quiz card" aria-label="${o.heading}">
      <h2 id="quiz-h" tabindex="-1">Your score</h2>
      <p class="score" role="status">${correct} out of ${r.total} <span class="muted">(${p}%)</span></p>
      <p>${msg}</p>
      ${hintsUsed ? html`<p class="muted small">You used ${hintsUsed} hint${hintsUsed === 1 ? "" : "s"}. That is what hints are for.</p>` : ""}
      ${o.doneNote ? html`<p class="muted">${o.doneNote}</p>` : ""}
      <div class="actions done-actions"></div>
    </section>`.v;
    const actions = $(root, ".done-actions");
    if (actions && o.doneActions) actions.innerHTML = o.doneActions(r);
    $(root, "#quiz-h")?.setAttribute("tabindex", "-1");
    ($(root, "#quiz-h") as HTMLElement | null)?.focus();
    o.onDone(r);
  };

  showQuestion();
}
