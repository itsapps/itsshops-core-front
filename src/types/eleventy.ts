/**
 * Eleventy's config API (the `eleventyConfig` a config function and plugins receive).
 *
 * Eleventy 3 ships no type declarations (`@11ty/eleventy/UserConfig` is JSDoc in a `.js` file, `any`
 * without `allowJs`), so core types the methods it uses itself. Filters and shortcodes may return
 * anything (Nunjucks passes the value on as is). The index signature keeps the rest of the API
 * (`addCollection`, `addAsyncFilter`, …) open for a customer's `createEleventyConfig` extra.
 * Why own types: `.claude/decisions/own-eleventy-config-type.md`.
 */
export type EleventyConfig = {
  directories: {
    input: string
    includes: string
    layouts: string
    data: string
    output: string
    getLayoutPathRelativeToInputDirectory(file: string): string
  }
  /** Ignored as templates (`Set` of globs/paths). */
  ignores: Set<string>
  /** Not watched in `--serve` / `--watch`. */
  watchIgnores: Set<string>

  addFilter(name: string, filter: (this: any, ...args: any[]) => unknown): void
  getFilter(name: string): (...args: any[]) => any
  addShortcode(name: string, shortcode: (this: any, ...args: any[]) => unknown): void
  addGlobalData(name: string, data: unknown): void
  addPassthroughCopy(path: string | Record<string, string>, options?: Record<string, unknown>): void
  addPlugin(plugin: (eleventyConfig: EleventyConfig, options?: any) => unknown, options?: unknown): unknown
  addTemplate(virtualPath: string, content: unknown, data?: Record<string, unknown>): void
  addTemplateFormats(formats: string | string[]): void
  addExtension(extension: string | string[], options: Record<string, unknown>): void
  addWatchTarget(target: string, options?: Record<string, unknown>): void
  addBundle(name: string, options?: Record<string, unknown>): void
  amendLibrary(name: string, callback: (library: any) => void): void
  on(event: string, callback: (...args: any[]) => unknown): void
  setNunjucksEnvironmentOptions(options: Record<string, unknown>): void
  setServerOptions(options: Record<string, unknown>): void
  setUseGitIgnore(enabled: boolean): void

  [api: string]: any
}
