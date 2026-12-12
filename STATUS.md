# STATUS: TaleemSquare: Math & English Practice (Windows PWA)

Built and tested on 12 Dec 2026. Nothing has been pushed, published or submitted, and no accounts were created.

## What is ready

- Vite + TypeScript PWA, no UI framework. Reuses the published `@taleemsquare/*` 0.1.0 packages (math-engine, english-tools, assessment, curriculum, worksheet-generator, report-generator, and the times-table grid web component from widgets). The `k12-learning-tools` packages were already built (their `dist` folders exist), so nothing needed rebuilding; this repo installs the same 0.1.0 versions from npm so it stands alone and CI works.
- Child area: home (Math, English), grade picker (K-12 with US, UK England, Canada, Australia names), practice by topic with 2 progressive hints and worked solutions, daily challenge with streak, times tables, 16 calculators with steps, 12 reading passages, worksheet maker (print or PDF), skills check, My progress.
- Parent area behind an arithmetic question: report on the device (PDF or print), what the gaps mean, free next steps (plus the support checker), and the clearly labelled "Get help from a TaleemSquare teacher: book a free 45-minute assessment" using `tutoringPath()` and `bookingPath()` copied into `src/routing.ts`, with `utm_source=windows_app&utm_medium=app_referral&utm_campaign=taleemsquare_learning&utm_content=<screen>`. No tutoring links in the child area (an e2e test crawls every child route to prove it).
- `privacy.html` (also the Store privacy URL) and `about.html`.
- Local-only storage (one localStorage key) with Clear all my data in Settings and the parent area. No accounts, analytics or cookies. The content security policy only allows connections to the app's own origin, and an e2e test confirms zero external requests.
- Offline-first service worker (Workbox via vite-plugin-pwa), 90 precached files.
- 62 generated icons (every PWABuilder tile, scale and target size, wide tiles, splash, maskable 192 and 512, favicon.ico) and 7 real Playwright screenshots in the manifest.
- Store pack in `store/`: `listing.md` and `listing.json` (name, short and full description, features, 7 search terms, notes for certification, all within Partner Center limits), `age-rating.md` (IARC answers), `compliance.md` (research on current Store and PWABuilder requirements and how the app meets each), `screenshots/` (8 screens at 1920x1080 and 1366x768) and `art/` (2:1 hero 2400x1200, 16:9 hero, 1:1 box art 1080, 2:3 poster 720x1080 and 1440x2160, 300 px and 1024 px logos).
- `.github/workflows/deploy.yml`: typecheck, unit tests, build, e2e, Lighthouse, then deploy to GitHub Pages on push to `main`.

## Test results (all passing, 12 Dec 2026)

| Check | Result |
| --- | --- |
| `npm run typecheck` (tsc) | clean |
| `npm test` (vitest, 4 files) | 33 of 33 passed: routing (every concern x grade K-12 x US/UK/CA/AU/AE gives a verified path, exact UTMs, no child data in any URL, unverified path throws), store (counts only, streaks, corrupt data, clear all), hints never reveal the answer for all 73 topics and 9 English activities, parent gate arithmetic, daily challenge determinism K-12, all 16 calculators, grade labels, skills check for every grade, manifest (all sizes, every icon file has the exact declared pixel size, screenshots, shortcuts), privacy and no-tracker source scan |
| `npm run test:e2e` (Playwright on installed Google Chrome) | 36 of 36 passed: practice flow with hint and solution and progress saved, reading and daily challenge, times tables, calculators with error handling, worksheet PDF download, skills check to parent gate (wrong answer rejected) to report, PDF, gaps, next steps, help links with exact UTMs, no TaleemSquare links in the child area, zero external requests and no cookies, clear data, keyboard and skip link, axe WCAG 2.2 AA on 8 screens in light and dark with no serious or critical issues, no horizontal scroll at 5 window sizes (1366 to 375 wide), dark mode and reduced motion, manifest and all icons fetchable, **offline after first load** (reload, navigate, practice, PDF, skills check, policy pages with the network off) and offline cold start |
| `npm run lighthouse` (desktop) | performance 100, accessibility 100, best practices 100, SEO 100 on the app, privacy and about pages. LCP 0.2 s, TBT 0 ms, CLS 0. Lighthouse no longer has a PWA category, so installability was checked with Chrome DevTools (Page.getInstallabilityErrors): no errors and no manifest errors. Details in `reports/lighthouse.json` |

Not done here: running pwabuilder.com (it needs the public URL, which does not exist until the repo is pushed and Pages is on), testing on a real Windows machine or in the Store, and a real MSIX build.

