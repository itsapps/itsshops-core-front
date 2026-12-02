import { allowedOrigins } from './server-auth'

/**
 * Sanity's Dashboard embeds a registered Studio in an iframe, so the preview's ancestors are
 * Dashboard → Studio → preview; `frame-ancestors` checks every ancestor, not only the parent.
 */
export const SANITY_DASHBOARD_ORIGIN = 'https://www.sanity.io'

/**
 * Headers for every `preview` / `preview-enable` response. Function responses don't get the site's
 * `_headers`, so these are set here. Only the Studio origins (plus Sanity's Dashboard, which hosts
 * them) may frame the preview; an empty allowlist fails closed. CORS stays Studio origins only.
 */
export function previewSecurityHeaders(): Record<string, string> {
  const origins = allowedOrigins()
  return {
    'content-security-policy': `frame-ancestors ${origins.length ? [...origins, SANITY_DASHBOARD_ORIGIN].join(' ') : "'none'"}`,
    'x-robots-tag': 'noindex',
    'cache-control': 'private, no-store',
  }
}
