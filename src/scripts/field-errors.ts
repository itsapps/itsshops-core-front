/**
 * Error state of form fields, shared by every core form. The control gets `aria-invalid` (and the
 * class `.is-invalid`), its error element the text; the template links the two with
 * `aria-describedby`. Contract: `.claude/architecture/ui-contracts.md` → "Form fields".
 */
export type FieldError = { field: string; message: string }

const ERROR_ATTRIBUTES = ['data-field-error', 'data-checkout-error']

const findErrorElement = (form: HTMLElement, field: string) =>
  form.querySelector<HTMLElement>(ERROR_ATTRIBUTES.map(attr => `[${attr}="${field}"]`).join(', '))
const findControl = (form: HTMLElement, field: string) => form.querySelector<HTMLElement>(`[name="${field}"]`)

function setInvalid(control: HTMLElement, invalid: boolean): void {
  control.classList.toggle('is-invalid', invalid)
  if (invalid) control.setAttribute('aria-invalid', 'true')
  else control.removeAttribute('aria-invalid')
}

/**
 * Set or clear (`null`) the error of one field, without moving focus. `announce` makes the text a
 * live region: only for a control that focus doesn't move to, since focus already reads the linked text.
 */
export function setFieldError(form: HTMLElement, field: string, message: string | null, announce = false): void {
  const errorEl = findErrorElement(form, field)
  if (errorEl) {
    if (message && announce) errorEl.setAttribute('aria-live', 'polite')
    else errorEl.removeAttribute('aria-live')
    // Checkout keeps its empty error elements in the layout.
    if (errorEl.hasAttribute('data-field-error')) errorEl.hidden = !message
    errorEl.textContent = message ?? ''
  }

  const control = findControl(form, field)
  if (control) setInvalid(control, Boolean(message))
}

export function clearFieldErrors(form: HTMLElement): void {
  form.querySelectorAll<HTMLElement>(ERROR_ATTRIBUTES.map(attr => `[${attr}]`).join(', ')).forEach((el) => {
    setFieldError(form, el.dataset.fieldError ?? el.dataset.checkoutError ?? '', null)
  })
  // Controls without an error element of their own (template overrides).
  form.querySelectorAll<HTMLElement>('.is-invalid').forEach(el => setInvalid(el, false))
}

/**
 * Replace all field errors and focus the first field that has one. Returns that control, or `null`
 * when no error belongs to a field of this form.
 */
export function showFieldErrors(form: HTMLElement, errors: FieldError[]): HTMLElement | null {
  clearFieldErrors(form)
  const first = errors.find(({ field }) => findControl(form, field))
  const control = first ? findControl(form, first.field) : null
  // Submitted with Enter from that very field: focus doesn't move, so nothing would be read.
  const alreadyFocused = control !== null && control === document.activeElement

  for (const error of errors) {
    setFieldError(form, error.field, error.message, alreadyFocused && error === first)
  }
  control?.focus()
  return control
}

/** Field errors of an API response (`error.details`: field → message). */
export function toFieldErrors(details: Record<string, string>): FieldError[] {
  return Object.entries(details).map(([field, message]) => ({ field, message }))
}
