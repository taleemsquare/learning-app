import { type View, applyTheme, go, gradeText, head } from "../app";
import { COUNTRIES, GRADES, gradeLabel, countryInfo } from "../grades";
import type { Country } from "../routing";
import { store, dayKey } from "../store";
import { esc, html, $ } from "../util";

export const home: View = (root) => {
  const s = store.settings;
  const streak = store.currentStreak();
  const doneToday = Boolean(store.data.daily.results[dayKey()]);
  const last = store.data.recent[0];
  root.innerHTML = html`
    <section class="hero" aria-labelledby="page-h">
      <p class="eyebrow">${gradeText()} &middot; ${countryInfo(s.country).label}</p>
      <h1 id="page-h" tabindex="-1">What shall we practice today?</h1>
      <p class="lede">Pick a subject. Hints and worked solutions are always there when you need them.</p>
    </section>
    <div class="subject-grid">
      <a class="subject math" href="#/math"><span class="sym" aria-hidden="true">&#8721;</span><span class="name">Math</span><span class="desc">Topics, times tables, calculators and worksheets</span></a>
      <a class="subject english" href="#/english"><span class="sym" aria-hidden="true">Aa</span><span class="name">English</span><span class="desc">Reading, phonics, grammar, vocabulary and spelling</span></a>
    </div>
    <div class="strip-grid">
      <a class="strip" href="#/daily"><strong>Daily challenge</strong><span>${doneToday ? "Done for today. Come back tomorrow." : "Five new questions every day."}</span><span class="chip ${streak ? "on" : ""}">${streak ? `${streak} day streak` : "Start a streak"}</span></a>
      <a class="strip" href="#/skills"><strong>Skills check</strong><span>A short check that makes a report for your parent or carer.</span></a>
      ${last ? html`<a class="strip" href="#/progress"><strong>My progress</strong><span>Last time: ${last.label}, ${last.correct} of ${last.total}.</span></a>` : html`<a class="strip" href="#/progress"><strong>My progress</strong><span>Your stars and practice history live here.</span></a>`}
    </div>`.v;
};

export const setup: View = (root) => {
  const s = store.settings;
  root.innerHTML = html`
    <section class="setup card" aria-labelledby="page-h">
      <img class="logo" src="${import.meta.env.BASE_URL}brand/logo-192.png" width="96" height="96" alt="TaleemSquare">
      <h1 id="page-h" tabindex="-1">Welcome to TaleemSquare Practice</h1>
      <p class="lede">Free Math and English practice for kindergarten to grade 12. Everything works offline. There are no accounts and nothing is sent anywhere. Your progress stays on this device.</p>
      <form id="setup-form">
        <div class="field"><label for="country">School system</label>
          <select id="country">${COUNTRIES.map((c) => html`<option value="${c.id}" ${c.id === s.country ? "selected" : ""}>${c.label}</option>`)}</select></div>
        <div class="field"><label for="grade">Year or grade</label><select id="grade"></select></div>
        <p class="muted small">You can change this at any time in Settings. Parents can find the report and extra help in the For parents area.</p>
        <button class="btn primary big" type="submit">Start practicing</button>
      </form>
    </section>`.v;
  const c = $<HTMLSelectElement>(root, "#country") as HTMLSelectElement;
  const g = $<HTMLSelectElement>(root, "#grade") as HTMLSelectElement;
  const fill = () => {
    g.innerHTML = GRADES.map((n) => `<option value="${n}" ${n === s.grade ? "selected" : ""}>${esc(gradeLabel(n, c.value as Country))}</option>`).join("");
  };
  fill();
  c.addEventListener("change", fill);
  $(root, "#setup-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    store.updateSettings({ country: c.value as Country, grade: Number(g.value), setupDone: true });
    go("");
  });
};

export const settings: View = (root) => {
  const s = store.settings;
  const sum = store.summary();
  root.innerHTML = html`${head("Settings", "Choose your school year and how the app looks.")}
    <form class="card form-card" id="settings-form">
      <div class="field"><label for="country">School system</label>
        <select id="country">${COUNTRIES.map((c) => html`<option value="${c.id}" ${c.id === s.country ? "selected" : ""}>${c.label}</option>`)}</select></div>
      <div class="field"><label for="grade">Year or grade</label><select id="grade"></select></div>
      <div class="field"><label for="theme">Appearance</label>
        <select id="theme">${(["auto", "light", "dark"] as const).map((t) => html`<option value="${t}" ${t === s.theme ? "selected" : ""}>${t === "auto" ? "Match my Windows setting" : t === "light" ? "Light" : "Dark"}</option>`)}</select></div>
      <p class="muted small" id="saved" role="status"></p>
    </form>
    <section class="card danger-zone" aria-labelledby="data-h">
      <h2 id="data-h">Data on this device</h2>
      <p>This app keeps your practice history, daily streak and saved skills checks on this device only: ${sum.sessions} practice session${sum.sessions === 1 ? "" : "s"}, ${sum.checks} skills check${sum.checks === 1 ? "" : "s"}. Nothing is uploaded and there is no account.</p>
      <button class="btn danger" id="clear" type="button">Clear all my data</button>
    </section>
    <p class="muted small"><a href="privacy.html">Privacy policy</a> &middot; <a href="about.html">About this app</a></p>`.v;
  const c = $<HTMLSelectElement>(root, "#country") as HTMLSelectElement;
  const g = $<HTMLSelectElement>(root, "#grade") as HTMLSelectElement;
  const t = $<HTMLSelectElement>(root, "#theme") as HTMLSelectElement;
  const fill = (keep: number) => {
    g.innerHTML = GRADES.map((n) => `<option value="${n}" ${n === keep ? "selected" : ""}>${esc(gradeLabel(n, c.value as Country))}</option>`).join("");
  };
  fill(s.grade);
  const saved = () => {
    store.updateSettings({ country: c.value as Country, grade: Number(g.value), theme: t.value as typeof s.theme });
    applyTheme();
    const el = $(root, "#saved");
    if (el) el.textContent = "Saved on this device.";
  };
  c.addEventListener("change", () => { fill(Number(g.value)); saved(); });
  g.addEventListener("change", saved);
  t.addEventListener("change", saved);
  $(root, "#clear")?.addEventListener("click", () => clearDataFlow());
};

/** Confirm, clear everything, and go back to the welcome screen. */
export function clearDataFlow(): void {
  if (!confirm("Clear all practice history, streaks, saved skills checks and settings from this device? This cannot be undone.")) return;
  store.clearAll();
  applyTheme();
  go("setup");
}
