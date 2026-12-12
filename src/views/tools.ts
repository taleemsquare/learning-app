import {
  area, celsiusToFahrenheit, convertUnits, describeData, fahrenheitToCelsius, fractionCalculator, mixedToImproper, improperToMixed,
  fractionToDecimal, decimalToFraction, percentChange, percentOf, whatPercent, pythagorean, simplifyFraction, simplifyRatio, solveLinear, solveProportion,
  solveQuadratic, simpleProbability, UNITS, topicsForGrade, TOPICS, type CalcResult, type FractionOp, CalculatorInputError, createRandom, type Difficulty, perimeter, unitRate,
} from "@taleemsquare/math-engine";
import { createWorksheet, renderWorksheetHtml, renderWorksheetPdf } from "@taleemsquare/worksheet-generator";
import { defineMultiplication, explainFact } from "@taleemsquare/widgets/multiplication";
import { type View, gradeText, head, randomSeed } from "../app";
import { store } from "../store";
import { download, esc, html, printHtml, $, $$ } from "../util";

/* ------------------------------ Times tables ------------------------------ */

export const times: View = (root) => {
  defineMultiplication();
  root.innerHTML = html`${head("Times tables", "Explore the grid, then practice the tables you choose.", { href: "math", label: "Math" })}
    <section class="card" aria-labelledby="grid-h"><h2 id="grid-h">Times table grid</h2>
      <div class="table-scroll" tabindex="0" role="region" aria-label="Times table grid, scrollable"><ts-multiplication-table size="12" attribution="off" theme="${document.documentElement.dataset.theme === "dark" ? "dark" : "light"}"></ts-multiplication-table></div></section>
    <section class="card" aria-labelledby="tp-h"><h2 id="tp-h">Practice</h2>
      <form id="tp-form"><fieldset class="pills"><legend>Choose your tables</legend>
        ${Array.from({ length: 11 }, (_, i) => i + 2).map((t) => html`<label class="pill"><input type="checkbox" value="${t}" ${[2, 3, 4, 5].includes(t) ? "checked" : ""}><span>${t}&times;</span></label>`)}
      </fieldset><div class="actions"><button class="btn primary" type="submit">Start (20 questions)</button></div></form>
      <div id="tp-run"></div></section>`.v;
  $(root, "#tp-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const tables = $$<HTMLInputElement>(root, "#tp-form input:checked").map((i) => Number(i.value));
    runTimes(root.querySelector("#tp-run") as HTMLElement, tables.length ? tables : [2, 3, 4, 5]);
  });
};

function runTimes(box: HTMLElement, tables: number[]): void {
  const rng = createRandom(randomSeed());
  const queue = Array.from({ length: 20 }, () => [rng.pick(tables), rng.int(1, 12)] as [number, number]);
  let pos = 0;
  let score = 0;
  const ask = () => {
    const item = queue[pos];
    if (!item) {
      store.recordSession("times", tables.join("-"), `Times tables (${tables.map((t) => `${t}×`).join(", ")})`, score, queue.length);
      box.innerHTML = `<p class="score" role="status">${score} out of ${queue.length}</p><p>${score >= 16 ? "Excellent! Try adding a harder table." : "Nice work. Practice the ones you missed again tomorrow."}</p><div class="actions"><button class="btn primary" type="button" id="tp-again">Practice again</button></div>`;
      box.querySelector("#tp-again")?.addEventListener("click", () => runTimes(box, tables));
      (box.querySelector("p.score") as HTMLElement | null)?.setAttribute("tabindex", "-1");
      return;
    }
    const [a, b] = item;
    box.innerHTML = `<div class="meta"><span>Question ${pos + 1} of ${queue.length}</span><span>${score} right</span></div><form novalidate><p class="prompt"><label for="tp-a">${a} &times; ${b} =</label></p><input id="tp-a" class="text-answer" inputmode="numeric" autocomplete="off"><div class="actions"><button class="btn primary" type="submit">Check</button></div></form><div class="feedback" role="status" aria-live="polite"></div>`;
    const input = box.querySelector("#tp-a") as HTMLInputElement;
    input.focus();
    let checked = false;
    box.querySelector("form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (checked) {
        pos++;
        return ask();
      }
      if (!input.value.trim()) return;
      checked = true;
      input.disabled = true;
      const right = Number(input.value.trim()) === a * b;
      if (right) score++;
      (box.querySelector(".feedback") as HTMLElement).innerHTML = right ? `<p class="good"><strong>Correct!</strong> ${a} &times; ${b} = ${a * b}</p>` : `<p class="bad"><strong>${a} &times; ${b} = ${a * b}</strong></p><p>${esc(explainFact(a, b))}</p>`;
      const btn = box.querySelector("button[type=submit]") as HTMLButtonElement;
      btn.textContent = pos + 1 < queue.length ? "Next" : "See my score";
      btn.focus();
    });
  };
  ask();
}

