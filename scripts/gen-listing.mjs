// Validates the Store listing limits and writes store/listing.md from store/listing.json.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const L = JSON.parse(readFileSync(join(root, "store", "listing.json"), "utf8"));
const LIMITS = { name: 256, shortDescription: 270, description: 10000, features: 20, feature: 200, searchTerms: 7, searchTerm: 30, releaseNotes: 1500, notes: 2000 };
const errors = [];
const chk = (ok, msg) => { if (!ok) errors.push(msg); };
chk(L.name.length <= LIMITS.name, "name too long");
chk(L.shortDescription.length <= LIMITS.shortDescription, `short description ${L.shortDescription.length} > ${LIMITS.shortDescription}`);
chk(L.description.length <= LIMITS.description, "description too long");
chk(L.features.length <= LIMITS.features && L.features.every((f) => f.length <= LIMITS.feature), "feature limits");
chk(L.searchTerms.length <= LIMITS.searchTerms && L.searchTerms.every((t) => t.length <= LIMITS.searchTerm && !/\$|free|price|cheap/i.test(t)), "search terms limits (max 7, no pricing terms)");
chk(L.releaseNotes.length <= LIMITS.releaseNotes, "release notes too long");
chk(L.notesForCertification.length <= LIMITS.notes, "certification notes too long");
chk(!/—|–/.test(JSON.stringify(L)), "no em or en dashes in user-facing text");
chk(!/\b(best|#1|number one|guarantee|certified|rated|reviews?)\b/i.test(L.description + L.shortDescription), "no unverifiable claims");
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const md = `# Microsoft Store listing: ${L.name}

Generated from \`listing.json\` by \`node scripts/gen-listing.mjs\`. Character counts are checked against the Partner Center limits.

| Field | Value |
| --- | --- |
| Product name to reserve | ${L.name} (${L.name.length} chars). Fallback if rejected under policy 10.1.1: ${L.nameFallback} |
| Category | ${L.category} (choose the closest available subcategory) |
| Privacy policy URL | ${L.privacyUrl} |
| Support URL | ${L.supportUrl} |
| Website | leave empty (or ${L.privacyUrl.replace("privacy.html", "")}) |
| Copyright | ${L.copyright} |
| Pricing | Free. No in-app purchases. No ads |
| Search terms (${L.searchTerms.length} of 7) | ${L.searchTerms.join("; ")} |

## Short description (${L.shortDescription.length} of ${LIMITS.shortDescription})

${L.shortDescription}

## Description (${L.description.length} of ${LIMITS.description})

${L.description}

## Features (${L.features.length} of ${LIMITS.features})

${L.features.map((f) => `- ${f}`).join("\n")}

## Release notes (${L.releaseNotes.length} of ${LIMITS.releaseNotes})

${L.releaseNotes}

## Notes for certification (${L.notesForCertification.length} of ${LIMITS.notes})

${L.notesForCertification}

## Images

| Partner Center slot | File |
| --- | --- |
| Screenshots (desktop, 1366x768 or larger, upload 5 to 8) | \`screenshots/1920x1080-home.png\`, \`1920x1080-practice.png\`, \`1920x1080-calculators.png\`, \`1920x1080-parents.png\`, \`1920x1080-parents-help.png\`, \`1920x1080-times.png\`, \`1920x1080-english.png\`, \`1920x1080-skills.png\` (the \`wide-*.png\` set is the same at 1366x768) |
| 1:1 box art / Store logo | \`art/box-art-1x1-1080x1080.png\` and \`art/store-logo-1x1-300x300.png\` |
| 2:3 poster art | \`art/poster-2x3-720x1080.png\` (and 1440x2160) |
| 16:9 hero art | \`art/hero-16x9-1920x1080.png\` |
| 2:1 hero / promotional image | \`art/hero-2x1-2400x1200.png\` |
`;
writeFileSync(join(root, "store", "listing.md"), md);
console.log("listing.md written; all limits OK");
