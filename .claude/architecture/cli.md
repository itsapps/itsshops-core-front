# The `itsshops` CLI

Source: `src/bin/itsshops.ts` (commander) → built to `dist/itsshops.js`, exposed via
`"bin": { "itsshops": … }` in `package.json`.

## Which binary runs

- **In a customer frontend:** npm scripts call it (`dev` = `itsshops eleventy --env=.env --serve --dev`,
  `build` = `itsshops eleventy`, `clean`, `netlify`, `preview`/`maintenance` = `--mode=…`).
- **Anywhere else (e.g. a customer backend):** `npm link` in core-front also installs a global
  symlink (`~/.nvm/versions/node/<v>/bin/itsshops` → core-front `dist/itsshops.js`), so `itsshops` is
  on the PATH in every folder.
- **Never run Eleventy directly** (`npx @11ty/eleventy`) in a customer frontend: `itsshops eleventy`
  passes `--config=eleventy.config.mts` (Eleventy's default lookup doesn't load it) and
  `--env-file`. Without them Eleventy runs without the plugin, renders `src/_includes/` as plain
  pages and fails with `template not found: core/…` — the project is fine, the call is wrong.
- Either way it runs core-front's **built** `dist/` — after changing `src/bin/itsshops.ts`, run
  `npm run build` (or keep `npm run dev` watching).

## Commands

