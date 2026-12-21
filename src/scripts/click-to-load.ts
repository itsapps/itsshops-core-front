/**
 * Click-to-load embeds (`macros/click-to-load.njk`): a third-party iframe (map, video, widget)
 * loads only after the visitor clicks the placeholder's button — the click is the consent, the
 * placeholder says who gets the data. Per click, nothing remembered. Contract: `ui-contracts.md`
 * → "Click-to-load".
 */
export function loadEmbed(container: HTMLElement): HTMLIFrameElement | null {
  const src = container.dataset.src
  if (!src) return null
  const iframe = document.createElement('iframe')
  iframe.src = src
  iframe.title = container.dataset.title ?? ''
  if (container.dataset.allow) iframe.setAttribute('allow', container.dataset.allow)
  if (container.hasAttribute('data-allowfullscreen')) iframe.setAttribute('allowfullscreen', '')
  iframe.referrerPolicy = 'strict-origin-when-cross-origin'
  container.querySelector('[data-click-to-load-placeholder]')?.remove()
  container.appendChild(iframe)
  container.setAttribute('data-click-to-load-state', 'loaded')
  // The button that had focus is gone: move focus into the content the visitor asked for.
  iframe.focus()
  return iframe
}

export function initClickToLoad(): void {
  document.addEventListener('click', (e) => {
    const button = (e.target as Element | null)?.closest?.('[data-click-to-load-button]')
    const container = button?.closest<HTMLElement>('[data-click-to-load]')
    if (container) loadEmbed(container)
  })
}
