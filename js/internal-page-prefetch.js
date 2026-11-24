(() => {
  'use strict'

  if (window.SitePrefetch) return

  const warningPrefix = '[Site Prefetch]'
  const maxDocuments = 28
  const maxAssets = 72
  const requestTimeout = 12000
  const runtime = {
    documentPromises: new Map(),
    assetPromises: new Map(),
    queue: [],
    activeCount: 0,
    maxConcurrency: 2,
    sequence: 0,
    aboutBannerDispose: null
  }

  const warn = (message, details) => {
    if (details === undefined) console.warn(warningPrefix, message)
    else console.warn(warningPrefix, message, details)
  }

  const connection = () => navigator.connection || navigator.mozConnection || navigator.webkitConnection || null
  const effectiveType = () => String(connection()?.effectiveType || '').toLowerCase()
  const saveDataEnabled = () => Boolean(connection()?.saveData)
  const isSlowConnection = () => ['slow-2g', '2g'].includes(effectiveType())
  const isThreeG = () => effectiveType() === '3g'

  const updateConcurrency = () => {
    runtime.maxConcurrency = saveDataEnabled() || isSlowConnection() || isThreeG() ? 1 : 2
  }

  const normalizeUrl = value => {
    try {
      const url = new URL(value, window.location.href)
      if (!['http:', 'https:'].includes(url.protocol) || url.origin !== window.location.origin) return null
      url.hash = ''
      return url
    } catch {
      return null
    }
  }

  const isFileLike = pathname => /\.(?:zip|rar|7z|pdf|docx?|xlsx?|pptx?|mp4|webm|mov|mp3|wav|gif)(?:$|\/)/i.test(pathname)

  const getLinkUrl = link => {
    if (!(link instanceof Element) || link.tagName !== 'A') return null
    if (!link.hasAttribute('href') || link.target === '_blank' || link.hasAttribute('download')) return null
    if (link.hasAttribute('data-no-prefetch') || link.hasAttribute('data-no-pjax')) return null
    if (/^(?:mailto:|tel:|javascript:)/i.test(link.getAttribute('href') || '')) return null

    const url = normalizeUrl(link.href)
    if (!url || isFileLike(url.pathname)) return null

    const current = normalizeUrl(window.location.href)
    if (!current || (url.pathname === current.pathname && url.search === current.search)) return null
    if (/\/(?:admin|wp-admin|api)(?:\/|$)/i.test(url.pathname)) return null
    return url
  }

  const trimCache = (cache, limit) => {
    if (cache.size <= limit) return
    const removable = Array.from(cache.entries())
      .filter(([, entry]) => entry.status === 'done')
      .sort(([, first], [, second]) => first.usedAt - second.usedAt)
    while (cache.size > limit && removable.length) cache.delete(removable.shift()[0])
  }

  const finishTask = (task, result) => {
    if (task.status === 'done') return
    const wasActive = task.status === 'active'
    task.status = 'done'
    window.clearTimeout(task.timer)
    if (!wasActive) runtime.queue = runtime.queue.filter(queued => queued !== task)
    task.entry.status = 'done'
    task.entry.usedAt = Date.now()
    // Only successful work is reusable. A later intent must be able to retry.
    if (!result?.ok) {
      task.controller.abort()
      if (task.cache.get(task.key) === task.entry) task.cache.delete(task.key)
    }
    task.resolve(result || { ok: false })
    if (wasActive) runtime.activeCount -= 1
    trimCache(task.cache, task.limit)
    pump()
  }

  const cancelTask = task => {
    finishTask(task, { ok: false })
  }

  const pump = () => {
    updateConcurrency()
    while (runtime.activeCount < runtime.maxConcurrency && runtime.queue.length) {
      runtime.queue.sort((first, second) => first.priority - second.priority || first.sequence - second.sequence)
      const task = runtime.queue.shift()
      if (task.status !== 'queued') continue
      task.status = 'active'
      runtime.activeCount += 1

      Promise.resolve()
        .then(() => task.status === 'active' ? task.run(task.controller.signal) : { ok: false })
        .catch(error => ({ ok: false, error }))
        .then(result => finishTask(task, result))
    }
  }

  const schedule = (cache, key, run, priority, limit) => {
    const existing = cache.get(key)
    if (existing) {
      existing.usedAt = Date.now()
      if (existing.task?.status === 'queued') existing.task.priority = Math.min(existing.task.priority, priority)
      pump()
      return existing.promise
    }

    let resolve
    const promise = new Promise(nextResolve => { resolve = nextResolve })
    const entry = { promise, status: 'queued', usedAt: Date.now(), task: null }
    const task = {
      cache,
      limit,
      key,
      priority,
      sequence: runtime.sequence++,
      status: 'queued',
      entry,
      resolve,
      run,
      controller: new AbortController(),
      timer: null
    }
    entry.task = task
    // The deadline includes time in the queue, response bodies and decoding;
    // repeated higher-priority work must not starve an older image forever.
    task.timer = window.setTimeout(() => cancelTask(task), requestTimeout)
    cache.set(key, entry)
    runtime.queue.push(task)
    pump()
    return promise
  }

  const preloadAsset = (value, { priority = 0 } = {}) => {
    const url = normalizeUrl(value)
    if (!url) return Promise.resolve({ ok: false })

    return schedule(runtime.assetPromises, url.href, signal => new Promise(resolve => {
      const image = new Image()
      let settled = false
      let decoding = false
      const finish = ok => {
        if (settled) return
        settled = true
        signal.removeEventListener('abort', abort)
        image.onload = null
        image.onerror = null
        if (!ok) {
          image.removeAttribute('src')
          warn('critical asset preload failed; continuing', url.href)
        }
        resolve({ ok })
      }
      const abort = () => finish(false)
      const loaded = () => {
        if (settled || decoding) return
        decoding = true
        image.onload = null
        Promise.resolve().then(() => typeof image.decode === 'function' ? image.decode() : undefined)
          .catch(() => {})
          .then(() => finish(true))
      }
      signal.addEventListener('abort', abort, { once: true })
      if (signal.aborted) { abort(); return }
      image.decoding = 'async'
      image.onload = loaded
      image.onerror = () => finish(false)
      image.src = url.href
      if (image.complete) image.naturalWidth > 0 ? loaded() : finish(false)
    }), priority, maxAssets)
  }

  const preloadAssets = (values, options = {}) => {
    const urls = Array.from(new Set((Array.isArray(values) ? values : [values])
      .map(value => normalizeUrl(value)?.href)
      .filter(Boolean)))

    return Promise.allSettled(urls.map(async url => {
      const result = await preloadAsset(url, options)
      if (!result?.ok) throw new Error(`Failed to preload ${url}`)
      return result
    }))
  }

  const prefetchDocument = (value, { priority = 2 } = {}) => {
    const url = normalizeUrl(value)
    if (!url) return Promise.resolve({ ok: false })

    const documentPromise = schedule(runtime.documentPromises, url.href, async signal => {
      const response = await fetch(url.href, {
        credentials: 'same-origin',
        cache: 'force-cache',
        headers: { Accept: 'text/html' },
        signal
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const contentType = response.headers.get('content-type') || ''
      if (contentType && !/text\/html/i.test(contentType)) throw new Error(`Unexpected content type: ${contentType}`)
      await response.text()
      // Hover/focus intent warms only the destination document. Image bytes stay
      // owned by the destination page so a gallery hover never starts originals.
      return { ok: true }
    }, priority, maxDocuments)

    return documentPromise
  }

  const prefetchLink = (link, priority = 0) => {
    const url = getLinkUrl(link)
    if (!url) return Promise.resolve({ ok: false })
    if (saveDataEnabled() || isSlowConnection()) return Promise.resolve({ ok: false })
    return prefetchDocument(url.href, { priority })
  }

  const scheduleBackgroundWork = () => {
    updateConcurrency()
  }

  const prepareAboutBanner = () => {
    runtime.aboutBannerDispose?.()
    runtime.aboutBannerDispose = null

    const image = document.querySelector('.about-profile-banner__image')
    const banner = image?.closest('.about-profile-banner')
    if (!image || !banner) return

    // Native image loading controls painting; only hide a failed image.
    // Rebinding on pageshow must not hide an already visible hero.
    const removeListeners = () => {
      image.removeEventListener('load', handleLoad)
      image.removeEventListener('error', handleError)
    }
    function handleLoad () {
      banner.classList.remove('is-image-fallback')
      banner.removeAttribute('aria-busy')
      removeListeners()
    }
    function handleError () {
      banner.classList.add('is-image-fallback')
      banner.removeAttribute('aria-busy')
      removeListeners()
    }

    image.addEventListener('load', handleLoad)
    image.addEventListener('error', handleError)
    if (image.complete) image.naturalWidth > 0 ? handleLoad() : handleError()
    else banner.setAttribute('aria-busy', 'true')

    runtime.aboutBannerDispose = () => {
      removeListeners()
      banner.removeAttribute('aria-busy')
    }
  }

  const handleIntent = event => {
    const link = event.target?.closest?.('a[href]')
    if (!link) return
    prefetchLink(link, 0)
  }

  document.addEventListener('pointerover', event => {
    if (event.relatedTarget && event.target?.closest?.('a[href]')?.contains(event.relatedTarget)) return
    handleIntent(event)
  }, { capture: true, passive: true })
  document.addEventListener('focusin', handleIntent)
  document.addEventListener('pointerdown', handleIntent, { capture: true, passive: true })
  document.addEventListener('touchstart', handleIntent, { capture: true, passive: true })
  document.addEventListener('pjax:complete', () => {
    scheduleBackgroundWork()
    prepareAboutBanner()
  })
  document.addEventListener('pjax:send', () => {
    runtime.aboutBannerDispose?.()
    // The destination now owns loading. Old hover requests must not occupy its
    // image-preparation slots or continue competing with the real navigation.
    const pending = Array.from(runtime.documentPromises.values())
      .map(entry => entry.task)
      .filter(task => task.status !== 'done')
    runtime.queue = runtime.queue.filter(task => task.cache !== runtime.documentPromises)
    pending.forEach(cancelTask)
  })
  window.addEventListener('pageshow', prepareAboutBanner)

  window.SitePrefetch = {
    preloadAsset,
    preloadAssets,
    prefetchDocument,
    prefetch: prefetchDocument,
    prefetchLink,
    refresh: scheduleBackgroundWork,
    getState: () => ({
      documentCount: runtime.documentPromises.size,
      assetCount: runtime.assetPromises.size,
      activeCount: runtime.activeCount,
      maxConcurrency: runtime.maxConcurrency
    })
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleBackgroundWork, { once: true })
  } else {
    scheduleBackgroundWork()
  }
  prepareAboutBanner()
})()
