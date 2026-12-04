(() => {
  'use strict'

  if (window.HomeStatus) {
    window.HomeStatus.init()
    return
  }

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

    const footer = clock.closest('.home-colophon')
    const fallbackEl = clock.querySelector('.website-status__clock-fallback')
    let timer = null
    let inViewport = typeof window.IntersectionObserver !== 'function'

    const clearTick = () => {
      if (timer === null) return
      window.clearTimeout(timer)
      runtime.removeTimer(timer)
      timer = null
    }

    const updateClock = () => {
      if (runtime.isDestroyed() || !clock.isConnected) return
      const now = new Date()
      const text = [now.getHours(), now.getMinutes(), now.getSeconds()]
        .map(value => String(value).padStart(2, '0'))
        .join(':')
      clock.dateTime = now.toISOString()
      clock.setAttribute('aria-label', `当前时间 ${text}`)
      if (fallbackEl) fallbackEl.textContent = text
      clock.dataset.clockReady = 'true'
    }

    const schedule = () => {
      clearTick()
      if (runtime.isDestroyed() || !clock.isConnected || document.hidden || !inViewport) return
      timer = runtime.addTimer(window.setTimeout(() => {
        runtime.removeTimer(timer)
        timer = null
        if (!document.hidden && inViewport) updateClock()
        schedule()
      }, 1000 - (Date.now() % 1000) + 5))
    }

    const pause = () => {
      clearTick()
      if (footer) footer.dataset.statusPaused = 'true'
    }

    const refresh = () => {
      if (runtime.isDestroyed()) return
      updateClock()
      if (document.hidden || !inViewport) {
        pause()
        return
      }
      if (footer) delete footer.dataset.statusPaused
      schedule()
    }

    if (typeof window.IntersectionObserver === 'function') {
      const observer = runtime.addObserver(new window.IntersectionObserver(entries => {
        if (runtime.isDestroyed()) return
        const entry = entries.find(item => item.target === clock)
        if (!entry || inViewport === entry.isIntersecting) return
        inViewport = entry.isIntersecting
        if (inViewport) refresh()
        else pause()
      }))
      observer.observe(clock)
    }

    runtime.addListener(document, 'visibilitychange', () => (document.hidden ? pause() : refresh()))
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
