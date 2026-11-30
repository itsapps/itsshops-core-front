// Keyed row updates for client-rendered cart lists (cart drawer, checkout summary): rows are
// reused across renders instead of rebuilt, so a focused −/+ button survives a quantity change
// (WCAG 2.4.3), and the qty `<output aria-live>` is updated in place (and announced).

const ROW = '[data-cart-item]'

const rowsOf = (container: HTMLElement): HTMLElement[] =>
  Array.from(container.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el.matches(ROW))

/**
 * Before removing `row`: if it holds the focus, move it to the next kept row's remove button,
 * else the previous kept row's, else `fallback` (`null` → no focus call).
 */
export function focusAfterRemoval(
  row: HTMLElement,
  fallback: HTMLElement | null,
  isKept: (row: HTMLElement) => boolean = () => true,
): void {
  if (!row.contains(document.activeElement)) return
  const target = (dir: 'nextElementSibling' | 'previousElementSibling'): HTMLElement | null => {
    for (let el = row[dir]; el; el = el[dir]) {
      if (el instanceof HTMLElement && el.matches(ROW) && isKept(el)) {
        return el.querySelector<HTMLElement>('[data-cart-remove]') ?? el
      }
    }
    return null
  }
  const next = target('nextElementSibling') ?? target('previousElementSibling') ?? fallback
  next?.focus()
}

/**
 * Bring `container`'s `[data-cart-item]` children (keyed by `data-cart-item-id`) in line with
 * `ids`: reuse a row, else `create(id)` (`null` — e.g. no template — skips the id); rows whose id
 * is gone are removed (`focusAfterRemoval` first). Rows end up in `ids` order; a row already in
 * place is never re-inserted (moving a node blurs it). Other children (e.g. `data-cart-empty`)
 * are left alone. Returns the rows by id.
 */
export function syncRows(
  container: HTMLElement,
  ids: string[],
  create: (id: string) => HTMLElement | null,
  focusFallback: HTMLElement | null,
): Map<string, HTMLElement> {
  const wanted = new Set(ids)
  const existing = new Map<string, HTMLElement>()
  const isKept = (row: HTMLElement) => !!row.dataset.cartItemId && wanted.has(row.dataset.cartItemId)

  for (const row of rowsOf(container)) {
    const id = row.dataset.cartItemId
    if (id && wanted.has(id) && !existing.has(id)) {
      existing.set(id, row)
      continue
    }
    focusAfterRemoval(row, focusFallback, r => r !== row && isKept(r))
    row.remove()
  }

  const rows = new Map<string, HTMLElement>()
  let anchor: HTMLElement | null = null
  for (const id of ids) {
    if (rows.has(id)) continue
    const row = existing.get(id) ?? create(id)
    if (!row) continue
    row.dataset.cartItemId = id
    const target: Element | null = anchor ? anchor.nextElementSibling : (rowsOf(container)[0] ?? null)
    if (row !== target) container.insertBefore(row, target)
    anchor = row
    rows.set(id, row)
  }
  return rows
}