/* -------------------------------- Calculators ------------------------------- */

interface Field { id: string; label: string; type?: "number" | "text" | "select"; value?: string; options?: Array<[string, string]>; hint?: string }
interface Calc { id: string; title: string; blurb: string; fields: Field[]; run(v: Record<string, string>): CalcResult<unknown> }

const num = (v: string, label: string): number => {
  const n = Number(v.trim());
  if (v.trim() === "" || !Number.isFinite(n)) throw new CalculatorInputError(`Please type a number for ${label}.`);
  return n;
};
const numOrNull = (v: string): number | null => (v.trim() === "" ? null : Number(v));
const list = (v: string): number[] => {
  const xs = v.split(/[\s,;]+/).filter(Boolean).map(Number);
  if (!xs.length || xs.some((x) => !Number.isFinite(x))) throw new CalculatorInputError("Type numbers separated by commas, like 4, 8, 15, 16.");
  return xs;
};
const unitOptions = (): Array<[string, string]> => Object.values(UNITS).flatMap((d) => Object.keys(d)).map((u) => [u, u]);

export const CALCULATORS: Calc[] = [
  { id: "fractions", title: "Fractions", blurb: "Add, subtract, multiply, divide or simplify.", fields: [
      { id: "a", label: "First number", value: "3/4", hint: "A fraction (3/4), mixed number (1 1/2) or decimal." },
      { id: "op", label: "Operation", type: "select", options: [["+", "+ add"], ["-", "- subtract"], ["×", "× multiply"], ["÷", "÷ divide"], ["simplify", "simplify first number"]] },
      { id: "b", label: "Second number", value: "1/6" }],
    run: (v) => (v.op === "simplify" ? simplifyFraction(v.a ?? "") : fractionCalculator(v.a ?? "", (v.op ?? "+") as FractionOp, v.b ?? "")) },
  { id: "mixed", title: "Mixed numbers and improper fractions", blurb: "Convert between the two forms.", fields: [
      { id: "x", label: "Number", value: "2 3/4" }, { id: "dir", label: "Convert to", type: "select", options: [["improper", "improper fraction"], ["mixed", "mixed number"]] }],
    run: (v) => (v.dir === "mixed" ? improperToMixed(v.x ?? "") : mixedToImproper(v.x ?? "")) },
  { id: "decimals", title: "Fractions and decimals", blurb: "Convert one into the other.", fields: [
      { id: "x", label: "Number", value: "3/8" }, { id: "dir", label: "Convert to", type: "select", options: [["dec", "decimal"], ["frac", "fraction"]] }],
    run: (v) => (v.dir === "frac" ? decimalToFraction(v.x ?? "") : fractionToDecimal(v.x ?? "")) },
  { id: "percent", title: "Percentages", blurb: "Percent of a number, what percent, and percent change.", fields: [
      { id: "mode", label: "I want to find", type: "select", options: [["of", "a percent of a number"], ["what", "what percent one number is of another"], ["change", "percent change"]] },
      { id: "p", label: "First number", value: "15", hint: "Percent, part, or starting value." }, { id: "q", label: "Second number", value: "80", hint: "Whole, total, or new value." }],
    run: (v) => (v.mode === "what" ? whatPercent(num(v.p ?? "", "the part"), num(v.q ?? "", "the whole")) : v.mode === "change" ? percentChange(num(v.p ?? "", "the start"), num(v.q ?? "", "the end")) : percentOf(num(v.p ?? "", "the percent"), num(v.q ?? "", "the number"))) },
  { id: "ratio", title: "Ratios", blurb: "Simplify a ratio.", fields: [{ id: "parts", label: "Ratio parts", value: "12, 18", hint: "Numbers separated by commas." }], run: (v) => simplifyRatio(...list(v.parts ?? "")) },
  { id: "proportion", title: "Proportions", blurb: "Solve a/b = c/d. Leave one box empty.", fields: [
      { id: "a", label: "a", value: "3" }, { id: "b", label: "b", value: "4" }, { id: "c", label: "c", value: "" }, { id: "d", label: "d", value: "20" }],
    run: (v) => solveProportion(numOrNull(v.a ?? ""), numOrNull(v.b ?? ""), numOrNull(v.c ?? ""), numOrNull(v.d ?? "")) },
  { id: "unit-rate", title: "Unit rate", blurb: "How much for one?", fields: [
      { id: "amount", label: "Total amount", value: "12.50" }, { id: "units", label: "Number of items", value: "5" }, { id: "label", label: "Item name", type: "text", value: "item" }],
    run: (v) => unitRate(num(v.amount ?? "", "the amount"), num(v.units ?? "", "the number of items"), v.label || "item") },
  { id: "linear", title: "Linear equations", blurb: "Solve ax + b = cx + d.", fields: [
      { id: "a", label: "a (number with x)", value: "3" }, { id: "b", label: "b", value: "5" }, { id: "c", label: "c (number with x)", value: "1" }, { id: "d", label: "d", value: "11" }],
    run: (v) => solveLinear(num(v.a ?? "", "a"), num(v.b ?? "", "b"), num(v.c ?? "", "c"), num(v.d ?? "", "d")) },
  { id: "quadratic", title: "Quadratic equations", blurb: "Solve ax² + bx + c = 0.", fields: [
      { id: "a", label: "a", value: "1" }, { id: "b", label: "b", value: "-3" }, { id: "c", label: "c", value: "-10" }],
    run: (v) => solveQuadratic(num(v.a ?? "", "a"), num(v.b ?? "", "b"), num(v.c ?? "", "c")) },
  { id: "area", title: "Area of shapes", blurb: "Rectangle, triangle, circle and more.", fields: [
      { id: "shape", label: "Shape", type: "select", options: [["rectangle", "rectangle"], ["triangle", "triangle"], ["circle", "circle"], ["parallelogram", "parallelogram"]] },
      { id: "x", label: "Length, base or radius", value: "8" }, { id: "y", label: "Width or height (not for circle)", value: "5" }],
    run: (v) => {
      const x = num(v.x ?? "", "the first measurement");
      if (v.shape === "circle") return area({ kind: "circle", radius: x });
      const y = num(v.y ?? "", "the second measurement");
      if (v.shape === "triangle") return area({ kind: "triangle", base: x, height: y });
      if (v.shape === "parallelogram") return area({ kind: "parallelogram", base: x, height: y });
      return area({ kind: "rectangle", length: x, width: y });
    } },
  { id: "perimeter", title: "Perimeter of a rectangle", blurb: "Add up the sides.", fields: [{ id: "l", label: "Length", value: "9" }, { id: "w", label: "Width", value: "4" }],
    run: (v) => perimeter({ kind: "rectangle", length: num(v.l ?? "", "the length"), width: num(v.w ?? "", "the width") }) },
  { id: "pythagoras", title: "Pythagorean theorem", blurb: "Find the missing side. Leave one box empty.", fields: [
      { id: "a", label: "Side a", value: "3" }, { id: "b", label: "Side b", value: "4" }, { id: "c", label: "Hypotenuse c", value: "" }],
    run: (v) => pythagorean(numOrNull(v.a ?? ""), numOrNull(v.b ?? ""), numOrNull(v.c ?? "")) },
  { id: "units", title: "Unit conversion", blurb: "Length, mass, volume and time.", fields: [
      { id: "v", label: "Amount", value: "2.5" }, { id: "from", label: "From", type: "select", options: unitOptions() }, { id: "to", label: "To", type: "select", options: unitOptions() }],
    run: (v) => convertUnits(num(v.v ?? "", "the amount"), v.from ?? "", v.to ?? "") },
  { id: "temperature", title: "Temperature", blurb: "Celsius and Fahrenheit.", fields: [
      { id: "t", label: "Temperature", value: "20" }, { id: "dir", label: "Convert", type: "select", options: [["cf", "Celsius to Fahrenheit"], ["fc", "Fahrenheit to Celsius"]] }],
    run: (v) => (v.dir === "fc" ? fahrenheitToCelsius(num(v.t ?? "", "the temperature")) : celsiusToFahrenheit(num(v.t ?? "", "the temperature"))) },
  { id: "average", title: "Mean, median, mode and range", blurb: "Type a list of numbers.", fields: [{ id: "data", label: "Numbers", value: "4, 8, 15, 16, 8", hint: "Separated by commas." }], run: (v) => describeData(list(v.data ?? "")) },
  { id: "probability", title: "Simple probability", blurb: "Favourable outcomes out of all outcomes.", fields: [{ id: "f", label: "Favourable outcomes", value: "3" }, { id: "t", label: "Total outcomes", value: "10" }],
    run: (v) => simpleProbability(num(v.f ?? "", "favourable outcomes"), num(v.t ?? "", "total outcomes")) },
];

