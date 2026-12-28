# Workflow: consuming core in a customer project & deploying

Canonical for **all** customer projects (frontend consumes `itsshops-core-front`, backend consumes
`itsshops-core-back`). Customer repos link here rather than repeating it.

## How a customer references core

In the customer `package.json`:

```json
"@itsapps/itsshops-core-front": "github:itsapps/itsshops-core-front"
```

No committish is given, so the **exact commit is pinned only in `package-lock.json`**:

```
"resolved": "git+ssh://git@github.com/itsapps/itsshops-core-front.git#<commit>"
```

Core builds itself on install via its `prepare` script, so the customer gets built `dist/`.
The package also ships core's docs (`CLAUDE.md`, `.claude/{architecture,decisions,workflows}`), so a
customer's `CLAUDE.md` imports them with `@node_modules/@itsapps/itsshops-core-front/CLAUDE.md`
(or `-core-back`) — that works installed and `npm link`ed, for any developer, and shows the docs of
exactly the pinned version.
The core repos are **public GitHub repos** — there is **no npm registry**
(why: `.claude/decisions/git-dependency-not-npm-registry.md`). The lockfile currently
resolves them over `git+ssh` (the dev machine's git remote), but since they're public they can
equally be fetched over HTTPS, so no registry auth or deploy key is required to install them.

## Local development

Use **`npm link`**:

```bash
# in the core repo
npm run dev     # core-front: tsup --watch + template watch
npm run watch   # core-back:  pkg-utils watch

# in the customer repo, once
npm link @itsapps/itsshops-core-front   # or -core-back in a backend
```

The link serves core's built `dist/`, so core changes show up only while that watcher runs —
otherwise run `npm run build` in the core repo, then restart the customer dev server (Eleventy /
`sanity dev`). See the core repos' own CLAUDE.md for their dev commands and the
backend's `sanity.cli.ts` dedupe gotcha.

**Every `npm install` / `npm uninstall` in the customer repo replaces the link** with the version
from the lockfile (`ls -la node_modules/@itsapps/` shows no `->` any more) — re-run
`npm link @itsapps/itsshops-core-<front|back>` afterwards.

## Updating core — two deliberate modes

Always **commit and push core to GitHub first** — the local `npm link` can hide uncommitted core, so
what you tested locally is not what deploys.

### Dev / test deploys — edit the lockfile hash (the fast path)

This is the intended workflow while developing and deploying to test — it's quicker than anything
npm offers:

1. In the customer `package-lock.json`, change the core `#<commit>` to the latest core commit.
2. **If core's `package.json` changed** (deps added/removed — **devDependencies too**: core's
   `prepare` runs `npm run build` on a git install, so its build tools are installed), reinstall so the dependency tree is
   picked up — a bare `#hash` swap only updates the pinned commit, not the rest of the lockfile
   (dependency tree + integrity), so it's sufficient only when core's deps didn't change.

That caveat in step 2 is the one thing to stay aware of; otherwise the hash edit is fine and fast.
`npm ci --dry-run` does **not** fetch git dependencies, so it passes a mistyped or unpushed hash —
check the pinned commit exists on core's GitHub branch (`git -C <core> rev-parse origin/<branch>`)
before pushing the customer.

**Pinning a commit that isn't on core's `main` yet** (a pushed feature branch):
`npm install 'github:itsapps/itsshops-core-front#<full commit>'` writes the commit into `package.json` and
the lockfile and installs it — also the way for a customer whose `package.json` pins a tag. The
`integrity` line npm may add to the core entry is harmless (npm 11 doesn't check it for git
dependencies, tested 2026-12). By hand instead, when its deps
changed: a reinstall without a committish pins `main`'s HEAD, not the branch, so edit the
hash and fix the tree by hand — e.g. a dependency core *removed*: drop it from core's entry
`dependencies` and drop its `node_modules/<dep>` package entry if nothing else depends on it — then
check with `npm ci --dry-run --ignore-scripts` (what Netlify runs). An *added* dependency needs a
real install; merge core to `main` first.

