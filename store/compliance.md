# Microsoft Store requirements for PWAs: research notes (12 December 2026) and how this app complies

Sources read on 12 Dec 2026: Microsoft Store Policies (learn.microsoft.com/windows/apps/publish/store-policies, version 7.19 and later, which added child safety policy 11.15), Microsoft Edge docs "Publish a Progressive Web App to the Microsoft Store" and "Define icons and a theme color", and PWABuilder docs "Image recommendations for Windows PWA packages".

## How a PWA gets into the Store

1. Reserve the app name in Partner Center (Apps and games, New product, MSIX or PWA app) using a personal Microsoft account enrolled in the Windows Developer Program.
2. Copy Package ID, Publisher ID and Publisher display name from Product management, Product identity.
3. Run the live URL through pwabuilder.com, fix Action Items, choose Package For Stores, Windows, paste the three identity values, download the zip (a `.msixbundle` and a `.classic.appxbundle`).
4. In Partner Center start a submission: pricing, age rating, listing, packages (upload the bundle files). Review typically takes 24 to 48 hours.
5. After release, changes to HTML, CSS, JavaScript and the service worker do not need a new submission, because the package loads the live site. Changing the manifest (icon, name, file or protocol handlers, share target) needs a new package and resubmission.

## What the Store and PWABuilder check, and what we did

| Requirement | Source | How this app complies |
| --- | --- | --- |
| Web app manifest with id, name, short_name, start_url, scope, display, icons, theme and background colors | PWABuilder | `src/manifest.ts` emits all of them. `id` and `start_url` are `/learning-app/`, `scope` is `/learning-app/`, `display` is `standalone`, `categories` is education and kids, `launch_handler` is set |
| Icons: a 512x512 PNG at minimum; PWABuilder Level 4 set: tiles 44, 71, 150, 310 square, wide 310x150, large 620x300 splash, store logo 50, scales (55 to 2480) and target sizes 16 to 256, plus maskable | PWABuilder image doc | `npm run icons` generates 62 PNGs (every size above, maskable 192 and 512, Apple touch icon, favicon). A unit test checks each file exists with exactly the declared pixel size |
| Screenshots in the manifest, wide and narrow | PWABuilder report | 4 wide (1366x768) and 3 narrow (750x1334) real screenshots made by Playwright from the built app |
| Service worker with offline support | PWABuilder report card | `vite-plugin-pwa` (Workbox) precaches all 90 files, including lazy route chunks, fonts and icons. A Playwright test reloads and uses the app offline, including worksheet PDF and a cold start |
| HTTPS and a valid manifest URL | PWABuilder | GitHub Pages serves HTTPS. Chrome's installability check (CDP) reports no errors |
| 10.1.1 Accurate metadata, unique name with no marketing or descriptive text, value clear at first run, web apps published by the domain owner | Store Policies | The first-run screen explains the app. The name given in the brief includes a descriptive phrase, so a fallback name is listed. See risks below |
| 10.1.2 Product must be fully functional; 10.1.4 distinct and informative metadata, a valuable and quality user experience | Store Policies | The app is a real app: 73 math topics, English practice, daily challenge, 16 calculators, worksheet and report PDFs generated locally, skills checks that persist progress, offline use, installable with shortcuts. It is not a thin wrapper around a marketing site and it contains no tutoring promotion in the child area |
| 10.2.2 No dynamic inclusion of code that changes described functionality | Store Policies | All code ships in the bundle, the content security policy allows only own scripts (`script-src 'self'`) |
| 10.3 Product is testable | Store Policies | No login needed. Notes for certification explain the parent gate and how to produce a report |
| 10.4.2 Starts promptly and stays responsive | Store Policies | Lighthouse performance 100 on desktop, total blocking time 0 ms |
| 10.5.1 Privacy policy if personal information is accessed, collected or transmitted; policy URL entered in Partner Center | Store Policies | `privacy.html` inside the app (also served at the public URL). No personal information is collected. The URL is supplied anyway |
| 10.5.8 Follow laws on collecting personal information from children | Store Policies | No collection at all, no accounts, no analytics, no cookies |
| 10.10.6 Declare if directed at children under 13; ad content must suit them | Store Policies | Declare it in Partner Center. The app has no ads |
| 11.1 Metadata must merit PEGI 12 or lower | Store Policies | Screenshots and text are child-safe |
| 11.11.1 Age rating through IARC | Store Policies | See `age-rating.md` |
| 11.15 Child safety: no exploitation, bullying or inappropriate content, no adult themes targeting children | Store Policies | No user-generated content, no chat, no outside links in the child area |
| 10.2.7 User can uninstall cleanly | Store Policies | Standard Windows uninstall. Settings also has Clear all my data |
| Search terms: at most 7 and no pricing terms (10.1.3) | Store Policies | 7 terms, no pricing words, checked by `scripts/gen-listing.mjs` |

## What gets PWAs rejected, and the guard for each

- "The app is just a website" or a thin shortcut: avoided by real offline functionality, local storage, PDF generation on device, install shortcuts and no marketing pages. The offline Playwright tests and the feature list in the listing show the app does real work.
- Misleading or unverifiable claims in the listing (10.1.1): the listing states only verified facts and no ratings, review counts, results or prices.
- Missing or broken privacy policy URL: the policy page is part of the app, is precached and is covered by tests.
- Broken first run, crashes, blank screen offline: covered by end to end tests, including offline cold start.
- Icons missing or blurry: all sizes generated. The logo source is 256 px, so large tiles are upscaled. Replace `assets/logo-256.png` with a 1024 px or vector logo and run `npm run icons` for crisper tiles.
- Age rating that does not match content: see `age-rating.md`.
- Apps for children without child protections: no data collection, no ads, adult gate for the only outward link.

## Risks to check before submitting

1. Name (policy 10.1.1): "TaleemSquare: Math & English Practice" contains descriptive text. If certification objects, reserve "TaleemSquare Practice" instead and keep the in-app name as is. The manifest `name` does not need to match the Store name for PWABuilder to work.
2. Hosting and publisher (policy 10.1.1 says web apps must be published by the domain or website owner): the app is on `taleemsquare.github.io`, owned through the `taleemsquare` GitHub organization, not on `taleemsquare.com`. This normally passes, but a sub-domain on the company domain removes any doubt: add a CNAME such as `apps.taleemsquare.com` for the Pages site, set the repository variable or build with `PAGES_BASE=/` and rerun PWABuilder with the new URL. That is a DNS change on the owner's domain, so it was not made here.
3. Store listing images must match the live app (policy 10.1 intro) and be PEGI 12 or lower (11.1). The images here are real screenshots.
