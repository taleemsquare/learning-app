const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (v: unknown): string => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c] as string);

/** Tagged template: escapes every value except those wrapped with raw(). */
export class Raw { constructor(readonly v: string) {} toString() { return this.v; } }
export const raw = (v: string) => new Raw(v);
export function html(parts: TemplateStringsArray, ...vals: unknown[]): Raw {
  let out = parts[0] ?? "";
  vals.forEach((v, i) => {
    out += Array.isArray(v) ? v.map((x) => (x instanceof Raw ? x.v : esc(x))).join("") : v instanceof Raw ? v.v : esc(v);
    out += parts[i + 1] ?? "";
  });
  return new Raw(out);
}

export const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T | null => root.querySelector<T>(sel);
export const $$ = <T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string): T[] => [...root.querySelectorAll<T>(sel)];

export function download(filename: string, data: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Prints a self-contained HTML document through a hidden iframe (no pop-ups, no network). */
export function printHtml(documentHtml: string): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.title = "Print preview";
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  document.body.append(frame);
  const doc = frame.contentDocument;
  if (!doc) return;
  doc.open();
  doc.write(documentHtml);
  doc.close();
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1500);
  }, 250);
}

export const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);
export const pick = <T,>(arr: readonly T[], n: number): T => arr[Math.abs(n) % arr.length] as T;