**Local `node_modules` gotcha:** after a hash-only edit, `npm install` in a clone that already has
core installed (not `npm link`ed) does **not** refetch it. It records the new commit but keeps the
old files. To actually get the new core locally: `rm -rf node_modules/@itsapps/itsshops-core-*`,
then `npm install` (the lockfile stays unchanged). The same holds for a `#<tag>` changed by hand in
`package.json`: a bare `npm install` keeps the installed core (and its lockfile entry) — pin with
`npm install 'github:itsapps/itsshops-core-<x>#<tag>'` instead, then check
`node_modules/@itsapps/itsshops-core-<x>/package.json` → `version`.

**Netlify build-cache gotcha (same trap, on Netlify):** Netlify restores the cached `node_modules`,
so after a hash-only edit the build can keep running the **previous** core commit — the customer's
own files (e.g. a new function wrapper) deploy, the core code behind them doesn't (seen on staging, frontend and Studio both). After a hash-only pin, deploy with Netlify →
Deploys → Trigger deploy → **Clear cache and deploy site** (each affected project), and check the
deploy actually serves the new core (a changed response header, a string in the Studio bundle). A
pin that came from a real `npm install` with changed deps rebuilt fine, and so did a hash pin that
also moved the entry's `version` (7.6.0 → 7.7.0 in the lockfile, frontend, 2026-12) — check what the
deploy serves before clearing the cache. A **tag** pin with a new version
(`5.0.0` replacing `4.0.0`) rebuilds fine without clearing too — verified on a production site
(core-front 5.0.0 / core-back 6.0.0, normal builds served the new core).

### Production — only tagged core

**Rule: `production` never ships an untagged core.** `main`/`staging` may float on lockfile hashes;
before a customer release to `production`, core is cut as a version and pinned by tag in
`package.json` (tags have **no `v` prefix** — `1.5.0`, not `v1.5.0`):

```json
"@itsapps/itsshops-core-front": "github:itsapps/itsshops-core-front#1.5.0"
```

Pin it with npm (rewrites `package.json` + lockfile correctly, including any dep changes):

```bash
npm install 'github:itsapps/itsshops-core-front#1.5.0'
```

Each customer opts in separately — a new core version changes nothing in a customer until it's
pinned there. Because `production` is merged from `main`, the tag pin lands on `main` first; the
next dev cycle may swap back to a hash.

**Back from a tag to floating:** a hash edit only works while `package.json` has **no** committish —
with `#<tag>` there, a hand-edited lockfile commit contradicts it. Switch once with a real install,
`npm install 'github:itsapps/itsshops-core-front'` (writes the spec without a tag and pins the
latest `main` commit), build, commit `package.json` + lockfile, then `npm link` again for dev. A
customer that isn't live yet (only `staging`) floats like this until go-live and pins a tag only
for its first production release.

## Releasing a customer to production

1. If the customer's `main` uses core past its last tag, a new core version is cut first
   (semver tags without `v`, `CHANGELOG.md` entry with "Upgrading" steps) — do those "Upgrading"
   steps for the customer, including its datasets.
2. Pin the tag(s) (`npm install 'github:itsapps/itsshops-core-<front|back>#<tag>'`); in a frontend
   also `npx update-browserslist-db@latest`; build locally; commit on `main`. Re-run `npm link`
   for dev afterwards. An interrupted install can leave the link renamed to
   `node_modules/@itsapps/.itsshops-core-<x>-<random>` next to a near-empty `itsshops-core-<x>/`
   (build fails with `Cannot find package …/itsshops-core-<x>/index.js`): delete the folder and
   rename the link back (or re-run `npm link`).
3. Bump the customer version (`npm version <minor|patch> --no-git-tag-version`), commit
   `Release <version>`, fast-forward `production` to `main`, tag that commit
   (`git tag -a <version> -m "core-front <x>, core-back <y>"`), push the tag via `origin` (a tag
   triggers no build), then push `production` with the deploy identity ("Deploy identity" below).
   Frontend and backend are tagged separately; when a release needs both, release the backend first.
