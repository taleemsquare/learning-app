import { store, type Theme } from "./store";
import { countryInfo, gradeLabel } from "./grades";
import { raw, type Raw } from "./util";

export type View = (root: HTMLElement, args: string[], query: URLSearchParams) => void;

export const go = (path: string): void => {
  const target = `#/${path.replace(/^#?\/?/, "")}`;
  if (location.hash === target) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else location.hash = target;
};

export const variant = () => countryInfo(store.settings.country).spelling;
export const gradeText = () => gradeLabel(store.settings.grade, store.settings.country);

export function randomSeed(): number {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return b[0] as number;
}

export function applyTheme(theme: Theme = store.settings.theme): void {
  const dark = theme === "dark" || (theme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1626" : "#132a46");
}

export function announce(msg: string): void {
  const el = document.getElementById("live");
  if (el) {
    el.textContent = "";
    setTimeout(() => (el.textContent = msg), 30);
  }
}

/** Page heading used by every view: a single h1 that receives focus on navigation. */
export function head(title: string, sub = "", back?: { href: string; label: string }): Raw {
  return raw(`${back ? `<a class="back" href="#/${back.href}">&larr; ${back.label}</a>` : ""}<header class="page-head"><h1 id="page-h" tabindex="-1">${title}</h1>${sub ? `<p class="lede">${sub}</p>` : ""}</header>`);
}