## Steps for the publisher

1. **Create the repo and push.** Create an empty `taleemsquare/learning-app` repository on GitHub (public, so free Pages works). Then:
   ```
   cd /home/claude/w/windows-pwa      # or wherever the folder was copied
   git branch -M main
   git remote add origin https://github.com/taleemsquare/learning-app.git
   git commit -m "TaleemSquare: Math & English Practice, Windows PWA"
   git push -u origin main
   ```
   (Files are already staged. If you copy the folder elsewhere, delete `node_modules`, `dist` and `test-results` first.)
2. **Enable Pages.** Repository Settings, Pages, Build and deployment, Source: GitHub Actions. Re-run the workflow if the first run happened before this. When it is green the app is at https://taleemsquare.github.io/learning-app/. Check that `/learning-app/manifest.webmanifest`, `/learning-app/sw.js` and `/learning-app/privacy.html` load.
   - The workflow pins `actions/checkout@v4`, `setup-node@v4`, `upload-pages-artifact@v3`, `deploy-pages@v4`; bump them if GitHub warns about deprecation.
3. **Run PWABuilder.** Go to https://www.pwabuilder.com, enter `https://taleemsquare.github.io/learning-app/`, click Start. Expect the manifest, service worker and security sections green. Fix anything listed under Action Items (nothing is known to be missing). Optional: after the IARC rating exists you may add its id as `iarc_rating_id` in `src/manifest.ts` (needs a manifest change and a new package).
4. **Reserve the name in Partner Center.** Needs a personal Microsoft account enrolled in the Windows Developer Program. Apps and games, New product, MSIX or PWA app, reserve "TaleemSquare: Math & English Practice" (fallback "TaleemSquare Practice" if the descriptive text is a problem under policy 10.1.1). Then Product management, Product identity: copy Package ID, Publisher ID, Publisher display name.
5. **Package.** In PWABuilder choose Package For Stores, Windows. Paste the three identity values, set version 1.0.0.0, keep the generated icons from the manifest, click Download Package. You get a zip with a `.msixbundle` and a `.classic.appxbundle`.
6. **Submit.** In Partner Center start a submission: pricing Free; Properties: category Education, privacy policy URL `https://taleemsquare.github.io/learning-app/privacy.html`, support URL `https://taleemsquare.com/contact`, declare the app is directed at children under 13; Age rating: complete the IARC questionnaire with `store/age-rating.md`; Packages: upload both bundle files; Store listing: paste text from `store/listing.md`, upload `store/screenshots/*` and `store/art/*` (slot mapping is in `store/listing.md`); Notes for certification: paste from `store/listing.json`. Submit. Review usually takes 24 to 48 hours.
7. **After release.** Changes to HTML, CSS, JS and the service worker go live by pushing to `main`, no resubmission. Changing the manifest (name, icons, shortcuts) needs a new PWABuilder package and a new submission.

## Things to know and decide

- **Domain.** Policy 10.1.1 wants web apps published by the domain owner. The app lives on `taleemsquare.github.io`. If you want zero doubt, point a subdomain of taleemsquare.com at the Pages site (a DNS change on your domain, not made here), build with `PAGES_BASE=/`, and run PWABuilder on that URL instead. The code supports this: manifest `id`, `scope` and `start_url` follow the base path.
- **Name.** See step 4. The in-app name stays as written in the brief.
- **Logo quality.** The only logo available is 256 px (`assets/logo-256.png`), so the larger tiles, 512 icon and the splash are upscaled and a little soft. Drop in a 1024 px or vector logo and run `npm run icons`, then `npm run build && npm run shots && node scripts/gen-store-art.mjs` for crisper Store art.
- **Links to taleemsquare.com.** Only in the parent area, in the report PDF (one booking link tagged `report_pdf`), and on the policy and about pages (the support/contact link). Every tutoring link uses `VERIFIED_PATHS` from the shared routing module. The `/contact` support link is the verified `/contact` path.
- **Where child data could appear in a URL.** Never in the query string. The tutoring-page path can reflect the school year the parent chose in Settings (for example `/5th-grade-math-tutoring`), which is the intended behavior of `tutoringPath()`; the parent area says so next to the buttons.
- **Windows behavior.** External links open in the default browser. PDFs save to Downloads through the standard download flow. These were verified in desktop Chrome, not in a packaged Windows app.
- **Spelling.** UI copy uses US spelling ("practice"). Reading passages and English practice switch to British spelling for the UK and Australia settings.
