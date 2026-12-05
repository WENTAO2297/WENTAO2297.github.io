(() => {
  'use strict'

  if (window.HomeActivityPanels) {
    window.HomeActivityPanels.init()
    return
  }

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  const INERTIA_GAP_MS = 200
  const INTENT_TIMEOUT_MS = 260
  const COVER_WHEEL_PX = 24
  const COVER_TOUCH_PX = 36
  const RETURN_WHEEL_PX = 48
  const RETURN_TOUCH_PX = 52

  let instance = null

  const destroy = () => {
    instance?.runtime.destroy()
    instance = null
  }

  const init = () => {
    const dashboard = document.getElementById('home-dashboard')
    const editorial = dashboard?.querySelector('#home-editorial')
    const hero = dashboard?.querySelector('.home-hero--cinematic')
    if (!editorial || !hero) {
      destroy()
      return
    }
    if (instance?.dashboard === dashboard) return

    destroy()
    const runtime = window.SitePageRuntime?.create({ name: 'home-activity-panels' })
    if (!runtime) return
    const nav = document.getElementById('nav')
    let stage = dashboard.dataset.homeStage
    let turn = null
    let wheelTravel = 0
    let intentTimer = null
    let tail = null
    let touch = null
    let canRestoreScroll = true

    const openingActive = () => document.documentElement.hasAttribute('data-paper-opening')
    const overlayOpen = () =>
      openingActive() || document.documentElement.matches('.mobile-sidebar-open, .mobile-toc-open') ||
      nav?.matches('.capsule-search-open, .capsule-profile-open') ||
      Boolean(nav?.querySelector('.menus_item.is-open, [data-dock-music-toggle][aria-expanded="true"], [data-capsule-palette][aria-expanded="true"]'))

    const outsideReadingSurface = target =>
      overlayOpen() || (target instanceof Element && Boolean(target.closest('#nav, #sidebar, #mobile-toc-mask, #card-toc')))

    const resetIntent = () => {
      if (intentTimer !== null) {
        window.clearTimeout(intentTimer)
        runtime.removeTimer(intentTimer)
        intentTimer = null
      }
      wheelTravel = 0
    }

    const expireIntent = () => {
      window.clearTimeout(intentTimer)
      runtime.removeTimer(intentTimer)
      intentTimer = runtime.addTimer(window.setTimeout(resetIntent, INTENT_TIMEOUT_MS))
    }

    const loadEditorialImages = () => {
      for (const image of editorial.querySelectorAll('img[loading="lazy"]')) {
        image.loading = 'eager'
        image.decode?.().catch(() => {})
      }
      editorial.dispatchEvent(new Event('paper:images-visible', { bubbles: true }))
    }

    const showStage = next => {
      stage = next
      dashboard.dataset.homeStage = next
      dashboard.dataset.homeMotion = 'idle'
      delete dashboard.dataset.homeTurn
      hero.inert = next !== 'cover'
      editorial.inert = next !== 'content'
      if (next === 'content') loadEditorialImages()
    }

    const finishTurn = active => {
      if (turn !== active || runtime.isDestroyed()) return
      turn = null
      showStage(active.destination)
      active.animations.forEach(runtime.removeAnimation)
      if (stage === 'cover' && window.scrollY !== 0) {
        // The outgoing editorial kept its full height and scroll position until this paint.
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
      window.SiteNavCapsule?.refresh?.()
    }

    const turnTo = destination => {
      if (turn || stage === destination || !dashboard.isConnected || openingActive()) return
      if (destination === 'content') loadEditorialImages()
      resetIntent()
      canRestoreScroll = false
      const active = { destination, animations: [] }
      turn = active
      if (!motionPreference.matches) {
        hero.inert = editorial.inert = true
        dashboard.dataset.homeTurn = 'to-' + destination
        dashboard.dataset.homeMotion = 'animating'
        // getAnimations flushes the new styles and returns the two CSS paper animations.
        active.animations = [...hero.getAnimations(), ...editorial.getAnimations()]
          .filter(animation => ['home-paper-retreat', 'home-paper-unfurl'].includes(animation.animationName))
          .map(runtime.addAnimation)
      }
      if (!active.animations.length) {
        finishTurn(active)
        return
      }
      Promise.allSettled(active.animations.map(animation => animation.finished)).then(() => finishTurn(active))
    }

    // before-swap has already selected content for an internal return to the homepage.
    // On a document load, Astro or the browser can restore a reading position after init.
    const syncRestoredScroll = () => {
      if (canRestoreScroll && stage === 'cover' && window.scrollY > 10) showStage('content')
    }
    // Astro stores reload positions in the current history entry and may apply them
    // after deferred page scripts. Unlock the editorial before restoring that offset.
    const savedY = window.history.state?.scrollY
    if (stage === 'cover' && performance.getEntriesByType('navigation')[0]?.type === 'reload' && savedY > 10) {
      showStage('content')
      if (window.scrollY <= 10) window.scrollTo({ top: savedY, behavior: 'instant' })
    } else {
      showStage(stage)
    }
    syncRestoredScroll()

    instance = {
      dashboard, runtime, syncRestoredScroll,
      enterContent: () => turnTo('content'),
      returnToCover: () => turnTo('cover')
    }

    runtime.addListener(window, 'scroll', () => {
      syncRestoredScroll()
      if (wheelTravel && window.scrollY > 2) resetIntent()
    }, { passive: true })

    const rememberWheel = (delta, now) => { tail = { delta, at: now } }
    const isWheelTail = (delta, now) => {
      if (!tail || Math.sign(delta) !== Math.sign(tail.delta) || now - tail.at >= INERTIA_GAP_MS) return false
      // Reaching the top needs a quiet gap even when successive wheel detents are identical.
      if (delta < 0) return true
      const size = Math.abs(delta)
      const previous = Math.abs(tail.delta)
      // A new acceleration or another full mouse detent starts fresh native scrolling.
      return !(size >= Math.max(24, previous * 1.8 + 4) || (size >= 48 && size === previous))
    }

    runtime.addListener(window, 'wheel', event => {
      if (event.ctrlKey || !event.deltaY || Math.abs(event.deltaY) < Math.abs(event.deltaX) || outsideReadingSurface(event.target)) return
      let delta = event.deltaY
      if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) delta *= 16
      if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) delta *= window.innerHeight
      const now = performance.now()

      if (turn) {
        if (turn.destination === 'content' && delta > 0 && tail) rememberWheel(delta, now)
        event.preventDefault()
        return
      }

      if (stage === 'cover') {
        event.preventDefault()
        if (delta <= 0) {
          resetIntent()
          return
        }
        wheelTravel += delta
        if (wheelTravel >= COVER_WHEEL_PX) {
          rememberWheel(delta, now)
          turnTo('content')
        } else {
          expireIntent()
        }
        return
      }

      if (delta < 0 && window.scrollY > 2) {
        // A swipe that scrolls to the top must end before it can start a return.
        rememberWheel(delta, now)
        return
      }
      if (isWheelTail(delta, now)) {
        rememberWheel(delta, now)
        event.preventDefault()
        return
      }
      tail = null
      if (delta > 0) {
        if (wheelTravel) resetIntent()
        return
      }

      event.preventDefault()
      wheelTravel += Math.abs(delta)
      if (wheelTravel >= RETURN_WHEEL_PX) turnTo('cover')
      else expireIntent()
    }, { passive: false, capture: true })

    runtime.addListener(window, 'touchstart', event => {
      touch = null
      tail = null
      if (event.touches.length !== 1 || turn || outsideReadingSurface(event.target)) return
      if (stage === 'content' && window.scrollY > 2) return
      resetIntent()
      const finger = event.touches[0]
      touch = { x: finger.clientX, y: finger.clientY, committed: false }
    }, { passive: true })

    runtime.addListener(window, 'touchmove', event => {
      if (!touch || event.touches.length !== 1) return
      if (touch.committed) {
        if (event.cancelable) event.preventDefault()
        return
      }
      const finger = event.touches[0]
      const dx = finger.clientX - touch.x
      const dy = finger.clientY - touch.y
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) return
      const onCover = stage === 'cover'
      const pull = onCover ? -dy : dy
      if (Math.abs(dx) > Math.abs(dy) || pull <= 0 || (!onCover && window.scrollY > 2)) {
        touch = null
        resetIntent()
        return
      }
      if (event.cancelable) event.preventDefault()
      if (pull >= (onCover ? COVER_TOUCH_PX : RETURN_TOUCH_PX)) {
        touch.committed = true
        turnTo(onCover ? 'content' : 'cover')
      }
    }, { passive: false, capture: true })

    const releaseTouch = event => {
      if (event.type === 'touchcancel') resetIntent()
      touch = null
    }
    runtime.addListener(window, 'touchend', releaseTouch, { passive: true })
    runtime.addListener(window, 'touchcancel', releaseTouch, { passive: true })

    runtime.addListener(window, 'keydown', event => {
      if (stage !== 'cover' || event.defaultPrevented || overlayOpen()) return
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, button:not([data-home-scroll-down]), [contenteditable="true"]')) return
      if (['ArrowDown', 'PageDown', ' '].includes(event.key)) {
        event.preventDefault()
        turnTo('content')
      }
    })
    runtime.addListener(hero.querySelector('[data-home-scroll-down]'), 'click', instance.enterContent)

    const onHomeLink = event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      if (!(event.target instanceof Element) || !event.target.closest('a.nav-site-title[href="/"], a.site-page[href="/"]')) return
      if (event.currentTarget === nav ? overlayOpen() : !event.currentTarget.classList.contains('open')) return
      event.preventDefault()
      turnTo('cover')
    }
    runtime.addListener(nav, 'click', onHomeLink)
    // Let the same click bubble to site-ui, which closes the mobile menu.
    runtime.addListener(document.getElementById('sidebar-menus'), 'click', onHomeLink)

    runtime.addListener(motionPreference, 'change', () => {
      if (turn && motionPreference.matches) finishTurn(turn)
    })
    runtime.addCleanup(() => {
      resetIntent()
      turn = null
      showStage(stage)
    })
  }

  // Keep the outgoing stage intact until Astro has captured its old-page snapshot.
  document.addEventListener('astro:before-swap', destroy)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:error', init)
  window.addEventListener('pagehide', destroy)
  window.addEventListener('pageshow', () => {
    init()
    instance?.syncRestoredScroll()
  })

  window.HomeActivityPanels = {
    init, destroy,
    enterContent: () => instance?.enterContent(),
    returnToCover: () => instance?.returnToCover()
  }
  init()
})()
