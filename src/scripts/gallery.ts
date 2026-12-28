import EmblaCarousel, { type EmblaCarouselType, type EmblaOptionsType } from 'embla-carousel'

/**
 * Optional prev/next buttons, position dots and a spoken position (`overridable/gallery/controls.njk`).
 * The controls start `hidden` and are shown here, so there are no dead buttons without the script.
 */
function setupControls(scope: HTMLElement, embla: EmblaCarouselType): void {
  const controls = scope.querySelector<HTMLElement>('[data-gallery-controls]')
  const prev = controls?.querySelector<HTMLElement>('[data-gallery-prev]')
  const next = controls?.querySelector<HTMLElement>('[data-gallery-next]')
  if (!controls || !prev || !next) return

  const dots = Array.from(controls.querySelectorAll<HTMLElement>('[data-gallery-dot]'))
  const status = controls.querySelector<HTMLElement>('[data-gallery-status]')

  // Bounds: `aria-disabled`, not `disabled`, which would drop the keyboard focus (as in lightbox.ts)
  const update = (): void => {
    const curr = embla.selectedScrollSnap()
    prev.setAttribute('aria-disabled', String(!embla.canScrollPrev()))
    next.setAttribute('aria-disabled', String(!embla.canScrollNext()))
    dots.forEach((dot, i) => dot.classList.toggle('gallery-controls__dot--selected', i === curr))
  }

  const jump = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  prev.addEventListener('click', () => embla.scrollPrev(jump()))
  next.addEventListener('click', () => embla.scrollNext(jump()))

  embla.on('select', () => {
    update()
    if (status) {
      status.textContent = (status.dataset.tPosition ?? '{current}/{total}')
        .replace('{current}', String(embla.selectedScrollSnap() + 1))
        .replace('{total}', String(embla.scrollSnapList().length))
    }
  })
  // A gallery that starts in a hidden card (product filter) gets its real bounds on `reInit`
  embla.on('reInit', update)

  // Lazy images outside the viewport only load once they slide in. Fetch them on the first sign
  // of interest, so the next image is there when it is asked for.
  const preload = (): void => {
    scope.querySelectorAll<HTMLImageElement>('.embla__viewport img[loading="lazy"]').forEach(img => { img.loading = 'eager' })
  }
  for (const type of ['pointerenter', 'focusin']) scope.addEventListener(type, preload, { once: true })

  update()
  controls.hidden = false
}

function setupGallery(scope: HTMLElement): void {
  const mainViewport   = scope.querySelector<HTMLElement>('.embla__viewport')
  const thumbsViewport = scope.querySelector<HTMLElement>('.embla-thumbs__viewport')
  if (!mainViewport) return

  // `data-gallery-loop`: the first image follows the last one (swiping and buttons)
  const emblaMain = EmblaCarousel(mainViewport, { loop: scope.hasAttribute('data-gallery-loop') })
  setupControls(scope, emblaMain)
  if (!thumbsViewport) return

  const OPTIONS_THUMBS: EmblaOptionsType = { containScroll: 'keepSnaps', dragFree: true }
  const emblaThumb = EmblaCarousel(thumbsViewport, OPTIONS_THUMBS)
  const thumbSlides = emblaThumb.slideNodes()

  const scrollHandlers = thumbSlides.map((_, i) => () => emblaMain.scrollTo(i))
  thumbSlides.forEach((slide, i) => slide.addEventListener('click', scrollHandlers[i]))

  const syncSelected = (): void => {
    const prev = emblaMain.previousScrollSnap()
    const curr = emblaMain.selectedScrollSnap()
    thumbSlides[prev]?.classList.remove('embla-thumbs__slide--selected')
    thumbSlides[curr]?.classList.add('embla-thumbs__slide--selected')
    // Expose the selection to assistive tech too, not only by the class (WCAG 4.1.2)
    thumbSlides[prev]?.querySelector('button')?.removeAttribute('aria-current')
    thumbSlides[curr]?.querySelector('button')?.setAttribute('aria-current', 'true')
    emblaThumb.scrollTo(curr)
  }

  emblaMain.on('select', syncSelected)
  emblaThumb.on('init', syncSelected)

  const cleanup = (): void => {
    thumbSlides.forEach((slide, i) => slide.removeEventListener('click', scrollHandlers[i]))
  }
  emblaMain.on('destroy', cleanup)
  emblaThumb.on('destroy', cleanup)
}

export function initGallery(): void {
  document.querySelectorAll<HTMLElement>('[data-gallery]').forEach(setupGallery)
}