| Command | What it does |
|---|---|
| `eleventy [-e <path>] [--serve] [--watch] [--mode normal\|preview\|maintenance] [--dev] [--debug [ns]]` | Runs Eleventy with `--env-file`. A one-off build (no `--serve`/`--watch`) deletes `dist/` first (Netlify's build cache would otherwise redeploy stale pages). `--mode` sets `IS_PREVIEW`/`MAINTENANCE`, `--dev` sets `ITSSHOPS_DEBUG`, `--debug` sets `DEBUG=Eleventy…` namespaces. |
| `netlify` | `netlify dev` (needs the global netlify CLI); `URL` defaults to `http://localhost:8888`. Env files come from `netlify.toml` (`[dev] envFiles`), not from a CLI flag. |
| `init [--force]` | Writes a default `netlify.toml` (skips existing unless `--force`). |
| `clean` | Removes `dist`, `src/_includes/css`, `src/_includes/scripts`. |
| `sanity [-e <path>] query <groq>` | Runs a GROQ query, prints JSON to stdout. |
| `sanity [-e <path>] count <type1,type2>` | Document count per type. |
| `sanity [-e <path>] migrate-pricing [--dry-run] [-y\|--yes]` | One-off data migration for core-front 7 / core-back 8: discount `validFrom`/`validTo` datetime → date (the shop day in `SHOP_TIMEZONE` from the `-e` env), compare-at price removed (`compareAtPrice` on product/variant, `hasCompareAtPrice` in discount selectors and `shopSettings.discountExclusions`). Idempotent. See below. |
| `sanity [-e <path>] vinofact-vintages [--dry-run] [-y\|--yes]` | Refreshes `wine.vintage` of every VinoFact wine variant (published, drafts, release versions) from VinoFact's `year` / `nonVintage` and the published `shopSettings.showNonVintage`. Needs `VINOFACT_API_TOKEN` + `VINOFACT_PROFILE_SLUG` (optional `VINOFACT_API_URL`). Changes variant URLs. Idempotent. See below. |
| `sanity [-e <path>] migrate-discounts [--dry-run] [-y\|--yes] [--locales de,en]` | One-off data migration to the discounts model (core-back 7 / core-front 6): coupons → `discount-<id>`, `grantsFreeShipping` → one automatic shipping discount, orders get line discounts + `appliedDiscounts`. Plans and checks everything first; writes nothing on a problem. Idempotent. See below. |
| `sanity [-e <path>] delete <type1,type2> [--dry-run] [-y\|--yes]` | Deletes **all** documents of those types — drafts and release versions too (raw perspective) — in **one transaction**, after a typed confirmation. |

## Examples

```bash
# frontend (customer npm scripts call these)
itsshops eleventy --env=.env --serve --dev          # local dev server with debug features
itsshops eleventy --env=.env --serve --mode=preview # preview build locally
itsshops eleventy --debug Benchmark                 # one-off build with Eleventy benchmark output
itsshops eleventy                                   # production build (cleans dist/ first)
itsshops netlify                                    # netlify dev (functions on :8888)
itsshops init                                       # scaffold netlify.toml in a new project
itsshops clean

# sanity data ops (from a customer frontend folder, default .env)
itsshops sanity count order,orderMeta
itsshops sanity query '*[_type == "order"][0...5]{_id, orderNumber, _createdAt}'
itsshops sanity query 'count(*[_type == "product"])'
itsshops sanity query '*[_type == "order"]' 2>/dev/null > orders.json   # JSON only, no status lines

# another env file (e.g. production vars, or from a backend folder)
itsshops sanity -e .env.production count order
itsshops sanity count order -e ../webshop-frontend/.env                 # option after the subcommand works too

# delete: dry-run first, check the printed "Sanity: <project> / <dataset>" line
itsshops sanity -e .env.production delete orderWithdrawal,orderMeta,order --dry-run
itsshops sanity -e .env.production delete orderWithdrawal,orderMeta,order   # prompts: type "production" to confirm
itsshops sanity delete orderWithdrawal,orderMeta,order --yes               # scripts: no prompt (no TTY → required)

# one-off override without editing a file (shell vars win over the env file)
SANITY_DATASET=development itsshops sanity count order
```

## `sanity` commands — env & safety

- **GROQ gotcha:** `count()` of a missing array is `null`, and `null == 0` / `!(null > 0)` are not
  `true` — a filter like `count(appliedDiscounts) == 0` silently matches nothing on documents
  without the field. Use `coalesce(count(x), 0) == 0`.

- Need `SANITY_PROJECT_ID`, `SANITY_DATASET`, `SANITY_TOKEN`. A customer **frontend** `.env` has
  them (core-front reads them for content). A customer **backend** `.env` does not — it uses
  `SANITY_STUDIO_*` names — so from a backend folder add the three vars or point `-e` at a file
  that has them.
- `-e, --env <path>` (default `.env`, resolved against the cwd) selects the env file, e.g.
  `itsshops sanity -e .env.production count order`. Accepted before or after the subcommand. A
  missing default `.env` is skipped; a missing custom file exits 1.
- Variables **already set in the shell win** over the file (same as Node `--env-file`).
- Status lines (`✅ Env loaded`, `Sanity: <projectId> / <dataset>`) go to **stderr**, so
  `sanity query … > out.json` stays clean JSON. A `SANITY_*` shell var that differs from the file
  prints `⚠️  SANITY_DATASET from the shell overrides <file>`. Check the dataset before deleting —
  a customer's plain `.env` may point at `production`.
- `delete` guards (`src/bin/itsshops.ts`):
  - prints per-type counts, then asks to **type the dataset name**; anything else (or Ctrl+C/D)
    aborts with nothing deleted. `--yes` skips the prompt; without a TTY (piped/CI) it refuses
    unless `--yes`. `--dry-run` stops after the counts.
  - all deletes go in **one transaction** — all or nothing. A failure (e.g. a remaining reference
    from a type you didn't list: deleting `order` alone while an `orderWithdrawal` points to it)
    deletes nothing. Referrer and referenced doc in the same run are fine in any order.
  - needs a token with write access (a read-only token makes `query`/`count` work, `delete` fail).
  - one transaction holds all IDs; for very large deletes (thousands of docs) it may hit Sanity's
    request-size limit — split by type then.
- `migrate-discounts` (`src/netlify/lib/discount-migration-run.ts`, pure conversions in
  `discount-migration.ts`): reads `raw` (the preflight must
  see drafts) and first **plans** every step — 0. refuse while a `drafts.*`/`versions.*` coupon or
  flagged variant exists; 1. each coupon → `discount-<old _id>` (create-if-missing + delete the
  coupon, one transaction each); 2. flagged variants → `discount-product-free-shipping` (kind
  bundle when every active bundle and only bundles are flagged, else the variants), then unset
  `grantsFreeShipping` on every variant; 3. each old-shape order → line discounts by the **old**
  wc-api algorithm (so wineNET's numbers stay), `appliedCoupons` → `appliedDiscounts`, reason
  `product`/`coupon` → `discount`, a `system` history entry; one transaction per order with
  `ifRevisionId`. Every order is checked (amounts unchanged, line discounts = `totals.discount`,
  bundle items sum to their line); any problem → exit 1, **nothing written**. `--dry-run` prints
  the plan and the checks. Same typed-dataset confirmation / TTY / `--yes` rules as `delete`. A
  write error stops the run — what ran is done; run it again (idempotent). Backup first
  (`sanity-dataset-backups.md`); production runs go to the user as a `!` command (below).
  `orderMeta` docs are not migrated (the webhook converts unpaid ones).
- `migrate-pricing` (`src/netlify/lib/pricing-migration-run.ts`: `planPricingMigration` /
  `applyPricingMigration` / `describePricingMigration`, same `MigrationClient` as
  `migrate-discounts`): reads `raw` and patches published, `drafts.*` **and** `versions.*` (only
  fields are rewritten/unset, so drafts aren't refused). 1. every `discount` with a
  `validFrom`/`validTo` containing `T` → `toShopDay(value, SHOP_TIMEZONE)` (e.g.
  `2026-10-21T22:00Z` → `2026-10-22`, `2026-11-30T22:59Z` → `2026-11-30` in Vienna); 2. unset
  `compareAtPrice` on `product` / `productVariant`, `appliesTo.include|exclude.hasCompareAtPrice`
  on `discount`, `discountExclusions.include|exclude.hasCompareAtPrice` on `shopSettings`. Prints
  each change; transactions of ≤ 100 patches, each `ifRevisionId(_rev)`; a failure stops with
  "run it again (idempotent)"; second run: "Nothing to do". Same confirmation / TTY / `--yes`
  rules. **Rollout order:** (1) frontend on core-front 7 deployed (reads both date forms) → (2)
  `migrate-pricing` → (3) backend on core-back 8 deployed. A dataset that still needs
  `migrate-discounts` runs that **first** (it copies coupon datetimes into `validFrom`/`validTo`,
  which `migrate-pricing` then converts).
- `vinofact-vintages` (`src/netlify/lib/vinofact-vintages-run.ts`: `planVinofactVintages` /
  `applyVinofactVintages` / `describeVinofactVintages`): reads `raw` — the published
  `shopSettings.showNonVintage` and every `productVariant` with a `wine.vinofactWineId` — asks
  VinoFact for `id year nonVintage` (`data/vinofact.ts` `fetchVinofactVintages`, integration built
  from env, one retry on a transient failure) and patches `wine.vintage` (set or unset) where it
  differs from `shared/vintage.ts` `vintageFromVinofact` (the rule core-back's Studio writes with:
  N.V. → `"N.V."` with the switch on, unset with it off; else the year). Prints
  `variant id — product: old → new` and a note that each change gives the variant a **new URL**
  (the slug carries the vintage; no redirects are added). Wines VinoFact doesn't return are listed
  as skipped, not touched. Missing VinoFact env → exit 1. Same confirmation / TTY / `--yes` /
  chunk + `ifRevisionId` rules as `migrate-pricing`. Run it after turning the switch on or off,
  or when a vintage was corrected in VinoFact (the Studio field is read-only for VinoFact wines);
  dry run first on a live shop, then rebuild.
- Apart from `migrate-discounts` / `migrate-pricing` / `vinofact-vintages` there is **no write/patch command.** For bulk content edits use a one-off Node script with
  `@sanity/client` (a dependency of core-front, not of the customer frontend — resolve it with
  `createRequire(path.join(process.cwd(), 'node_modules/@itsapps/itsshops-core-front/package.json'))`,
  which works linked and installed; run from the customer frontend with `node --env-file=.env`): fetch each doc, edit `internationalizedArray*` entries by
  `language` (append new ones with a fresh `_key`), `set` the whole field in one transaction, and
  dry-run + guard the dataset name first.
  **Claude Code auto mode** may block running such a script ("Modify Shared Resources") — often
  when it *can* write `production`, even if the run targets `development` (not always: a single
  dev write and a single user-requested production write ran on 2026-11-04); production
  **reads** too (blocked as "Production Reads" when looping a dry run over several customers'
  `.env.production`). Keep each run a single
  write (no bundled reads/builds), guard dev scripts to `development` only, and hand production
  runs to the user as a one-line `! cd <frontend> && SANITY_DATASET=production node <script> --production`
  (short path — a long scratchpad path tends to get cut off when pasted).
- The CLI **bypasses studio guards.** E.g. the studio only lets editors delete *unmatched*
  withdrawals (matched ones are the legal proof a declaration was received —
  core-back `src/schemas/documents/orders/orderWithdrawal.ts`); `delete orderWithdrawal` removes all
  of them. Use it for test data; on a live shop's production data only deliberately.
- **`query` and `count` see published documents only.** Their client sets no `perspective`, and
  with `apiVersion: 'v2025-05-25'` the default is `published` — no `drafts.…` (checked 2026-11-09:
  a production dataset had 2 drafts, the CLI counted 0). To find drafts, query the HTTP API with
  `perspective=raw` (e.g. `curl` with the `.env` token; don't print it). **`delete`** reads with
  `perspective: 'raw'`, so it lists and removes the types' drafts and release versions too (the
  per-type line says how many). Up to core-front 3.10.0 it read `published` and left them
  behind — a customer pinned to 3.10.0 or older still does.