4. Verify without customer impact: a string or header only the new core has (e.g. grep the
   Studio's `/static/sanity-*.js`); `POST` each Studio endpoint (`/api/payment/refund`,
   `/api/order/notify`, `/api/order/withdraw-notify`) with the `x-server-secret` and an empty JSON
   body — `400 "orderId is required"` = secret accepted, `401` = wrong.

Netlify's deploy history covers emergency rollbacks; the tags record *what* was live.

## Deploying a customer project (Netlify)

Branch-based:

1. Work on **`main`**; push it to `origin` as your **own** GitHub user (routine — `main` is not a
   Netlify deploy branch, so it triggers no build).
2. To deploy: merge `main` → the **`staging`** or **`production`** branch.
3. Push that branch to the **`user`** remote (the customer account, via its PAT). Netlify — tied to
   that same customer account — sees the matching pusher and rebuilds (`npm run build`, publish
   `dist/`). Deploy done.

After a deploy the checkout is often left on `staging` — check `git branch --show-current` before
the next commit, or it lands on the deploy branch only and is missing from `main`.

Each customer's branch names / Netlify site live in its own CLAUDE.md.

### Netlify projects per customer

Four Netlify projects, each with its **own** env vars (`.env*` files are gitignored and never reach
Netlify — local runs only):

| Project | Builds | Dataset | Holds |
|---|---|---|---|
| staging frontend | `staging` | `development` | server env (Functions scope secrets), build hook for `staging` |
| staging Studio | `staging` | `development` | public `SANITY_STUDIO_*` only; `NETLIFY_SITE_ID` = staging **frontend** |
| production frontend | `production` | `production` | its own secrets (never the staging values), build hook for `production` |
| production Studio | `production` | `production` | public `SANITY_STUDIO_*` only; `NETLIFY_SITE_ID` = production **frontend** |

**Creating the projects from the CLI** (developer logged in with `netlify login`, member of the
customer's Netlify team; seen 2026-12-18 on a new site's Pro team):
- `netlify api createSiteInTeam` with `repo: { provider: 'github', repo: '<org>/<repo>', private:
  true, branch: '<deploy branch>', installation_id }` — the id of Netlify's GitHub App on the
  repo's owner (`gh api orgs/<org>/installations`). The link equals one made in the UI; build
  command and publish dir come from `netlify.toml`. Creating it before the branch exists queues a
  harmless failed deploy ("git ref … does not exist"). New projects default to the newest Node
  major ("Node.js version" below).
- `netlify api createEnvVars` (`account_id` + `site_id`): a **secret** (`is_secret: true`) can't use
  the context `all` — give `production`, `deploy-preview`, `branch-deploy` (422 otherwise).
  Generate secrets inside the script and print keys only — a failing `netlify api` call echoes its
  whole `--data` in the error.
- Changing values later: `NETLIFY_SITE_ID=<id> netlify env:import <file>` merges a file of `KEY=value`
  lines into the project (all contexts), so no value stands on the command line. Send its
  output to `/dev/null` (it can list the values), delete the file, check with `netlify api getEnvVars`.
- Build hook: `netlify api createSiteBuildHook` (`branch`); its URL goes into the Studio's
  Integrations, never into the output.
- **Login protection:** a team may protect new projects with the Netlify login (`sso_login`, 401
  for everyone else). On the **frontend** it breaks Presentation (the login can't run in the
  Studio's iframe) — turn it off there (`updateSite` `{ sso_login: false }`); staging stays out of
  search through `DO_INDEX_PAGES=false`, drafts through the preview session. The **Studio** too,
  once it is registered with the Dashboard: the Dashboard embeds it, and the Netlify login page
  refuses to be framed ("app.netlify.com will not allow … if another site has embedded it"). The
  Studio is a public SPA anyway; content needs a Sanity login. UI: project → Project
  configuration → General → Visitor access.
- **First push:** the developer's first push into the new team was held as "Pending Review" ("deploy
  request from a Git Contributor without a Netlify team member account"); a new commit pushed
  shortly after built normally. The held request stays listed, and only a team **Owner** can reject
  it (a Developer sees only "Review changes") — harmless; don't approve it (it would publish the
  older commit).

