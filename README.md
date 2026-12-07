# London Underground Status

**Live demo:** https://london-tube-status-six.vercel.app
[![CI](https://github.com/ottonielmorais2008-rgb/london-tube-status/actions/workflows/ci.yml/badge.svg)](https://github.com/ottonielmorais2008-rgb/london-tube-status/actions/workflows/ci.yml)

![The London Underground Status board listing all 11 tube lines: Central shows Severe Delays and Jubilee shows Minor Delays, each with the TfL reason, and the other lines show Good Service](docs/screenshot.png)

A live status board for the 11 London Underground lines. It reads the public TfL Unified API (`GET https://api.tfl.gov.uk/Line/Mode/tube/Status`, no key) in the browser and shows each line's current status, plus the TfL reason when a line is disrupted. Accessibility (WCAG 2.1 level AA) was a goal from the start, not an afterthought: the board is fully usable with a keyboard only, announces updates to screen readers, never relies on colour alone, and has automated accessibility tests.

There is no API key, no backend and no tracking.

## Features

- **Live status for every tube line.** Status text from TfL (Good Service, Minor Delays, Severe Delays, Part Suspended, Planned Closure, and so on), with an icon and a coloured badge as extra cues.
- **Reasons for disruption.** When TfL gives a reason, it is shown under the line, with the repeated "Central Line:" prefix removed.
- **Refresh now** button, and **auto-refresh every 60 seconds** that can be switched off. Auto-refresh pauses while the tab is hidden, to stay well under TfL's request limit.
- **Last updated** time, shown in London time and marked up with `<time>`.
- **Search** by line name, status or reason, and an **Only disrupted lines** filter.
- **Clear states.**
  - Loading: a visible "Loading the live tube status…" message.
  - Network error: "Could not reach the TfL API…".
  - HTTP error: "The TfL API answered with HTTP 503…", with the status code.
  - Unexpected data: a format error.
  - Empty data: "TfL returned no tube lines."
  - No matches for the filters: a message with a "Clear filters" button.
  - If a refresh fails after data has loaded, the last good data stays on screen with a note saying when it was updated.

## Accessibility (WCAG 2.1 AA)

| WCAG criterion | What the app does |
| --- | --- |
| 1.3.1 Info and Relationships | Semantic landmarks (`header`, `main`, `footer`), one `h1`, `h2` section headings, `h3` per line, a real `<ul>`/`<li>` list, `<label>` for every input, `<time datetime>` for the update time. |
| 1.4.1 Use of Colour | Line colour is only a decorative stripe (`aria-hidden`). The line name and the status text are always written out, and each status has an icon shape (✓, !, ▲, ✕, i). |
| 1.4.3 Contrast (Minimum) | All text and badge colours are at least 4.5:1 against their background. |
| 1.4.11 Non-text Contrast | Input borders, badge borders and the focus ring are at least 3:1 against adjacent colours. |
| 1.4.10 Reflow | Single-column layout below 760 px. No horizontal scrolling at 375 px wide. |
| 2.1.1 Keyboard | Every control is a native input, checkbox or button, so Tab, Enter and Space work. |
| 2.4.1 Bypass Blocks | A "Skip to main content" link is the first focusable element and moves focus to `<main>`. |
| 2.4.3 Focus Order | DOM order follows the visual order: skip link, search, filters, refresh, list, footer. |
| 2.4.7 Focus Visible | A 3 px blue `:focus-visible` outline with an offset on every interactive element. |
| 2.5.8 Target Size | Buttons and inputs are at least 44 px tall; checkboxes are 22 px with a clickable label. |
| 3.1.1 Language of Page | `<html lang="en">`. |
| 4.1.2 Name, Role, Value | Native elements with visible labels; decorative icons are hidden from assistive technology. |
| 4.1.3 Status Messages | A polite `aria-live` region announces the summary after each successful load ("2 of 11 lines are disrupted. Updated at 20:00:00 GMT."). Errors are shown in a `role="alert"` notice. |
| 2.3.3 Animation from Interactions | The stylesheet honours `prefers-reduced-motion: reduce` and removes transitions and animations. |

### How accessibility is tested

- **axe-core in Vitest** (`tests/app.test.tsx`): runs axe with the `wcag2a`, `wcag2aa`, `wcag21a` and `wcag21aa` tags on four states of the rendered app: live data, HTTP error, empty data and loading. Each must have zero violations.
- **Colour contrast unit tests** (`tests/contrast.test.ts`): read the colour tokens from `src/styles.css` and compute the WCAG contrast ratio for each text pair (at least 4.5:1) and UI pair (at least 3:1). jsdom cannot compute rendered colours, so this covers what axe cannot check there.
- **Keyboard-only test** (`tests/app.test.tsx`): uses Testing Library's `user-event` to Tab to the skip link, activate it with Enter, then Tab through search, both checkboxes and Refresh, typing and toggling with the keyboard only.
- **Real browser check:** axe-core was also run in headless Chrome against the live page (https://london-tube-status-six.vercel.app); it reported 0 violations across 26 passed rules.

Automated tools catch only part of WCAG, so these checks do not prove full WCAG 2.1 AA conformance.

**Not yet tested:** manual testing with a screen reader (for example NVDA or VoiceOver) has not been done. It is planned.

## How it works

```
src/lib/tfl.ts      fetch wrapper for the TfL endpoint; turns network, HTTP and format problems into typed errors
src/lib/lines.ts    parses the TfL payload into typed lines, classifies status levels, filters, search, summary text
src/lib/types.ts    LineStatus, TubeLine and StatusFetchError types
src/LineCard.tsx    one line: name, status badges, reasons
src/App.tsx         page, controls, loading/error/empty states, refresh and auto-refresh, live region
tests/              Vitest tests, axe-core checks, contrast checks, captured TfL response in fixtures/
```

1. On load, `fetchTubeStatus` calls TfL. TfL sends `Access-Control-Allow-Origin: *`, so no proxy is needed.
2. `parseLines` keeps only tube lines, reads every `lineStatuses` entry, strips the repeated line name from reasons, and marks a line as disrupted when any of its statuses is not "Good Service" (severity 10) or "No Issues" (severity 18).
3. The UI shows loading, error and empty states, and keeps the previous data if a later refresh fails.

## Tech

- React 19, TypeScript, Vite
- Vitest, Testing Library, axe-core
- GitHub Actions: lint, typecheck, test and build on every push and pull request
- Vercel for hosting

## Running it yourself

Requires Node.js 20.9+.

```bash
npm install
npm run dev      # local dev server
npm test         # unit, component, keyboard and axe-core tests
npm run lint
npm run build
```

## Data attribution

Powered by TfL Open Data. Contains OS data © Crown copyright and database rights 2016 and Geomni UK Map data © and database rights 2019.

This project is not affiliated with or endorsed by Transport for London.

## License

The code is under the [MIT license](LICENSE).
