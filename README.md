# TaleemSquare: Math & English Practice

An offline-first installable PWA (Vite + TypeScript) for K-12 Math and English practice, packaged for the Microsoft Store with PWABuilder.
Hosted at https://taleemsquare.github.io/learning-app/ (repo `taleemsquare/learning-app`).

- Practice by topic with hints and worked solutions, daily challenge, times tables, calculators with steps, reading passages, printable worksheets (PDF), skills check.
- Parent area (behind a simple adult check): report on the device, what gaps mean, free next steps, and a clearly labelled optional link to book a free 45-minute assessment.
- No accounts, no analytics, no network calls except loading the app. Progress is stored in localStorage with a Clear all data button.
- Built from the open source `@taleemsquare/*` packages (MIT).

```
npm install
npm run dev          # local development
npm test             # unit tests (vitest)
npm run build        # type check + production build (precaches every file)
npm run test:e2e     # Playwright end to end tests (uses the installed Google Chrome)
npm run lighthouse   # Lighthouse + Chrome installability check
npm run icons        # regenerate every icon and tile from assets/logo-256.png
npm run shots        # regenerate screenshots (needs a build)
```

See `STATUS.md` for the publishing steps and `store/` for the Microsoft Store listing pack.
