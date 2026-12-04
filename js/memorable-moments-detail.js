(() => {
  'use strict'

  if (window.MemorableMomentDetail) {
    window.MemorableMomentDetail.init()
    return
  }

  const app = window.SitePageRuntime.create({ name: 'moment-detail-navigation' })
  const photoSelector = 'button[data-photo-index]'
  let page = null

  const cleanup = () => {
    page?.runtime.destroy()
    page = null
  }

  const init = () => {
    const root = document.querySelector('[data-page="memorable-moment-detail"]')
    if (page && page.root === root) return
    cleanup()
    const dialog = root?.querySelector('dialog[data-photo-dialog]')
    if (!dialog) return

    const photos = Array.from(root.querySelectorAll(photoSelector))
    if (!photos.length) return
    const runtime = window.SitePageRuntime.create({ name: 'moment-photo-dialog' })
    const image = dialog.querySelector('[data-lightbox-image]')
    const caption = dialog.querySelector('[data-lightbox-caption]')
    const counter = dialog.querySelector('[data-lightbox-counter]')
    const closeButton = dialog.querySelector('[data-lightbox-close]')
    const previous = dialog.querySelector('[data-lightbox-prev]')
    const next = dialog.querySelector('[data-lightbox-next]')
    let current = 0
    let opening = null
    let touch = null

    const preloaded = new Set()
    const preloadAt = idx => {
      if (photos.length < 2) return
      const target = photos[(idx + photos.length) % photos.length]?.querySelector('img')
      const url = target?.dataset.fullSrc || target?.src
      if (!url || preloaded.has(url)) return
      preloaded.add(url)
      const img = new Image()
      img.src = url
    }

    const render = index => {
      current = index
      const button = photos[index]
      const source = button.querySelector('img')
      const text = button.dataset.caption || ''
      counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}`
      caption.textContent = text
      caption.hidden = !text
      image.alt = source.alt
      const nextSrc = source.dataset.fullSrc || source.src
      if (image.getAttribute('src') === nextSrc && image.complete && image.naturalWidth) {
        delete image.dataset.loading
      } else {
        image.dataset.loading = 'true'
        image.src = nextSrc
        if (image.complete && image.naturalWidth) delete image.dataset.loading
      }
      preloadAt(index + 1)
      preloadAt(index - 1)
    }

    const step = direction => {
      if (photos.length > 1) render((current + direction + photos.length) % photos.length)
    }

    const restore = () => {
      if (!opening || dialog.open) return
      const { button, left, top } = opening
      opening = null
      touch = null
      button.focus({ preventScroll: true })
      if (scrollX !== left || scrollY !== top) window.scrollTo({ left, top, behavior: 'instant' })
    }

    const close = () => {
      dialog.close()
      restore()
    }

    runtime.addListener(root, 'click', event => {
      const button = event.target.closest(photoSelector)
      if (!button || dialog.open) return
      opening = { button, left: scrollX, top: scrollY }
      render(photos.indexOf(button))
      dialog.showModal()
      closeButton.focus({ preventScroll: true })
    })

    runtime.addListener(image, 'load', () => { delete image.dataset.loading })
    runtime.addListener(image, 'error', () => {
      const source = photos[current].querySelector('img')
      const preview = source.currentSrc || source.src
      if (image.src !== preview) image.src = preview
      else delete image.dataset.loading
    })
    runtime.addListener(dialog, 'close', restore)
    runtime.addListener(closeButton, 'click', close)
    runtime.addListener(dialog, 'click', event => {
      if (event.target === dialog || event.target.matches('[data-lightbox-stage]')) close()
    })
    runtime.addListener(previous, 'click', () => step(-1))
    runtime.addListener(next, 'click', () => step(1))
    runtime.addListener(dialog, 'keydown', event => {
      if (photos.length < 2 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      step(event.key === 'ArrowLeft' ? -1 : 1)
    })

    runtime.addListener(dialog, 'touchstart', event => {
      touch = event.touches.length === 1 && photos.length > 1 && !event.target.closest('button') &&
        !(window.visualViewport?.scale > 1)
        ? event.touches[0] : null
    }, { passive: true })
    runtime.addListener(dialog, 'touchend', event => {
      if (!touch) return
      const end = event.changedTouches[0]
      const dx = end.clientX - touch.clientX
      const dy = end.clientY - touch.clientY
      touch = null
      if (Math.abs(dx) < 44 || Math.abs(dx) <= Math.abs(dy) * 1.2) return
      event.preventDefault()
      step(dx < 0 ? 1 : -1)
    }, { passive: false })
    runtime.addListener(dialog, 'touchcancel', () => { touch = null }, { passive: true })

    runtime.addCleanup(() => {
      // A route swap or BFCache entry must leave no modal in the browser's top layer.
      opening = null
      if (dialog.open) dialog.close()
    })
    page = { root, runtime }
  }

  window.MemorableMomentDetail = { init, cleanup }
  app.addListener(document, 'astro:before-swap', cleanup)
  app.addListener(document, 'astro:page-load', init)
  app.addListener(window, 'pagehide', cleanup)
  app.addListener(window, 'pageshow', init)
  init()
})()
