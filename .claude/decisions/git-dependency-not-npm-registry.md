# Core is consumed from GitHub, not published to npm

Status: accepted
Date: 2026-12-27

## Context
Publishing both core packages to npmjs.com was considered: a prebuilt `dist/` would skip the
`prepare` build on install, and semver ranges, `npm outdated` and update bots would work.

Measured 2026-12-27, fresh install with an empty npm cache (npm 11):

| | with build | `--ignore-scripts` |
|---|---|---|
| core-front 7.7.0 | ~60 s | 45 s |
| core-back 8.5.0 | ~170 s | 130 s |

Most of the time is downloading and installing packages, not building core. On Netlify the build
cache makes an unchanged install take ~1 s; one that fetched packages again took 25 s (a frontend)
and 66 s (a backend). For a `github:` dependency npm asks no registry about core itself, so an
`@itsapps:registry` line in `~/.npmrc` changes nothing.

## Decision
Stay with the public GitHub git dependency (lockfile commit pin, tag for production). Not npmjs.com,
not GitHub Packages (it needs a token even to install public packages).

## Consequences
- Testing an unreleased core stays "push, change the hash"; no prerelease versions, no publish step
  or npm credentials.
- Installs that fetch core anew also build it, and semver ranges don't work (production pins exact
  tags anyway).
- Reconsider when developers outside the project consume core, core builds on Netlify get slow or
  fail, or there are enough shops to roll out updates with a bot. Then: npmjs.com, published by a
  GitHub Action on the tag, git pins only for tests.
