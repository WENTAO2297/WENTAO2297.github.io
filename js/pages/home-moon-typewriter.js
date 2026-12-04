(() => {
  'use strict'

  if (window.HomeMoonTypewriter) {
    window.HomeMoonTypewriter.init()
    return
  }

  const INITIAL_DELAY_MS = 500
  const TYPE_STEP_MS = 175
  const HOLD_DELAY_MS = 2100
  const ERASE_STEP_MS = 85
  const BETWEEN_PHRASES_MS = 450

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let instance = null

  const destroy = () => {
    instance?.runtime.destroy()
    instance = null
  }

  const parsePhrases = root => {
    try {
      const parsed = JSON.parse(root.dataset.moonPhrases || '[]')
      if (!Array.isArray(parsed)) return []
      return parsed
        .map(item => Array.from(String(item || '')))
        .filter(chars => chars.length > 0)
    } catch {
      return []
    }
  }

  const init = () => {
    const dashboard = document.getElementById('home-dashboard')
    const root = dashboard?.querySelector('.home-hero__moon')
    const typed = root?.querySelector('.home-hero__moon-typed')
    if (!dashboard || !root || !typed) {
      destroy()
      return
    }
    if (instance?.root === root && root.isConnected) return

    destroy()
    const phrases = parsePhrases(root)
    if (!phrases.length) return

    const runtime = window.SitePageRuntime?.create?.({ name: 'home-moon-typewriter' })
    if (!runtime) return
    instance = { root, runtime }

    let timer = null
    let readyObserver = null
    let phraseIndex = 0
    let charIndex = 0
    let phase = 'initial'
    let preparedForReady = false

    const clearTick = () => {
      if (timer === null) return
      window.clearTimeout(timer)
      runtime.removeTimer(timer)
      timer = null
    }

    const disconnectReadyObserver = () => {
      readyObserver?.disconnect()
      readyObserver = null
    }

    const schedule = (delay, fn) => {
      clearTick()
      if (runtime.isDestroyed() || !root.isConnected || document.hidden || motion.matches) return
      timer = runtime.addTimer(window.setTimeout(() => {
        runtime.removeTimer(timer)
        timer = null
        if (!runtime.isDestroyed() && root.isConnected && !document.hidden && !motion.matches) {
          fn()
        }
      }, delay))
    }

    const render = (chars, count) => {
      typed.textContent = chars.slice(0, count).join('')
    }

    const runStep = () => {
      const current = phrases[phraseIndex]
      if (!current) return

      if (phase === 'initial' || phase === 'between') {
        phase = 'typing'
        charIndex = 0
        root.setAttribute('aria-label', current.join(''))
      }

      if (phase === 'typing') {
        if (charIndex < current.length) {
          charIndex += 1
          render(current, charIndex)
          if (charIndex >= current.length) {
            phase = 'holding'
            schedule(HOLD_DELAY_MS, runStep)
          } else {
            schedule(TYPE_STEP_MS, runStep)
          }
          return
        }
        phase = 'holding'
        schedule(HOLD_DELAY_MS, runStep)
        return
      }

      if (phase === 'holding') {
        phase = 'erasing'
      }

      if (phase === 'erasing') {
        if (charIndex > 0) {
          charIndex -= 1
          render(current, charIndex)
          if (charIndex === 0) {
            phraseIndex = (phraseIndex + 1) % phrases.length
            phase = 'between'
            schedule(BETWEEN_PHRASES_MS, runStep)
          } else {
            schedule(ERASE_STEP_MS, runStep)
          }
        }
      }
    }

    const startWhenReady = () => {
      clearTick()
      if (runtime.isDestroyed() || !root.isConnected) return

      if (motion.matches) {
        disconnectReadyObserver()
        typed.textContent = phrases[0].join('')
        root.setAttribute('aria-label', phrases[0].join(''))
        return
      }

      if (!preparedForReady) {
        preparedForReady = true
        typed.textContent = ''
      }

      if (!dashboard.classList.contains('home-dashboard--ready')) {
        if (!readyObserver && typeof window.MutationObserver === 'function') {
          readyObserver = runtime.addObserver(new window.MutationObserver(() => {
            if (!dashboard.classList.contains('home-dashboard--ready')) return
            disconnectReadyObserver()
            startWhenReady()
          }))
          readyObserver.observe(dashboard, { attributes: true, attributeFilter: ['class'] })
        }
        return
      }

      disconnectReadyObserver()
      if (document.hidden) return

      const delay = phase === 'initial'
        ? INITIAL_DELAY_MS
        : phase === 'holding'
          ? HOLD_DELAY_MS
          : phase === 'erasing'
            ? ERASE_STEP_MS
            : phase === 'between'
              ? BETWEEN_PHRASES_MS
              : TYPE_STEP_MS
      schedule(delay, runStep)
    }

    runtime.addListener(document, 'visibilitychange', () => {
      if (document.hidden) clearTick()
      else startWhenReady()
    })
    runtime.addListener(motion, 'change', () => {
      phraseIndex = 0
      charIndex = 0
      phase = 'initial'
      preparedForReady = false
      startWhenReady()
    })
    runtime.addCleanup(() => {
      clearTick()
      disconnectReadyObserver()
    })

    startWhenReady()
  }

  document.addEventListener('pjax:send', destroy)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:error', init)
  window.addEventListener('pagehide', destroy)
  window.addEventListener('pageshow', init)
  window.HomeMoonTypewriter = { init, destroy }
  init()
})()
