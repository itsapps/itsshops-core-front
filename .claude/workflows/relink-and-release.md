# Workflow: develop against a customer, release a version

## Local development (no dev server in this repo)

Core-front has no standalone dev server — develop against a consumer frontend.

1. In this repo: `npm run dev` (tsup watch + `watch-templates.mjs`).
2. In the customer frontend: `npm link @itsapps/itsshops-core-front` (once).
3. Run the customer's Eleventy dev server (via its `itsshops` CLI or npm script). Changes to
   `dist/` and `src/templates/` propagate without re-linking.

**Never use yalc** to push/publish this package — plain `npm link` only.

## Tests

`npm run test` (vitest). Meaningful coverage exists only in `src/netlify/__tests__/` (commerce math).
Run it after any change under `src/netlify/lib/`.

`npm run test:browser` — real Chrome via `puppeteer-core` (no browser download), for what jsdom
can't see: layout (focus not obscured, WCAG 2.2 2.4.11), real keyboard focus, network requests,
cookies, reloads. Covers the consent banner and click-to-load. Not part of `npm run test`; run it
**before a release** that touches those, or any interactive UI it covers.
- `browser-tests/` is its own package (own `package.json`, `puppeteer-core`) so core's dependencies,
  and with them the customers' lockfile pins, stay unchanged; the script installs it on first run.
  Not shipped (`files` in `package.json`).
- The fixture (`browser-tests/fixture.ts`) renders one page from core's own templates, CSS and
  client scripts (esbuild) — no customer build, no Sanity — and serves it on localhost. Every request
  to another host is answered empty and recorded: nothing reaches Google; tests assert what would
  have loaded.
- Chrome: `CHROME_PATH`, else the default install paths; none found → the tests are skipped. Reduced
  motion is emulated (reset.css scrolls smoothly), so focus scrolling needs no timing waits.
- Adding a UI: render it into the fixture page (or a second page) and add `<ui>.test.ts` there.

## Git workflow (developing core)

Develop on `main` (create feature branches for larger work), always with **your own GitHub user**.
Core is a library consumed as a git dependency and is **never deployed to Netlify**, so the
customer-identity / PAT mechanism does not apply here — that's only for customer repos'
`staging`/`production` pushes (see `consuming-core-and-deploy.md`).

## Releasing a change to customers

There is **no npm registry** — customers consume core as a public GitHub git dependency. "Releasing"
is just:
1. `npm run build` (also runs on `prepare`/`prepublishOnly`) and `npm run test`.
2. Commit + push to GitHub (`main`, your own user).
3. Customers pick it up per `consuming-core-and-deploy.md`: bump the pinned commit in their
   `package-lock.json` (dev/test), or pin a git **tag** (production — required). Cutting a version
   (`npm version <patch|minor|major>` + `git push --follow-tags`, tags without `v` prefix, a
   `CHANGELOG.md` entry with "Upgrading" steps) comes before a customer's production release
   (there: "Releasing a customer to production").

Commit/push only when the user asks.
