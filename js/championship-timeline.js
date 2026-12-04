(() => {
  'use strict'

  if (window.ChampionshipTimeline) {
    window.ChampionshipTimeline.init()
    return
  }

  const tabSelector = '[data-champion-tab]'
  const app = window.SitePageRuntime.create({ name: 'champions-navigation' })
  let page = null

  const destroy = () => {
    page?.runtime.destroy()
    page = null
  }

  const init = () => {
    const root = document.querySelector('[data-champions-archive]')
    if (page && page.root === root) {
      page.sync()
      return
    }
    destroy()
    if (!root) return

    const tablist = root.querySelector('[role="tablist"]')
    const tabs = Array.from(tablist.querySelectorAll(tabSelector))
    if (!tabs.length) return
    const entries = root.querySelector('.champions-entries')
    const panels = root.querySelectorAll('[data-champion-panel]')
    const desktop = matchMedia('(min-width: 961px)')
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    const runtime = window.SitePageRuntime.create({ name: 'champions-archive' })
    const pagePath = location.pathname + location.search
    let selected = tabs[0]
    let routerState = history.state
    let revealFrame = null

    const stopReveal = () => {
      if (revealFrame === null) return
      window.cancelAnimationFrame(revealFrame)
      runtime.removeFrame(revealFrame)
      revealFrame = null
    }

    // Move only the index, keeping the surrounding page and its heading stationary.
    const revealTab = () => {
      stopReveal()
      const rail = tablist.getBoundingClientRect()
      const tab = selected.getBoundingClientRect()
      if (desktop.matches) {
        const top = rail.top + tablist.clientTop
        const bottom = top + tablist.clientHeight
        const current = tablist.scrollTop
        let target = current
        if (tab.top < top) target += tab.top - top
        else if (tab.bottom > bottom) target += tab.bottom - bottom
        if (target === current) return
        if (reducedMotion.matches) {
          tablist.scrollTop = target
          return
        }
        // Keep one cancellable writer so a reversed keypress cannot receive a stale scroll.
        const start = performance.now()
        const step = now => {
          runtime.removeFrame(revealFrame)
          revealFrame = null
          const progress = Math.min(1, Math.max(0, (now - start) / 220))
          tablist.scrollTop = target + (current - target) * (1 - progress) ** 3
          if (progress < 1) revealFrame = runtime.addFrame(window.requestAnimationFrame(step))
        }
        revealFrame = runtime.addFrame(window.requestAnimationFrame(step))
      } else {
        if (tab.left < rail.left) tablist.scrollLeft += tab.left - rail.left
        else if (tab.right > rail.right) tablist.scrollLeft += tab.right - rail.right
      }
    }

    const select = tab => {
      const slug = tab.dataset.championTab
      const changed = selected !== tab
      const tabFocused = tablist.contains(document.activeElement)
      const focusedPanel = root.querySelector('[data-champion-panel]:focus-within')
      selected = tab
      for (const item of tabs) {
        const active = item === tab
        item.setAttribute('aria-selected', String(active))
        item.tabIndex = active ? 0 : -1
      }
      for (const panel of panels) {
        panel.hidden = panel.dataset.championPanel !== slug
        panel.tabIndex = panel.hidden ? -1 : 0
      }
      if (changed && desktop.matches) {
        entries.scrollTo({ top: 0, behavior: 'instant' })
      }
      if (tabFocused || focusedPanel?.hidden) tab.focus({ preventScroll: true })
      revealTab()
    }

    const sync = () => {
      if (location.pathname + location.search !== pagePath) return
      if (history.state) routerState = history.state
      // Typing a new fragment creates a native entry with null state. Astro otherwise
      // skips that entry when returning from another page, leaving the old DOM in place.
      else if (routerState) history.replaceState({ ...routerState, scrollX, scrollY }, '')
      const hash = location.hash.slice(1)
      const tab = tabs.find(item => {
        const slug = item.dataset.championTab
        return hash === slug || hash === 'champion-' + slug || hash === 'championship-detail-title-' + slug
      })
      select(tab || tabs[0])
    }

    const activate = tab => {
      select(tab)
      const hash = '#' + tab.dataset.championTab
      if (location.hash === hash) return
      // The site's router owns the history index used for Back/Forward across pages.
      if (window.pjax) {
        window.pjax.loadUrl(hash)
        routerState = history.state
      } else location.hash = hash
    }

    const setOrientation = () => {
      tablist.setAttribute('aria-orientation', desktop.matches ? 'vertical' : 'horizontal')
      revealTab()
    }

    runtime.addListener(tablist, 'click', event => {
      const tab = event.target.closest(tabSelector)
      if (tab) activate(tab)
    })
    runtime.addListener(tablist, 'keydown', event => {
      const tab = event.target.closest(tabSelector)
      if (!tab || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const index = tabs.indexOf(tab)
      let next
      switch (event.key) {
        case desktop.matches ? 'ArrowDown' : 'ArrowRight':
          next = (index + 1) % tabs.length
          break
        case desktop.matches ? 'ArrowUp' : 'ArrowLeft':
          next = (index + tabs.length - 1) % tabs.length
          break
        case 'Home': next = 0; break
        case 'End': next = tabs.length - 1; break
        default: return
      }
      event.preventDefault()
      activate(tabs[next])
    })
    runtime.addListener(desktop, 'change', setOrientation)
    runtime.addListener(reducedMotion, 'change', revealTab)
    runtime.addListener(tablist, 'wheel', stopReveal, { passive: true })
    runtime.addListener(tablist, 'pointerdown', stopReveal, { passive: true })
    runtime.addListener(window, 'popstate', sync)
    runtime.addListener(window, 'hashchange', sync)
    page = { root, runtime, sync }
    setOrientation()
    sync()
  }

  window.ChampionshipTimeline = { init }
  app.addListener(document, 'astro:before-swap', destroy)
  app.addListener(document, 'astro:page-load', init)
  app.addListener(window, 'pageshow', init)
  init()
})()
