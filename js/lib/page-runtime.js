/**
 * Small, page-scoped resource registry for PJAX-aware scripts.
 *
 * Page modules register timers, animation frames, Web Animations, listeners,
 * observers, and final cleanup callbacks here so one destroy call can release
 * everything owned by the current page instance.
 *
 * @typedef {{name?: string}} PageRuntimeOptions
 * @typedef {() => void} CleanupCallback
 */
(() => {
  'use strict'

  if (window.SitePageRuntime?.create) return

  /**
   * Create an isolated lifecycle registry for one page instance.
   *
   * @param {PageRuntimeOptions} options
   * @returns {Object} Frozen page runtime API.
   */
  const create = ({ name = 'page' } = {}) => {
    let runtimeDestroyed = false
    const timerIds = new Set()
    const frameIds = new Set()
    const activeAnimations = new Set()
    const listenerRecords = []
    const activeObservers = new Set()
    /** @type {CleanupCallback[]} */
    const cleanupCallbacks = []

    const removeListener = record => {
      const index = listenerRecords.indexOf(record)
      if (index < 0) return
      listenerRecords.splice(index, 1)
      record.remove()
    }

    const addTimer = id => {
      if (!runtimeDestroyed && id !== null && id !== undefined) timerIds.add(id)
      return id
    }

    const removeTimer = id => {
      if (id !== null && id !== undefined) timerIds.delete(id)
    }

    const addFrame = id => {
      if (!runtimeDestroyed && id !== null && id !== undefined) frameIds.add(id)
      return id
    }

    const removeFrame = id => {
      if (id !== null && id !== undefined) frameIds.delete(id)
    }

    const addAnimation = animation => {
      if (!animation) return animation
      if (runtimeDestroyed) {
        try { animation.cancel?.() } catch {}
        return animation
      }
      activeAnimations.add(animation)
      let fill = 'none'
      try { fill = animation.effect?.getTiming?.()?.fill || 'none' } catch {}
      const persistsAfterFinish = fill === 'forwards' || fill === 'both'
      const finished = animation.finished
      if (!persistsAfterFinish && finished && typeof finished.then === 'function') {
        const release = () => activeAnimations.delete(animation)
        finished.then(release, release)
      }
      return animation
    }

    const removeAnimation = animation => activeAnimations.delete(animation)

    const forEachAnimation = callback => activeAnimations.forEach(callback)

    const addListener = (target, event, handler, options) => {
      if (runtimeDestroyed || !target) return () => {}
      let remove
      if (typeof target.addEventListener === 'function') {
        target.addEventListener(event, handler, options)
        remove = () => target.removeEventListener?.(event, handler, options)
      } else if (event === 'change' && typeof target.addListener === 'function') {
        // Legacy MediaQueryList accepts only the callback, without an event name.
        target.addListener(handler)
        remove = () => target.removeListener?.(handler)
      } else {
        return () => {}
      }
      const record = { remove }
      listenerRecords.push(record)
      return () => removeListener(record)
    }

    const addObserver = observer => {
      if (!observer) return observer
      if (runtimeDestroyed) {
        try { observer.disconnect?.() } catch {}
        return observer
      }
      activeObservers.add(observer)
      return observer
    }

    const addCleanup = cleanup => {
      if (typeof cleanup !== 'function') return cleanup
      if (runtimeDestroyed) {
        try { cleanup() } catch {}
      } else {
        cleanupCallbacks.push(cleanup)
      }
      return cleanup
    }

    /**
     * Release page resources once. The order is deliberate: cancel work first,
     * then detach listeners and observers, and finally run module cleanups.
     * Each collection is cleared as it is processed, so repeated destroy calls
     * remain safe and cannot run callbacks twice.
     */
    const destroy = () => {
      if (runtimeDestroyed) return
      runtimeDestroyed = true

      timerIds.forEach(id => window.clearTimeout(id))
      timerIds.clear()
      frameIds.forEach(id => window.cancelAnimationFrame(id))
      frameIds.clear()
      activeAnimations.forEach(animation => {
        try { animation.cancel?.() } catch {}
      })
      activeAnimations.clear()
      listenerRecords.splice(0).reverse().forEach(record => record.remove())
      activeObservers.forEach(observer => {
        try { observer.disconnect?.() } catch {}
      })
      activeObservers.clear()
      cleanupCallbacks.splice(0).reverse().forEach(cleanup => {
        try { cleanup() } catch {}
      })
    }

    return Object.freeze({
      name,
      addTimer,
      removeTimer,
      addFrame,
      removeFrame,
      addAnimation,
      removeAnimation,
      forEachAnimation,
      addListener,
      addObserver,
      addCleanup,
      isDestroyed: () => runtimeDestroyed,
      destroy
    })
  }

  const waitForStylesheet = (stylesheet, {
    timeoutMs = 900,
    signal = null,
    checkMedia = false,
    onCleanup = null
  } = {}) => new Promise(resolve => {
    if (!stylesheet) {
      resolve(true)
      return
    }
    if (signal?.aborted) {
      resolve(false)
      return
    }
    try {
      if (stylesheet.sheet && (!checkMedia || stylesheet.media !== 'print')) {
        resolve(true)
        return
      }
    } catch {
      // Access errors fall back to load/error events and timeout.
    }

    const setTimeoutFn = typeof window.setTimeout === 'function' ? window.setTimeout.bind(window) : setTimeout
    const clearTimeoutFn = typeof window.clearTimeout === 'function' ? window.clearTimeout.bind(window) : clearTimeout
    let settled = false
    let timer = null
    const settle = ok => {
      if (settled) return
      settled = true
      stylesheet.removeEventListener?.('load', onLoad)
      stylesheet.removeEventListener?.('error', onError)
      signal?.removeEventListener?.('abort', onAbort)
      if (timer !== null) clearTimeoutFn(timer)
      resolve(ok)
    }
    const onLoad = () => settle(!checkMedia || stylesheet.media !== 'print')
    const onError = () => settle(false)
    const onAbort = () => settle(false)
    const cancel = () => settle(false)

    stylesheet.addEventListener?.('load', onLoad, { once: true })
    stylesheet.addEventListener?.('error', onError, { once: true })
    signal?.addEventListener?.('abort', onAbort, { once: true })
    if (Number.isFinite(timeoutMs) && timeoutMs >= 0) {
      timer = setTimeoutFn(cancel, timeoutMs)
    }
    if (typeof onCleanup === 'function') {
      onCleanup(cancel)
    }
  })

  const waitForStylesheets = (stylesheets, options = {}) => Promise.all(
    Array.from(stylesheets || []).map(stylesheet => waitForStylesheet(stylesheet, options))
  )

  window.SitePageRuntime = Object.freeze({
    create,
    waitForStylesheet,
    waitForStylesheets
  })
})()
