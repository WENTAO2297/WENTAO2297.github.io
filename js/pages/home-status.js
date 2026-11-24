(() => {
  'use strict'

  if (window.HomeStatus) {
    window.HomeStatus.init()
    return
  }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let instance = null
  const destroy = () => {
    instance?.runtime.destroy()
    instance = null
  }
  const init = () => {
    const clock = document.getElementById('website-status-clock')
    if (instance?.clock === clock && clock?.isConnected) return
    destroy()
    if (!clock) return
    const runtime = window.SitePageRuntime?.create?.({ name: 'home-status' })
    if (!runtime) return
    instance = { clock, runtime }
    const footer = clock.closest('.dashboard-card--website')
    const digits = Array.from(clock.querySelectorAll('[data-clock-digit]'))
    const faces = digits.map(digit => Object.fromEntries(Array.from(digit.querySelectorAll('[data-clock-face]')).map(face => [face.dataset.clockFace, face.firstElementChild])))
    const flips = new Map()
    let timer = null
    let lastTick = 0
    let inViewport = typeof window.IntersectionObserver !== 'function'

    const clearTick = () => {
      if (timer === null) return
      window.clearTimeout(timer)
      runtime.removeTimer(timer)
      timer = null
    }
    const settle = (digit, value) => {
      const flip = flips.get(digit)
      flips.delete(digit)
      flip?.animations.forEach(animation => animation.cancel())
      const face = faces[Number(digit.dataset.clockDigit)]
      face.upper.textContent = value
      face.lower.textContent = value
      digit.dataset.value = value
      digit.classList.remove('is-flipping')
      delete digit.dataset.flipPhase
    }
    const renderDigit = (digit, value, animate) => {
      if (digit.dataset.value === value && !flips.has(digit)) return
      const previous = digit.dataset.value || value
      settle(digit, previous)
      if (!animate || previous === value) { settle(digit, value); return }
      const face = faces[Number(digit.dataset.clockDigit)]
      digit.dataset.value = value
      face.upper.textContent = value
      face['old-upper'].textContent = previous
      face['new-lower'].textContent = value
      digit.classList.add('is-flipping')
      digit.dataset.flipPhase = 'upper'
      const upper = face['old-upper'].parentElement
      const lower = face['new-lower'].parentElement
      const flip = { animations: [
        runtime.addAnimation(upper.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], { duration: 280, easing: 'ease-in', fill: 'forwards' })),
        runtime.addAnimation(lower.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }], { duration: 280, delay: 280, easing: 'ease-out', fill: 'both' }))
      ] }
      flips.set(digit, flip)
      // Transparent faces draw only the moving half and its retained counterpart.
      // Reveal the new upper / hide the old lower at the actual hinge handoff.
      flip.animations[0].finished.then(() => {
        if (!runtime.isDestroyed() && flips.get(digit) === flip) digit.dataset.flipPhase = 'lower'
      }).catch(() => {})
      Promise.all(flip.animations.map(animation => animation.finished)).then(() => {
        if (!runtime.isDestroyed() && flips.get(digit) === flip) settle(digit, value)
      }).catch(() => {})
    }
    const updateClock = (animate = false) => {
      if (runtime.isDestroyed() || !clock.isConnected) return
      const now = new Date()
      const text = [now.getHours(), now.getMinutes(), now.getSeconds()].map(value => String(value).padStart(2, '0')).join(':')
      const elapsed = now.getTime() - lastTick
      const shouldAnimate = animate && !motion.matches && lastTick > 0 && elapsed > 0 && elapsed <= 1500 && digits.every(digit => typeof digit.animate === 'function')
      Array.from(text.replaceAll(':', '')).forEach((value, index) => renderDigit(digits[index], value, shouldAnimate))
      clock.dateTime = now.toISOString()
      clock.setAttribute('aria-label', `当前时间 ${text}`)
      clock.querySelector('.website-status__clock-fallback').textContent = text
      clock.dataset.clockReady = 'true'
      lastTick = now.getTime()
    }
    const schedule = () => {
      clearTick()
      if (runtime.isDestroyed() || !clock.isConnected || document.hidden || !inViewport) return
      // Re-align every tick to wall-clock seconds rather than accumulating interval drift.
      timer = runtime.addTimer(window.setTimeout(() => {
        runtime.removeTimer(timer)
        timer = null
        if (!document.hidden && inViewport) updateClock(true)
        schedule()
      }, 1000 - Date.now() % 1000 + 5))
    }
    const pause = () => {
      clearTick()
      digits.forEach(digit => settle(digit, digit.dataset.value))
      footer.dataset.statusPaused = 'true'
    }
    const refresh = () => {
      if (runtime.isDestroyed()) return
      updateClock(false)
      if (document.hidden || !inViewport) { pause(); return }
      delete footer.dataset.statusPaused
      schedule()
    }
    if (typeof window.IntersectionObserver === 'function') {
      const observer = runtime.addObserver(new window.IntersectionObserver(entries => {
        if (runtime.isDestroyed()) return
        const entry = entries.find(item => item.target === clock)
        if (!entry || inViewport === entry.isIntersecting) return
        inViewport = entry.isIntersecting
        // Resume at the real wall clock, then preserve the normal next-second flip.
        if (inViewport) refresh()
        else pause()
      }))
      observer.observe(clock)
    }
    runtime.addListener(document, 'visibilitychange', () => document.hidden ? pause() : refresh())
    runtime.addListener(motion, 'change', refresh)
    runtime.addCleanup(pause)
    refresh()
  }

  document.addEventListener('pjax:send', destroy)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:error', init)
  window.addEventListener('pagehide', destroy)
  window.addEventListener('pageshow', init)
  window.HomeStatus = { init }
  init()
})()
