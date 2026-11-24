(() => {
  'use strict'

  if (window.HomeActivityPanels) {
    window.HomeActivityPanels.init()
    return
  }

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  let entrance = null
  let contentSwitch = null

  const settlePanels = root => {
    const selected = root.querySelector('[data-recent-kind][aria-selected="true"]')
    root.querySelectorAll('.home-recent__panel').forEach(panel => {
      panel.hidden = panel.id !== selected?.getAttribute('aria-controls')
      panel.inert = false
      panel.removeAttribute('aria-hidden')
    })
    delete root.dataset.recentTransition
  }

  const cancelContentSwitch = () => {
    if (!contentSwitch) return
    const current = contentSwitch
    contentSwitch = null
    current.animations.forEach(animation => animation.cancel())
    settlePanels(current.root)
  }

  const readySwitch = root => {
    const control = root.querySelector('.home-recent__switch')
    // Server-rendered data-selected already matches aria-selected. Commit that
    // position with transitions disabled before enabling subsequent slides.
    void getComputedStyle(control, '::before').transform
    control.dataset.flowReady = 'true'
  }

  const cancelEntrance = () => {
    cancelContentSwitch()
    if (!entrance) return
    const current = entrance
    entrance = null
    current.observer?.disconnect()
    current.cancelStyleWait?.()
    window.cancelAnimationFrame(current.frame)
    current.animations.forEach(animation => animation.cancel())
    // Cancellation also leaves the outgoing page usable if navigation fails.
    current.root.dataset.homePanelsEnter = 'done'
    current.root.querySelector('.home-recent__switch')?.removeAttribute('data-flow-ready')
  }

  const init = () => {
    const root = document.querySelector('.home-activity-panels')
    if (!root) return
    root.querySelector('.home-recent__switch').hidden = false
    if (entrance?.root === root) return
    if (root.dataset.homePanelsEnter === 'done') { readySwitch(root); return }
    cancelEntrance()

    const cards = Array.from(root.querySelectorAll(':scope > .dashboard-card'))
    const footer = root.closest('#home-dashboard')?.querySelector(':scope > .dashboard-card--website')
    const targets = footer ? [...cards, footer] : cards
    if (motionPreference.matches || !targets.every(card => typeof card.animate === 'function')) {
      root.dataset.homePanelsEnter = 'done'
      readySwitch(root)
      return
    }

    const current = { root, cards, frame: null, animations: [], started: false, observer: null }
    entrance = current
    root.dataset.homePanelsEnter = 'pending'
    const dashboard = root.closest('#home-dashboard')
    const stylesheet = root.closest('#content-inner')?.querySelector('link[href*="/css/pages/home-activity-panels.css"]')
    let stylesReady = !stylesheet || Boolean(stylesheet.sheet)
    const isCurrent = () => entrance === current && root.isConnected
    const canStart = () => isCurrent() && stylesReady && dashboard?.classList.contains('home-dashboard--ready') &&
      !document.documentElement.matches('.pjax-content-preparing, .pjax-content-leaving')

    const start = () => {
      if (!canStart() || current.started) return
      current.started = true
      current.observer?.disconnect()
      current.cancelStyleWait?.()
      window.GlassCardLifecycle?.forceComposite(root)
      readySwitch(root)
      try {
        // One timeline origin keeps the status capsule exactly in step with Music.
        const startTime = document.timeline.currentTime
        current.animations = targets.map((card, index) => {
          const animation = card.animate([
            { opacity: 0, transform: 'translateY(14px)' },
            { opacity: 1, transform: 'translateY(0)' }
          ], { duration: 750, delay: Math.min(index, cards.length - 1) * 130, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' })
          animation.startTime = startTime
          return animation
        })
        root.dataset.homePanelsEnter = 'running'
        current.animations.forEach(animation => {
          animation.finished.then(() => {
            if (!isCurrent()) return
            // Release the animation effect at opacity 1, preserving the steady glass surface.
            animation.cancel()
          }).catch(() => {})
        })
        Promise.all(current.animations.map(animation => animation.finished.catch(() => {}))).then(() => {
          if (isCurrent()) root.dataset.homePanelsEnter = 'done'
        })
      } catch {
        cancelEntrance()
      }
    }

    const check = () => {
      window.cancelAnimationFrame(current.frame)
      if (!canStart() || current.started) return
      // PJAX scripts can run before the shell reveals its content. Wait for the
      // existing dashboard + shell gates, then two paint frames before fading.
      current.frame = window.requestAnimationFrame(() => {
        if (!canStart()) return
        current.frame = window.requestAnimationFrame(start)
      })
    }
    current.observer = new MutationObserver(check)
    current.observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    if (dashboard) current.observer.observe(dashboard, { attributes: true, attributeFilter: ['class'] })
    if (!stylesReady) {
      if (window.SitePageRuntime?.waitForStylesheet) {
        window.SitePageRuntime.waitForStylesheet(stylesheet, {
          timeoutMs: 900,
          onCleanup: cancel => { current.cancelStyleWait = cancel }
        }).then(() => {
          if (!isCurrent()) return
          stylesReady = true
          check()
        })
      } else {
        stylesReady = true
      }
    }
    check()
  }

  const select = (root, next, focus = false) => {
    const previous = root.querySelector('[data-recent-kind][aria-selected="true"]')
    if (previous === next) { if (focus) next.focus(); return }
    // Settle the last requested panel before a new handoff. Stale finished
    // promises cannot hide the latest selection or retain detached PJAX roots.
    cancelContentSwitch()
    const outgoing = root.querySelector(`#${previous?.getAttribute('aria-controls')}`)
    const incoming = root.querySelector(`#${next.getAttribute('aria-controls')}`)
    root.querySelectorAll('[data-recent-kind]').forEach(tab => {
      const selected = tab === next
      tab.setAttribute('aria-selected', String(selected))
      tab.tabIndex = selected ? 0 : -1
    })
    root.querySelector('.home-recent__switch').dataset.recentSelected = next.dataset.recentKind
    if (focus) next.focus()
    if (!outgoing || !incoming || motionPreference.matches || typeof incoming.animate !== 'function') {
      settlePanels(root)
      return
    }

    const direction = next.dataset.recentKind === 'photo' ? 1 : -1
    outgoing.hidden = false
    outgoing.inert = true
    outgoing.setAttribute('aria-hidden', 'true')
    incoming.hidden = false
    const current = { root, animations: [] }
    contentSwitch = current
    root.dataset.recentTransition = 'running'
    // Only these content layers move. Their header and glass card stay still.
    const timing = { duration: 280, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'both' }
    try {
      current.animations.push(outgoing.animate([
        { opacity: 1, transform: 'translateX(0)' },
        { opacity: 0, transform: `translateX(${-direction * 12}px)` }
      ], timing))
      current.animations.push(incoming.animate([
        { opacity: 0, transform: `translateX(${direction * 12}px)` },
        { opacity: 1, transform: 'translateX(0)' }
      ], timing))
      Promise.all(current.animations.map(animation => animation.finished.catch(() => {}))).then(() => {
        if (contentSwitch === current) cancelContentSwitch()
      })
    } catch {
      cancelContentSwitch()
    }
  }

  // Persistent delegated listeners serve the current root after every PJAX visit.
  // No detached element, interval, or per-page listener is retained.
  document.addEventListener('click', event => {
    const tab = event.target.closest?.('.home-activity-panels [data-recent-kind]')
    if (tab) select(tab.closest('.home-recent'), tab)
  })
  document.addEventListener('keydown', event => {
    const tab = event.target.closest?.('.home-activity-panels [data-recent-kind]')
    if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    const root = tab.closest('.home-recent')
    const tabs = Array.from(root.querySelectorAll('[data-recent-kind]'))
    const index = tabs.indexOf(tab)
    const targetIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
    event.preventDefault()
    select(root, tabs[targetIndex], true)
  })
  document.addEventListener('pjax:send', cancelEntrance)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:error', init)
  window.addEventListener('pagehide', cancelEntrance)
  window.addEventListener('pageshow', init)
  motionPreference.addEventListener?.('change', () => { if (motionPreference.matches) cancelEntrance() })
  window.HomeActivityPanels = { init }
  init()
})()
