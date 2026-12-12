import { AssessmentSession, algebraReadiness, gradeDiagnostic, readingSkillsCheck, type Blueprint } from "@taleemsquare/assessment";
import { getPassage, passageText } from "@taleemsquare/english-tools";
import { type View, go, gradeText, head, randomSeed, variant } from "../app";
import { store } from "../store";
import { html, $ } from "../util";

export type CheckKind = "math-short" | "math-standard" | "english" | "algebra";

export function blueprintFor(kind: CheckKind, grade: number): Blueprint {
  switch (kind) {
    case "math-short": return gradeDiagnostic("math", grade, "short");
    case "math-standard": return gradeDiagnostic("math", grade, "standard");
    case "english": return readingSkillsCheck(grade);
    case "algebra": return algebraReadiness();
  }
}

export const skills: View = (root) => {
  const g = store.settings.grade;
  const pending = store.data.pendingCheck as ReturnType<AssessmentSession["toJSON"]> | null;
  root.innerHTML = html`${head("Skills check", `A short check for ${gradeText()}. It helps a parent or carer see what is going well and what needs practice.`)}
    ${pending ? html`<div class="card note"><h2>You have a check in progress</h2><p>${pending.blueprint.title}</p><div class="actions"><a class="btn primary" href="#/skills/run/resume">Continue it</a><button class="btn ghost" id="discard" type="button">Start over instead</button></div></div>` : ""}
    <ul class="tool-row">
      <li><a class="tool" href="#/skills/run/math-short"><strong>Math, short</strong><span>About 12 questions, around 10 minutes</span></a></li>
      <li><a class="tool" href="#/skills/run/math-standard"><strong>Math, full</strong><span>About 30 questions, around 25 minutes</span></a></li>
      <li><a class="tool" href="#/skills/run/english"><strong>English: reading skills</strong><span>One passage plus phonics, vocabulary and grammar</span></a></li>
      ${g >= 6 ? html`<li><a class="tool" href="#/skills/run/algebra"><strong>Algebra readiness</strong><span>Are the skills for Algebra I in place?</span></a></li>` : ""}
    </ul>
    <p class="muted">There is no pass or fail. Answer what you can, and skip anything you do not know. Your parent or carer can see the report in the <a href="#/parents">For parents</a> area.</p>
    <p class="muted small">This is a short practice check, not a standardised test, a school grade or a diagnosis of any learning difference.</p>`.v;
  $(root, "#discard")?.addEventListener("click", () => {
    store.setPending(null);
    go("skills");
  });
};

export const skillsRun: View = (root, args) => {
  const kind = (args[0] ?? "") as CheckKind | "resume";
  let session: AssessmentSession;
  let subject: "math" | "english";
  try {
    if (kind === "resume") {
      const p = store.data.pendingCheck as ReturnType<AssessmentSession["toJSON"]> | null;
      if (!p) return go("skills");
      session = AssessmentSession.fromJSON(p);
    } else {
      if (!["math-short", "math-standard", "english", "algebra"].includes(kind)) return go("skills");
      session = new AssessmentSession(blueprintFor(kind, store.settings.grade), randomSeed());
    }
  } catch {
    store.setPending(null);
    return go("skills");
  }
  subject = session.blueprint.subject;
  const grade = session.blueprint.grade;
  store.setPending(session.toJSON());

  const show = () => {
    const q = session.current();
    if (!q) return finish();
    const n = session.total;
    const pid = session.currentPassageId;
    const choice = q.kind === "choice";
    root.innerHTML = html`${head(session.blueprint.title, "", { href: "skills", label: "Leave for now (your place is saved)" })}
      <section class="quiz card" aria-labelledby="page-h">
        <div class="meta"><span>Question ${session.answered + 1} of ${n}</span></div>
        <div class="bar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${session.answered}"><span style="width:${(session.answered / n) * 100}%"></span></div>
        ${pid ? html`<div class="passage" tabindex="0" role="region" aria-label="Reading passage"><h3>${getPassage(pid).title}</h3>${passageText(getPassage(pid), variant()).split(/\n\n+/).map((p) => html`<p>${p}</p>`)}</div>` : ""}
        <form novalidate><fieldset class="qfield"><legend class="prompt">${q.prompt}</legend>
          ${choice ? html`<div class="choices">${(q.choices ?? []).map((c) => html`<label class="choice"><input type="radio" name="ans" value="${c}"><span>${c}</span></label>`)}</div>`
            : html`<label class="sr-only" for="ans">Your answer</label><input id="ans" class="text-answer" autocomplete="off" autocapitalize="off" spellcheck="false">${q.hint ? html`<p class="muted small">${q.hint}</p>` : ""}`}
        </fieldset>
        <div class="actions"><button class="btn primary" type="submit">Next</button><button class="btn ghost" type="button" id="skip">Skip this one</button></div></form>
      </section>`.v;
    const form = $<HTMLFormElement>(root, "form") as HTMLFormElement;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = choice ? ($<HTMLInputElement>(root, "input[name=ans]:checked")?.value ?? "") : ($<HTMLInputElement>(root, "#ans")?.value ?? "");
      if (!v.trim()) {
        if (!$(root, ".need")) form.insertAdjacentHTML("beforeend", `<p class="bad need" role="alert">Choose or type an answer, or press Skip.</p>`);
        return;
      }
      session.answer(v);
      store.setPending(session.toJSON());
      show();
    });
    $(root, "#skip")?.addEventListener("click", () => {
      session.skip();
      store.setPending(session.toJSON());
      show();
    });
    ($<HTMLInputElement>(root, "#ans") ?? $<HTMLInputElement>(root, "input"))?.focus();
  };

  const finish = () => {
    const result = session.result();
    store.saveCheck(subject, grade, result);
    root.innerHTML = html`<section class="card finish" aria-labelledby="page-h">
      <h1 id="page-h" tabindex="-1">All done. Great effort!</h1>
      <p class="lede">You answered ${result.totalAttempted} questions. Thank you for giving it a go.</p>
      <p>The report is ready for your parent or carer. They can open it from <strong>For parents</strong>.</p>
      <div class="actions"><a class="btn primary" href="#/">Back to home</a><a class="btn ghost" href="#/${subject}">Keep practicing</a></div></section>`.v;
    ($<HTMLElement>(root, "#page-h"))?.focus();
  };
  show();
};
