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
    const { tabs, panels, tabFromHash, showTab } = root.championSelection
    if (!tabs.length) return
    const entries = root.querySelector('.champions-entries')
    const desktop = matchMedia('(min-width: 961px)')
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    const runtime = window.SitePageRuntime.create({ name: 'champions-archive' })
    const pagePath = location.pathname + location.search
    let selected = null
    let routerState = history.state
    let revealFrame = null
    let finishTurn = null
    let pendingSelection = null
    const panelPhotos = panels.map(panel => Array.from(panel.querySelectorAll('.champions-cover img, .champions-mvp__photo img')))

    const stopReveal = () => {
      if (revealFrame === null) return
      window.cancelAnimationFrame(revealFrame)
      runtime.removeFrame(revealFrame)
      revealFrame = null
    }

    // Move only the index, keeping the surrounding page and its heading stationary.
    const revealTab = (instant = false) => {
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
        if (instant || reducedMotion.matches) {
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

    const unfurl = (previous, next, direction, scrollTop) => {
      // Only the incoming sheet sizes the scrollport. The outgoing viewport clips
      // its original sheet at exactly the scroll offset visible before the switch.
      const layer = document.createElement('div')
      layer.className = 'champions-outgoing'
      layer.inert = true
      layer.setAttribute('aria-hidden', 'true')
      layer.style.setProperty('--champ-old-top', `${-scrollTop}px`)
      previous.before(layer)
      layer.append(previous)
      previous.hidden = false
      entries.dataset.champTurn = direction

      const animations = [...previous.getAnimations(), ...next.getAnimations()].map(runtime.addAnimation)
      const finish = () => {
        // A cancelled animation's finished promise settles after a later keypress.
        if (finishTurn !== finish) return
        finishTurn = null
        previous.hidden = true
        delete entries.dataset.champTurn
        layer.replaceWith(previous)
        for (const animation of animations) {
          animation.cancel()
          runtime.removeAnimation(animation)
        }
      }
      finishTurn = finish
      Promise.allSettled(animations.map(animation => animation.finished)).then(finish)
    }

    const revealPanel = tab => {
      finishTurn?.()
      const previousIndex = tabs.indexOf(selected)
      const nextIndex = tabs.indexOf(tab)
      const previous = panels[previousIndex]
      const next = panels[nextIndex]
      const scrollTop = entries.scrollTop
      const moveFocus = tablist.contains(document.activeElement) || previous?.contains(document.activeElement)
      selected = tab
      showTab(tab)
      next.dispatchEvent(new Event('paper:images-visible', { bubbles: true }))
      if (moveFocus) tab.focus({ preventScroll: true })
      if (previous && previous !== next) {
        if (desktop.matches) entries.scrollTo({ top: 0, behavior: 'instant' })
        if (!reducedMotion.matches && next.getAnimations) {
          unfurl(previous, next, nextIndex > previousIndex ? 'forward' : 'back', scrollTop)
        }
      }
      revealTab(!previous)
    }

    const select = async tab => {
      if (pendingSelection?.tab === tab) return
      pendingSelection?.controller.abort()
      pendingSelection = null
      if (selected === tab) return

      const photos = panelPhotos[tabs.indexOf(tab)]
      for (const photo of photos) photo.loading = 'eager'
      const prefetch = window.SitePrefetch
      if (selected && prefetch && photos.some(photo => !photo.complete || !photo.naturalWidth)) {
        const controller = new AbortController()
        pendingSelection = { tab, controller }
        // Decode the actual elements as well as reusing the browser cache from hover.
        const ready = Promise.all(photos.map(photo => {
          const loaded = () => prefetch.preloadAsset(photo.src, { priority: 'high', decode: true })
          return photo.decode ? photo.decode().catch(loaded) : loaded()
        }))
        await prefetch.waitForImages(ready, 180, controller.signal)
        if (controller.signal.aborted) return
        pendingSelection = null
      }
      revealPanel(tab)
    }

    const sync = () => {
      if (location.pathname + location.search !== pagePath) return
      if (history.state) routerState = history.state
      // Typing a new fragment creates a native entry with null state. Astro otherwise
      // skips that entry when returning from another page, leaving the old DOM in place.
      else if (routerState) history.replaceState({ ...routerState, scrollX, scrollY }, '')
      select(tabFromHash())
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
      finishTurn?.()
      if (selected) revealTab(true)
    }

    tabs.forEach((tab, index) => {
      const warm = () => {
        for (const photo of panelPhotos[index]) {
          void window.SitePrefetch?.preloadAsset(photo.src, { priority: 'high', decode: true })
        }
      }
      runtime.addListener(tab, 'pointerenter', warm)
      runtime.addListener(tab, 'focusin', warm)
    })
    const idle = new AbortController()
    const warmArchive = () => {
      const urls = panelPhotos.flatMap((photos, index) => panels[index].hidden ? photos.map(photo => photo.src) : [])
      window.SitePrefetch?.warmWhenIdle(urls, idle.signal)
    }
    if (document.readyState === 'complete') warmArchive()
    else runtime.addListener(window, 'load', warmArchive, { once: true })
    runtime.addCleanup(() => {
      idle.abort()
      pendingSelection?.controller.abort()
    })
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
      // Keep repeated arrows relative to the latest request while its sheet decodes.
      tabs[next].focus({ preventScroll: true })
      activate(tabs[next])
    })
    runtime.addListener(desktop, 'change', setOrientation)
    runtime.addListener(reducedMotion, 'change', () => {
      if (reducedMotion.matches) finishTurn?.()
      revealTab(true)
    })
    runtime.addListener(tablist, 'wheel', stopReveal, { passive: true })
    runtime.addListener(tablist, 'pointerdown', stopReveal, { passive: true })
    runtime.addListener(window, 'popstate', sync)
    runtime.addListener(window, 'hashchange', sync)
    runtime.addCleanup(() => finishTurn?.())
    page = { root, runtime, sync }
    setOrientation()
    sync()
  }

  window.ChampionshipTimeline = { init }
  app.addListener(document, 'astro:before-swap', destroy)
  app.addListener(document, 'astro:page-load', init)
  app.addListener(window, 'pagehide', destroy)
  app.addListener(window, 'pageshow', init)
  init()
})()
