# Build and verification

Quirestep is a single offline HTML file. The engine, view and inline SVG/CSS are first-party and have no runtime dependencies.

| File | Responsibility |
| --- | --- |
| `src/engine.js` | Validate and convert page lists; partition chapters; format text and iCalendar. |
| `src/shell.html`, `src/style.css` | Accessible landmarks, controls, artwork, responsive reading desk, printable itinerary. |
| `src/app.js` | Live validation, assignments, drafts, file downloads and print. All user text uses text nodes. |
| `scripts/build.cjs` | Assemble source into the distributable, or reject a stale one using `--check`. |
| `test/engine.test.cjs`, `test/browser.cjs`, `test/print.cjs` | Independent engine, browser workflow, and actual PDF checks. |

## Reproduce

Use a modern Node.js (the recorded run used 24.24). The unit suite and build do not require npm dependencies:

```sh
npm run build
node scripts/build.cjs --check
npm test
```

For the optional browser tests, install the pinned **development** packages and your test browsers once:

```sh
npm ci
npx playwright install chromium firefox webkit
npm run test:browser
BROWSER=firefox npm run test:browser
BROWSER=webkit npm run test:browser
npm run test:print
```

The environment-variable syntax above is for a POSIX shell. In PowerShell, set `$env:BROWSER = "firefox"` before the test and clear it afterward. Linux may also need Playwright's OS dependencies. PDF checks additionally require the Poppler executables `pdftotext` and `pdfinfo` on PATH. Tests write evidence to ignored `test-output/`; optional overrides are `BROWSER_PATH`, `AXE_CORE`, and `OUT`. Development tool installation can use the network; the app and browser test contexts are offline.

## Recorded checks

- **11 Node groups.** An independent brute-force enumeration tried every contiguous cut for **6,015** small weighted schedules (all sequences of lengths 1–6 with weights 1–3, all meeting counts) and **900** additional seeded schedules. It checked both the optimum worst meeting and the variance tie-break. Other cases cover edition offsets, bad list lines, maximum input sizes, leap dates, clock changes, non-ASCII calendar text, 75-octet calendar folds, CRLF, text export, and reproducible HTML.
- **417 browser assertions** against the actual `file://` HTML with network access disabled. Linux Chromium 158: 141; Firefox 162: 138; WebKit 27.2: 138. Each exercised **26 viewport widths** from 280 to 1920, keyboard open/close and focus jumps, emulated touch, date and format changes, all three direct exports, portable draft restore, corrupted/oversize drafts, denied storage, new-book confirmation, reload, and 120-chapter/24-meeting limits. Zero HTTP(S) requests and zero page or console errors were observed.
- **Nine axe scans**: the normal desktop, validation-error and narrow-screen states in all three engines, checking WCAG 2/2.1 A/AA rules. No automated violations reported. This is not certification or a substitute for assistive-technology testing.
- **294 PDF assertions** against actual Chromium exports. A 12-chapter demo fit on one A4 and one US Letter page. A single meeting containing 120 chapters printed across four A4 pages, and 24 meetings for that book across five Letter pages. Text extraction found every chapter in each output and no editor or export controls. Both screenshots in this repository were taken from the running local app.

## Design details

A feasibility check plus binary search finds the smallest permissible peak. Dynamic programming fixes that cap and minimizes the sum of squared integer deviations; the final tie is resolved deterministically using earlier previous cuts. Hard input limits keep integer scores within JavaScript's exact-integer range. The engine uses UTC civil-date arithmetic (not elapsed hours in local time) and the calendar uses date-only events with an exclusive end date. Calendar text is escaped and folded by UTF-8 byte length.

**Not verified:** a physical phone or printer, screen readers, Safari on Apple devices, or importing into hosted Outlook, Google or Apple Calendar. Browser behavior when opening downloads or retaining local-file storage depends on that browser and its settings. The sample's page balance is exact; it does not imply equal reading effort for every reader.