export const calculators: View = (root, args) => {
  const id = args[0];
  const calc = CALCULATORS.find((c) => c.id === id);
  if (!calc) {
    root.innerHTML = html`${head("Calculators with steps", "Every answer comes with the working, so you learn how to do it yourself.", { href: "math", label: "Math" })}
      <ul class="topic-list">${CALCULATORS.map((c) => html`<li><a class="topic" href="#/calculators/${c.id}"><span class="t">${c.title}</span><span class="d">${c.blurb}</span></a></li>`)}</ul>`.v;
    return;
  }
  root.innerHTML = html`${head(calc.title, calc.blurb, { href: "calculators", label: "All calculators" })}
    <form class="card calc-form" novalidate>
      <div class="row">${calc.fields.map((f) => f.type === "select"
        ? html`<div class="field"><label for="f-${f.id}">${f.label}</label><select id="f-${f.id}" name="${f.id}">${(f.options ?? []).map(([v, l], k) => html`<option value="${v}" ${f.id === "to" && k === 1 ? "selected" : ""}>${l}</option>`)}</select></div>`
        : html`<div class="field"><label for="f-${f.id}">${f.label}</label><input id="f-${f.id}" name="${f.id}" value="${f.value ?? ""}" inputmode="${f.type === "text" ? "text" : "decimal"}" autocomplete="off">${f.hint ? html`<span class="muted small">${f.hint}</span>` : ""}</div>`)}</div>
      <div class="actions"><button class="btn primary" type="submit">Show me the answer and steps</button></div>
    </form><div class="calc-out" role="status" aria-live="polite"></div>`.v;
  const form = $<HTMLFormElement>(root, "form") as HTMLFormElement;
  const out = $(root, ".calc-out") as HTMLElement;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const vals: Record<string, string> = {};
    for (const f of calc.fields) vals[f.id] = String(fd.get(f.id) ?? "");
    try {
      const r = calc.run(vals);
      out.innerHTML = `<div class="card result"><p class="muted">Answer</p><p class="big">${esc(r.result)}</p><h2>Steps</h2><ol class="steps">${r.steps.map((s) => `<li>${esc(s.text)}${s.math ? `<br><code>${esc(s.math)}</code>` : ""}</li>`).join("")}</ol></div>`;
    } catch (err) {
      out.innerHTML = `<p class="bad" role="alert">${esc(err instanceof Error ? err.message : "Please check the numbers and try again.")}</p>`;
    }
  });
};

