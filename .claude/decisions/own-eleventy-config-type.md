# Own `EleventyConfig` type instead of `11ty.ts`

Status: accepted
Date: 2026-12-02

## Context

Eleventy 3 ships no type declarations: `@11ty/eleventy/UserConfig` is JSDoc in a `.js` file and is
`any` unless the consumer sets `allowJs`. Core typed `eleventyConfig` with the community package
`11ty.ts` (0.0.x, one maintainer), which got two things wrong for us:

- It types every filter as returning `string | PromiseLike<string>` and `getFilter` likewise. Nunjucks
  filters return anything (booleans, arrays, objects), so core needed ~30 `as any` on `addFilter` /
  `addShortcode`, and a customer's `createEleventyConfig` extra needed casts too.
- It was a devDependency, yet `dist/index.d.ts` imports it. With core installed from git it is
  missing, so `eleventyConfig` is silently `any`; with core `npm link`ed (or the customer installing
  `11ty.ts` itself) the strict, wrong types appear. Same code, different errors per setup.

## Decision

Core declares the part of the config API it uses in `src/types/eleventy.ts` (`EleventyConfig`,
exported from the package root): `directories`, `ignores`/`watchIgnores`, the `add…` methods, `on`,
`amendLibrary`, … with filters/shortcodes returning `unknown`. An index signature leaves the rest of
the API open (`any`) for customer extras. No dependency.

## Consequences

- No casts on filter/shortcode registrations, in core or customers.
- Customers see the same types with `npm link` and with a git install.
- A method core starts using needs a line in `EleventyConfig` (otherwise it is `any` via the index
  signature — no error, just no checking). If Eleventy ships real declarations, switch to them.