The Studio's credentials (functions secret, build hook, Vinofact token) live **per dataset** in its
secrets document, so `development` holds the staging values and `production` the live ones. The
local Studio and frontend use `development` too: the local Studio's Deploy builds **staging**, and
local refunds/mails need the local frontend's `SERVER_FUNCTIONS_SECRET` = the staging one.

### Registering the production Studio with Sanity (Dashboard, Content Agent)

Our Studios are **self-hosted** on Netlify, so Sanity doesn't know what is deployed there. The
Sanity Dashboard (sanity.io → project → Studio) can still embed the Studio by its URL, but without
a registered **manifest** it knows neither its version nor its schema. Its **Content Agent** then
says *"Studio requires v5.1.0+ for Content Agent"*, even on Sanity 6. Media Library's "in use"
links need the manifest too. Fix (seen 2026-11-30 on a live shop):

Each registered Studio (production, optionally staging) has its own **app id**. The id is no
secret and lives in the environment, not in code: `sanity.cli.ts` →
`deployment: { appId: process.env.SANITY_STUDIO_APP_ID }`.

1. **Once per Studio — create the registration by hand**, after the Studio is reachable on
   Netlify. From the backend folder, with no app id set for that environment:
   `npx sanity deploy --external --url https://<studio-host>` (the project's own CLI — so the
   manifest matches the Studio's `sanity` version; `sanity@latest` makes npx install the newest
   release separately and can fail on its dependencies). It registers the Studio, uploads schema
   + manifest (extracted from `sanity.config.ts`, no typegen) and prints the app id. It **doesn't
   build or upload** anything to Netlify. `deploy` runs in production mode, so it loads `.env` +
   `.env.production` (dataset `production`); for the staging Studio prefix
   `SANITY_ACTIVE_ENV=staging` (loads only `.env` → the staging dataset). Source:
   `@sanity/cli` `injectEnvVariables` (`build`/`deploy` → `production`, else `development`,
   `SANITY_ACTIVE_ENV` wins).
2. **Put the id into the environment:** `SANITY_STUDIO_APP_ID=<id>` in that Studio's Netlify
   project env, and locally `.env.production` (production) / `.env` (staging). Without an id
   the next run asks which registration to update — a wrong answer overwrites the other Studio's
   registration (seen 2026-12-02: a staging run with a hard-coded production id put the staging
   manifest on the production registration).
3. **Automatic from then on:** a Sanity **deploy token** (Manage → project → API → Tokens, role
   "Deploy Studio") as `SANITY_AUTH_TOKEN` in each registered Studio's Netlify env, and the build
   command in the backend's `netlify.toml`:
   `npm run build && if [ -n "$SANITY_AUTH_TOKEN" ]; then npx sanity deploy --external; fi`.
   Every build then refreshes schema + manifest; a failing registration fails the build (Studio
   and Dashboard don't drift apart silently); without a token it only builds. The token is
   allowed there: without the `SANITY_STUDIO_` prefix it isn't bundled (core-back `CLAUDE.md` →
   credential rule); anyone with access to the customer's Netlify account can read it, and it can
   only deploy Studios/schemas, not touch content. Without the token: run step 1's command (no
   `--url`) by hand after every Studio release with a schema change or `sanity` upgrade.
4. Open the Studio once from the Dashboard with an account that may deploy Studios. Check: the
   Content Agent no longer shows the version message. `npx sanity schema list` may still say "No
   schemas found" (seen 2026-11-30 with the Content Agent working), so don't use it as the check.
   Only if the agent doesn't know the content types: `npx sanity schema deploy` with the
   production env. A registered Studio opens inside the Dashboard at
   `https://www.sanity.io/@<org>/studio/<appId>/` (on 2026-12-02 the Dashboard's studio list
   opened the bare Studio URL in a new tab instead).