/* -------------------------------- Worksheets -------------------------------- */

export const worksheets: View = (root) => {
  const g = store.settings.grade;
  const own = topicsForGrade(g, { includeReview: true }).map((t) => t.id);
  const groups = new Map<number, typeof TOPICS[number][]>();
  for (const t of TOPICS) groups.set(t.grades[0], [...(groups.get(t.grades[0]) ?? []), t]);
  const first = own[0] ?? "add-unlike-fractions";
  root.innerHTML = html`${head("Worksheet maker", `Make a printable math worksheet with an answer key. Suggested for ${gradeText()}.`, { href: "math", label: "Math" })}
    <form class="card form-card" id="ws-form" novalidate>
      <div class="field"><label for="ws-topic">Topic</label><select id="ws-topic">
        ${[...groups.entries()].sort((a, b) => a[0] - b[0]).map(([gr, ts]) => html`<optgroup label="${gr === 0 ? "Kindergarten" : `From grade ${gr}`}">${ts.map((t) => html`<option value="${t.id}" ${t.id === first ? "selected" : ""}>${t.title}</option>`)}</optgroup>`)}</select></div>
      <div class="row">
        <div class="field"><label for="ws-count">Questions</label><select id="ws-count">${[10, 15, 20, 30].map((n) => html`<option ${n === 20 ? "selected" : ""}>${n}</option>`)}</select></div>
        <div class="field"><label for="ws-diff">Level</label><select id="ws-diff"><option value="1">Easy</option><option value="2" selected>Medium</option><option value="3">Hard</option><option value="mixed">Mixed</option></select></div>
        <div class="field"><label for="ws-paper">Paper</label><select id="ws-paper"><option value="letter">US Letter</option><option value="a4">A4</option></select></div>
      </div>
      <label class="check"><input type="checkbox" id="ws-sol" checked> Include answer key with worked solutions</label>
      <div class="actions"><button class="btn primary" type="submit">Preview worksheet</button></div>
    </form>
    <div id="ws-out"></div>`.v;
  const form = $<HTMLFormElement>(root, "#ws-form") as HTMLFormElement;
  const out = $(root, "#ws-out") as HTMLElement;
  const make = () => {
    const diffV = ($<HTMLSelectElement>(root, "#ws-diff") as HTMLSelectElement).value;
    const ws = createWorksheet({
      topics: [($<HTMLSelectElement>(root, "#ws-topic") as HTMLSelectElement).value],
      count: Number(($<HTMLSelectElement>(root, "#ws-count") as HTMLSelectElement).value),
      difficulty: diffV === "mixed" ? "mixed" : (Number(diffV) as Difficulty),
      seed: randomSeed(),
    });
    const sol = ($<HTMLInputElement>(root, "#ws-sol") as HTMLInputElement).checked;
    const paper = ($<HTMLSelectElement>(root, "#ws-paper") as HTMLSelectElement).value as "letter" | "a4";
    return { ws, opts: { paper, includeAnswerKey: sol, includeSolutions: sol, showNameLine: true, footerText: "TaleemSquare: Math & English Practice" } };
  };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const { ws, opts } = make();
    out.innerHTML = `<section class="card" aria-labelledby="ws-h"><h2 id="ws-h">${esc(ws.title)}</h2><p class="muted">Worksheet ID ${esc(ws.id)}. Print it or save it as a PDF.</p><div class="actions"><button class="btn primary" id="ws-pdf" type="button">Save as PDF</button><button class="btn ghost" id="ws-print" type="button">Print</button></div><p class="muted small" id="ws-msg" role="status"></p><iframe class="ws-frame" title="Worksheet preview" sandbox="" srcdoc=""></iframe></section>`;
    (out.querySelector("iframe") as HTMLIFrameElement).srcdoc = renderWorksheetHtml(ws, opts);
    out.querySelector("#ws-print")?.addEventListener("click", () => printHtml(renderWorksheetHtml(ws, opts)));
    out.querySelector("#ws-pdf")?.addEventListener("click", async () => {
      const msg = out.querySelector("#ws-msg") as HTMLElement;
      msg.textContent = "Making your PDF...";
      try {
        const bytes = await renderWorksheetPdf(ws, opts);
        download(`worksheet-${ws.id}.pdf`, bytes as BlobPart, "application/pdf");
        msg.textContent = "Done. Your PDF was saved to your Downloads folder.";
      } catch {
        msg.textContent = "Sorry, the PDF could not be made. You can still use Print.";
      }
    });
    ($(out, "#ws-h") as HTMLElement).setAttribute("tabindex", "-1");
    ($(out, "#ws-h") as HTMLElement).focus();
  });
};
