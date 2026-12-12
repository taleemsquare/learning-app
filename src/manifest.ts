import iconList from "../public/icons/manifest-icons.json" with { type: "json" };

interface IconFile { name: string; w: number; h: number; maskable?: boolean }

/** Web app manifest for the PWA (Microsoft Store packaging via PWABuilder reads this). */
export function manifest(base = "/learning-app/") {
  const files = iconList as IconFile[];
  const icons = files.map((f) => ({
    src: `icons/${f.name}`,
    sizes: `${f.w}x${f.h}`,
    type: "image/png",
    purpose: f.maskable ? "maskable" : "any",
  }));
  return {
    id: base,
    name: "TaleemSquare: Math & English Practice",
    short_name: "TaleemSquare",
    description:
      "Free offline Math and English practice for kindergarten to grade 12: topic practice with hints and worked solutions, daily challenge, times tables, step-by-step calculators, reading, printable worksheets and a parent skills report. No account. Nothing leaves your device.",
    start_url: base,
    scope: base,
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#132a46",
    lang: "en",
    dir: "ltr",
    categories: ["education", "kids"],
    prefer_related_applications: false,
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
    icons,
    screenshots: [
      { src: "screenshots/wide-home.png", sizes: "1366x768", type: "image/png", form_factor: "wide", label: "Home: choose Math or English" },
      { src: "screenshots/wide-practice.png", sizes: "1366x768", type: "image/png", form_factor: "wide", label: "Practice with hints and worked solutions" },
      { src: "screenshots/wide-calculators.png", sizes: "1366x768", type: "image/png", form_factor: "wide", label: "Calculators that show every step" },
      { src: "screenshots/wide-parents.png", sizes: "1366x768", type: "image/png", form_factor: "wide", label: "Parent report on the device" },
      { src: "screenshots/narrow-home.png", sizes: "750x1334", type: "image/png", form_factor: "narrow", label: "Home" },
      { src: "screenshots/narrow-practice.png", sizes: "750x1334", type: "image/png", form_factor: "narrow", label: "Practice" },
      { src: "screenshots/narrow-times.png", sizes: "750x1334", type: "image/png", form_factor: "narrow", label: "Times tables" },
    ],
    shortcuts: [
      { name: "Math practice", short_name: "Math", description: "Practice math by topic", url: `${base}#/math`, icons: [{ src: "icons/icon-96x96.png", sizes: "96x96", type: "image/png" }] },
      { name: "English practice", short_name: "English", description: "Practice reading, grammar and spelling", url: `${base}#/english`, icons: [{ src: "icons/icon-96x96.png", sizes: "96x96", type: "image/png" }] },
      { name: "Daily challenge", short_name: "Daily", description: "Today's challenge", url: `${base}#/daily`, icons: [{ src: "icons/icon-96x96.png", sizes: "96x96", type: "image/png" }] },
      { name: "Skills check", short_name: "Skills check", description: "Short skills check and parent report", url: `${base}#/skills`, icons: [{ src: "icons/icon-96x96.png", sizes: "96x96", type: "image/png" }] },
    ],
  };
}