### Node.js version

Not pinned in the repos (no `NODE_VERSION`, no `.nvmrc`; `engines` only says `>=22`). It is a
**Netlify project setting** (Project configuration → Dependency management → Node.js version, a
major like `22.x`); read it with `netlify api getSite` → `versions.node.active`. Builds use the
latest patch of that major (the deploy log shows `Now using node v…`) — after a Node security
release, **trigger a redeploy** of production and staging so the build picks up the patch.
Functions run on AWS Lambda's managed runtime; its patch level can't be set from here. Switching
the major is no fix for an advisory that covers every supported major. Stripe sees the functions'
Node version (the `stripe` library reports it) and emails about outdated ones (e.g. 2026-10-22).

### Deploy identity (two push identities, split by branch)

**Each customer owns its GitHub + Netlify account** (under the customer's own email, e.g.
`shop@<customer-domain>`), so the site stays the customer's when the developer changes. Netlify's
free auto-rebuild fires only when the **GitHub pusher's identity matches the Netlify account
owner**. So pushes are split by branch:

- **`main`** (and feature work) → pushed via `origin` as the **developer's own GitHub user** (the dev
  is a collaborator on the customer's repo). `main` is not a Netlify deploy branch → no build.
- **New features go on a `feature/<slug>` branch, bug fixes on `fix/<slug>`** (no other prefixes,
  no bare names) in every repo they touch — core and customer (owner's rule, 2026-11-05; `fix/`
  2026-11-27) — not straight on `main`. A customer's `staging` may be merged from
  the feature branch for testing (its lockfile may pin a core commit from core's pushed feature
  branch); merge to `main` once it's tested, then delete the branch. Docs-only fixes may go to `main`.
  Merge a core branch that customers pin by **fast-forward or merge commit, never squash/rebase**:
  the pinned commits must stay reachable from `main`, or deleting the branch orphans them and a
  customer install of that hash can fail. Check first: `git merge-base --is-ancestor <pinned sha>
  origin/main`.
- **`staging` / `production`** → pushed via the **`user`** remote, authenticated with the **customer
  account's Personal Access Token (PAT)**. The pusher then matches the Netlify account → the build
  triggers.
- **On Pro, a member of the customer's Netlify team builds too:** a push by the developer's own
  GitHub user started the `staging` build on a live shop's Pro team where the developer is a
  member (seen 2026-11-21). So a customer on Pro can invite the developer into the Netlify team
  instead of handing over a PAT; on Free/Personal only the owner's pushes build (Personal has no
  extra members).
This is about **push authentication**, *not* commit authorship — Netlify keys on the pusher, not
the author. Both remotes point at the **same** GitHub repo: `origin` (developer, `main`) and
`user` → `https://<PAT>@github.com/<customer>/…` (customer, `staging`/`production`). Remote names
can differ per customer — the customer's `CLAUDE.md` names them; check with `git remote` (names only).
**Push `staging`/`production` only via `user` — never also via `origin`.** Same repo: an `origin`
push lands first under the developer's identity, the following `user` push is a no-op
("Everything up-to-date"), and Netlify blocks the build ("unrecognized Git contributor"). The block
sticks to that commit — "Trigger deploy" in Netlify rebuilds the same commit and is blocked again.
Fix: a new commit (e.g. `git commit --allow-empty`) pushed via `user` (seen 2026-12-14).

**Secrets / gotchas:**
- The PAT lives **only** in the `user` remote URL in `.git/config` (not tracked by git). Never put it
  in a tracked file, commit it, or print it: no `cat .git/config` and no `git remote -v` (it prints
  the PAT URL). Use `git remote` / `git remote get-url origin` instead.
- `.git/config` is per-clone: a fresh clone / new machine loses the `user` remote + PAT, so it must be
  reconfigured there or `staging`/`production` pushes won't trigger a Netlify build.
