/**
 * Local-only progress storage. Everything lives in this device's localStorage under one key.
 * No accounts, no names, no network. clearAll() removes every key the app (and its widgets) writes.
 */
import type { AssessmentResult } from "@taleemsquare/assessment";
import type { Country } from "./routing";

export const STORE_KEY = "tsq.learning.v1";
/** Written by the times-tables widget from @taleemsquare/widgets. */
export const WIDGET_KEYS = ["ts-multiplication-progress-v1"] as const;

export type Theme = "auto" | "light" | "dark";
export type ActivityKind = "math" | "english" | "reading" | "times" | "daily";

export interface Settings {
  country: Country;
  /** US grade number, K = 0. Labels for other countries are derived from it. */
  grade: number;
  theme: Theme;
  setupDone: boolean;
}
export interface PracticeStat { sessions: number; correct: number; asked: number; best: number; last: string }
export interface RecentItem { at: string; kind: ActivityKind; id: string; label: string; correct: number; total: number }
export interface DailyState { last: string | null; streak: number; best: number; results: Record<string, { correct: number; total: number }> }
export interface SavedCheck { id: string; at: string; subject: "math" | "english"; grade: number; result: AssessmentResult }
export interface Data {
  v: 1;
  settings: Settings;
  practice: Record<string, PracticeStat>;
  recent: RecentItem[];
  daily: DailyState;
  checks: SavedCheck[];
  pendingCheck: unknown | null;
}

export const defaults = (): Data => ({
  v: 1,
  settings: { country: "US", grade: 4, theme: "auto", setupDone: false },
  practice: {},
  recent: [],
  daily: { last: null, streak: 0, best: 0, results: {} },
  checks: [],
  pendingCheck: null,
});

const MAX_RECENT = 60;
const MAX_CHECKS = 12;

/** Falls back to memory if storage is blocked (private mode), so the app still works for the session. */
function backend(): Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  try {
    const s = globalThis.localStorage;
    s.setItem("tsq.probe", "1");
    s.removeItem("tsq.probe");
    return s;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) };
  }
}

export const dayKey = (d = new Date()): string => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export class Store {
  private io = backend();
  private cache: Data | null = null;

  get data(): Data {
    if (this.cache) return this.cache;
    const base = defaults();
    try {
      const raw = this.io.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Data>;
        this.cache = { ...base, ...parsed, settings: { ...base.settings, ...parsed.settings }, daily: { ...base.daily, ...parsed.daily } };
        return this.cache;
      }
    } catch {
      /* corrupt data: start fresh */
    }
    this.cache = base;
    return this.cache;
  }

  save(): void {
    try {
      this.io.setItem(STORE_KEY, JSON.stringify(this.data));
    } catch {
      /* storage full or blocked: keep going in memory */
    }
  }

  get settings(): Settings { return this.data.settings; }
  updateSettings(patch: Partial<Settings>): void {
    Object.assign(this.data.settings, patch);
    this.save();
  }

  /** Records a finished practice session (counts only: no answers, no names). */
  recordSession(kind: ActivityKind, id: string, label: string, correct: number, total: number, now = new Date()): void {
    if (total <= 0) return;
    const key = `${kind}:${id}`;
    const s = this.data.practice[key] ?? { sessions: 0, correct: 0, asked: 0, best: 0, last: "" };
    s.sessions += 1;
    s.correct += correct;
    s.asked += total;
    s.best = Math.max(s.best, Math.round((correct / total) * 100));
    s.last = dayKey(now);
    this.data.practice[key] = s;
    this.data.recent.unshift({ at: now.toISOString(), kind, id, label, correct, total });
    this.data.recent.length = Math.min(this.data.recent.length, MAX_RECENT);
    this.save();
  }

  /** Marks today's daily challenge done and updates the streak. */
  recordDaily(correct: number, total: number, now = new Date()): DailyState {
    const today = dayKey(now);
    const d = this.data.daily;
    if (d.results[today]) return d;
    const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    d.streak = d.last === yesterday ? d.streak + 1 : 1;
    d.best = Math.max(d.best, d.streak);
    d.last = today;
    d.results[today] = { correct, total };
    const keys = Object.keys(d.results).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - 30))) delete d.results[k];
    this.save();
    return d;
  }

  /** The streak as it stands today (a missed day resets it to 0). */
  currentStreak(now = new Date()): number {
    const d = this.data.daily;
    if (!d.last) return 0;
    const today = dayKey(now);
    const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    return d.last === today || d.last === yesterday ? d.streak : 0;
  }

  saveCheck(subject: "math" | "english", grade: number, result: AssessmentResult, now = new Date()): SavedCheck {
    const c: SavedCheck = { id: `${now.getTime()}`, at: now.toISOString(), subject, grade, result };
    this.data.checks.unshift(c);
    this.data.checks.length = Math.min(this.data.checks.length, MAX_CHECKS);
    this.data.pendingCheck = null;
    this.save();
    return c;
  }

  latestCheck(subject: "math" | "english"): SavedCheck | undefined {
    return this.data.checks.find((c) => c.subject === subject);
  }

  setPending(p: unknown | null): void {
    this.data.pendingCheck = p;
    this.save();
  }

  /** Removes everything this app stores on the device, including the times-tables widget's progress. */
  clearAll(): void {
    try {
      this.io.removeItem(STORE_KEY);
      for (const k of WIDGET_KEYS) this.io.removeItem(k);
    } catch {
      /* nothing to remove */
    }
    this.cache = defaults();
  }

  /** What is stored, in plain words, for the "Data on this device" panel. */
  summary(): { sessions: number; checks: number; dailyDays: number } {
    const sessions = Object.values(this.data.practice).reduce((n, s) => n + s.sessions, 0);
    return { sessions, checks: this.data.checks.length, dailyDays: Object.keys(this.data.daily.results).length };
  }
}

export const store = new Store();
