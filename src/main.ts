import "./style.css";
import { registerSW } from "virtual:pwa-register";
import { announce, applyTheme, go } from "./app";
import { store } from "./store";
import { home, setup, settings } from "./views/home";
import { daily, englishHub, mathHub, practice, progress, reading } from "./views/practice";

const ICON = {
  home: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  math: '<path d="M18 5H7l6 7-6 7h11"/>',
  english: '<path d="M4 19V6a2 2 0 0 1 2-2h13v14H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 0 2 2h13"/>',
  daily: '<circle cx="12" cy="12" r="9"/><path d="m12 7 1.6 3.4 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z"/>',
  skills: '<path d="M9 11.5 11.5 14 16 9"/><rect x="4" y="3" width="16" height="18" rx="2"/>',
  progress: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  parents: '<path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
};
const NAV: Array<{ path: string; label: string; icon: keyof typeof ICON; match: RegExp; wide?: boolean }> = [
  { path: "", label: "Home", icon: "home", match: /^$/ },
  { path: "math", label: "Math", icon: "math", match: /^(math|times|calculators|worksheets|practice\/math)/ },
  { path: "english", label: "English", icon: "english", match: /^(english|reading|practice\/english)/ },
  { path: "daily", label: "Daily", icon: "daily", match: /^daily/ },
  { path: "skills", label: "Skills check", icon: "skills", match: /^skills/, wide: true },
  { path: "progress", label: "My progress", icon: "progress", match: /^progress/ },
  { path: "parents", label: "For parents", icon: "parents", match: /^parents/ },
];

// Heavy screens (PDF, calculators, skills check, parent area) load on demand; all are precached for offline use.
type Loader = (root: HTMLElement, args: string[], query: URLSearchParams) => void | Promise<void>;
const ROUTES: Record<string, Loader> = {
  "": home, setup, settings, math: mathHub, english: englishHub, practice, reading, daily, progress,
  times: async (r, a, q) => (await import("./views/tools")).times(r, a, q),
  calculators: async (r, a, q) => (await import("./views/tools")).calculators(r, a, q),
  worksheets: async (r, a, q) => (await import("./views/tools")).worksheets(r, a, q),
  skills: async (r, a, q) => (await import("./views/skills")).skills(r, a, q),
  "skills/run": async (r, a, q) => (await import("./views/skills")).skillsRun(r, a, q),
  parents: async (r, a, q) => (await import("./views/parents")).parents(r, a, q),
};

const svg = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

function shell(): HTMLElement {
  const app = document.getElementById("app") as HTMLElement;
  app.innerHTML = `<a class="skip" href="#main">Skip to content</a>
    <div class="app" id="frame">
      <nav class="rail" id="rail" aria-label="Main"${store.settings.setupDone ? "" : " hidden"}>
        <a class="brand" href="#/"><img src="${import.meta.env.BASE_URL}icons/icon-96x96.png" width="44" height="44" alt=""><span>TaleemSquare<br><small style="font-weight:500;opacity:.8">Math &amp; English Practice</small></span></a>
        ${NAV.map((n) => `<a class="nav${n.wide ? " wide-only" : ""}" href="#/${n.path}" data-path="${n.path}">${svg(ICON[n.icon])}<span>${n.label}</span></a>`).join("")}
        <span class="spacer"></span>
        <a class="nav wide-only" href="#/settings" data-path="settings">${svg(ICON.settings)}<span>Settings</span></a>
      </nav>
      <main id="main" tabindex="-1"><div id="view"></div>
        <footer class="foot"><a href="#/settings">Settings</a><a href="about.html">About</a><a href="privacy.html">Privacy policy</a><span>Works offline. No accounts. Nothing leaves this device.</span></footer></main>
    </div><div id="live" class="sr-only" role="status" aria-live="polite"></div>`;
  return app.querySelector("#view") as HTMLElement;
}

export function parseHash(hash = location.hash): { route: string; args: string[]; query: URLSearchParams } {
  const [path = "", qs = ""] = hash.replace(/^#\/?/, "").split("?");
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  let route = parts[0] ?? "";
  let args = parts.slice(1);
  if (route === "skills" && parts[1] === "run") { route = "skills/run"; args = parts.slice(2); }
  return { route, args, query: new URLSearchParams(qs) };
}

let token = 0;
let firstRender = true;
async function render(view: HTMLElement): Promise<void> {
  const mine = ++token;
  const { route, args, query } = parseHash();
  const rail = document.getElementById("rail") as HTMLElement;
  if (!store.settings.setupDone && route !== "setup") {
    rail.hidden = true;
    return void go("setup");
  }
  const fn = ROUTES[route] ?? home;
  rail.hidden = route === "setup";
  const full = [route, ...args].join("/");
  rail.querySelectorAll<HTMLAnchorElement>("a.nav").forEach((a) => {
    const n = NAV.find((x) => x.path === a.dataset.path);
    const on = a.dataset.path === "settings" ? route === "settings" : Boolean(n?.match.test(full));
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  view.innerHTML = "";
  await fn(view, args, query);
  if (mine !== token) return;
  document.title = `${(view.querySelector("h1")?.textContent ?? "Practice").trim()} | TaleemSquare Practice`;
  const h = view.querySelector<HTMLElement>("#page-h") ?? view.querySelector<HTMLElement>("h1");
  h?.setAttribute("tabindex", "-1");
  // Move focus to the page heading after navigating (not on first launch, so Tab reaches "Skip to content" first).
  if (!firstRender) {
    h?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    announce(document.title);
  }
  firstRender = false;
}

function start(): void {
  applyTheme();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applyTheme());
  const view = shell();
  window.addEventListener("hashchange", () => void render(view));
  // Clicking a link to the page you are already on (e.g. "Practice again") re-runs it.
  document.addEventListener("click", (e) => {
    const a = (e.target as HTMLElement).closest?.<HTMLAnchorElement>('a[href^="#/"]');
    if (a && a.getAttribute("href") === location.hash) {
      e.preventDefault();
      void render(view);
    }
  });
  void render(view);
  // Offline-first: the service worker precaches every file, so after the first visit the app needs no network.
  if ("serviceWorker" in navigator) registerSW({ immediate: true });
}

start();
