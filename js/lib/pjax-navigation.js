(() => {
  'use strict'

  const installRequestRecovery = (pjax, { notFoundUrl = null } = {}) => {
    let sequence = 0
    let current = null
    let responding = null
    const loadUrl = pjax.loadUrl
    const handleResponse = pjax.handleResponse

    const isCurrentRequest = event => Boolean(current && event?.siteNavigationId === current.id)
    window.SitePjaxNavigation.isCurrentRequest = isCurrentRequest
    window.SitePjaxNavigation.cancelPendingRequest = () => {
      if (!current || current.responded) return
      current = null
      pjax.abortRequest(pjax.request)
    }

    const recover = (navigation, request) => {
      if (!navigation || navigation !== current || navigation.recovering) return
      navigation.recovering = true
      const destination = new URL(navigation.url, window.location.href)
      let fallback = destination
      try {
        const responseUrl = request?.responseURL && new URL(request.responseURL, destination)
        if (responseUrl?.origin === destination.origin && /^https?:$/.test(responseUrl.protocol)) {
          if (!responseUrl.hash) responseUrl.hash = destination.hash
          fallback = responseUrl
        }
        if (request?.status === 404 && notFoundUrl) fallback = new URL(notFoundUrl, destination)
      } catch {
        // A malformed/unavailable response URL must not lose the requested page.
      }
      window.location.assign(fallback.href)
    }

    // Capture the request itself, including programmatic navigation and hashes.
    // Options travel with all PJAX events; a late callback cannot own a newer page.
    pjax.loadUrl = function (href, options) {
      const navigation = { id: ++sequence, url: new URL(href, window.location.href).href, recovering: false, responded: false }
      current = navigation
      return loadUrl.call(this, href, { ...options, siteNavigationId: navigation.id })
    }
    pjax.handleResponse = function (html, request, href, options) {
      if (!isCurrentRequest(options) || current.responded || current.recovering) return
      const navigation = current
      navigation.responded = true
      if (typeof html !== 'string') {
        const errorEvent = document.createEvent('HTMLEvents')
        errorEvent.initEvent('pjax:error', true, true)
        errorEvent.eventName = 'pjax:error'
        Object.assign(errorEvent, options, { request })
        document.dispatchEvent(errorEvent)
        recover(navigation, request)
        return
      }
      const previous = responding
      responding = navigation
      navigation.request = request
      try {
        return handleResponse.call(this, html, request, href, options)
      } finally {
        responding = previous
      }
    }
    // The library also calls latestChance after dispatching a switch error.
    // Share the same recovery owner so one failure never starts two navigations.
    pjax.latestChance = () => recover(responding, responding?.request)
    document.addEventListener('pjax:error', event => {
      if (isCurrentRequest(event)) recover(current, event.request)
    })
  }

  // Keep PJAX's networking and history entries. Only traversal scroll ownership
  // changes: 0.2.8 writes the outgoing DOM's scroll into the incoming entry.
  const installScrollRestoration = pjax => {
    const positions = new Map()
    const readingPositions = new Map()
    const readingSelector = 'h1, h2, h3, h4, h5, h6, p, li, tr, pre, blockquote, img'
    let initialReadingPosition = null
    let activeEntry = window.history.state
    let traversal = null
    let generation = 0
    let frame = null
    let releaseReadingPosition = null
    let viewportWidth = window.innerWidth
    let viewportHeight = window.innerHeight
    const isSavedPosition = value => Array.isArray(value) && value.length >= 2
      && Number.isFinite(value[0]) && Number.isFinite(value[1])

    const readingTop = block => {
      let top = block.getBoundingClientRect().top
      // Entrance translation is visual only; it must not become a scroll offset.
      for (let parent = block; parent && parent !== document.body; parent = parent.parentElement) {
        if (!parent.classList.contains('page-motion-item')) continue
        const translate = window.getComputedStyle(parent).translate || ''
        top -= Number.parseFloat(translate.split(/\s+/)[1]) || 0
      }
      return top
    }

    const captureReadingPosition = () => {
      const article = document.querySelector('#post #article-container')
      if (!article || window.scrollY < 80) return null
      // A source block survives MathJax replacing its inline formula nodes.
      // Probe below the persistent navigation, without measuring every paragraph.
      const x = Math.min(window.innerWidth - 24, Math.max(24, window.innerWidth / 2))
      let block = null
      for (const y of [120, window.innerHeight * 0.35, window.innerHeight * 0.65]) {
        const candidate = document.elementFromPoint(x, Math.min(window.innerHeight - 24, y))?.closest(readingSelector)
        if (candidate && article.contains(candidate)) { block = candidate; break }
      }
      if (!block) return null
      const blocks = Array.from(article.querySelectorAll(readingSelector))
      return {
        index: blocks.indexOf(block), count: blocks.length, tag: block.tagName,
        top: readingTop(block)
      }
    }

    const rememberPosition = entry => {
      const reading = captureReadingPosition()
      if (!entry?.uid) {
        // PJAX assigns a direct entry its UID only when the first response arrives.
        initialReadingPosition = { url: window.location.href, reading }
        return
      }
      positions.delete(entry.uid)
      positions.set(entry.uid, [window.scrollX, window.scrollY])
      if (reading) readingPositions.set(entry.uid, reading)
      else readingPositions.delete(entry.uid)
      if (positions.size > 64) {
        const oldest = positions.keys().next().value
        positions.delete(oldest)
        readingPositions.delete(oldest)
      }
    }

    // A direct page can establish its first entry after this installer ran.
    // Keep its outgoing scroll owner current even when the first action is Back.
    window.SitePjaxNavigation.syncCurrentHistoryEntry = () => {
      activeEntry = window.history.state
      rememberPosition(activeEntry)
    }

    const cancelRestore = () => {
      generation += 1
      if (frame !== null) window.cancelAnimationFrame(frame)
      frame = null
      releaseReadingPosition?.()
      releaseReadingPosition = null
    }

    const restorePosition = (position, token, useHashFallback = false, reading = null) => {
      const started = performance.now()
      let passes = 0
      let correctionScheduled = false
      const article = reading && document.querySelector('#post #article-container')
      const blocks = article ? article.querySelectorAll(readingSelector) : []
      const block = blocks.length === reading?.count && blocks[reading.index]?.tagName === reading.tag
        ? blocks[reading.index] : null
      const readingTarget = () => block?.isConnected
        ? [position[0], window.scrollY + readingTop(block) - reading.top]
        : null
      const scrollInstantly = target => {
        const root = document.documentElement
        const previous = root.style.scrollBehavior
        root.style.scrollBehavior = 'auto'
        window.scrollTo({ left: target[0], top: Math.max(0, target[1]), behavior: 'auto' })
        if (previous) root.style.scrollBehavior = previous
        else root.style.removeProperty('scroll-behavior')
      }
      const watchReadingPosition = () => {
        if (!block || typeof window.ResizeObserver !== 'function') return
        let pendingFrame = null
        let stopped = false
        const adjust = () => {
          pendingFrame = null
          if (stopped || token !== generation || !block.isConnected) return
          const target = readingTarget()
          if (target && Math.abs(target[1] - window.scrollY) > 1) scrollInstantly(target)
        }
        const schedule = () => {
          if (!stopped && pendingFrame === null) pendingFrame = window.requestAnimationFrame(adjust)
        }
        const observer = new window.ResizeObserver(schedule)
        observer.observe(article)
        observer.observe(article.closest('#post'))
        document.fonts?.addEventListener?.('loadingdone', schedule)
        // Event-driven corrections only: no frame polling while resources load.
        // A finite lifetime also covers an external font that never finishes.
        const stop = () => {
          if (stopped) return
          stopped = true
          observer.disconnect()
          document.fonts?.removeEventListener?.('loadingdone', schedule)
          if (pendingFrame !== null) window.cancelAnimationFrame(pendingFrame)
          window.clearTimeout(timeout)
        }
        const timeout = window.setTimeout(stop, 30000)
        releaseReadingPosition = stop
      }
      const restore = () => {
        frame = null
        if (token !== generation) return
        // The album's existing card/viewport restoration remains its owner.
        if (document.documentElement.classList.contains('is-restoring-memorable-moments')
          && document.querySelector('.memorable-moments')) return

        const hash = window.location.hash
        let anchor = null
        // A hash is only a fallback for entries without a saved viewport.
        // Missing/removed anchors must still restore the default position.
        if (useHashFallback && hash) {
          try { anchor = document.getElementById(decodeURIComponent(hash.slice(1))) } catch {}
        }
        const target = readingTarget() || (anchor
          ? [0, anchor.getBoundingClientRect().top + window.scrollY]
          : position)
        const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
        // Two frames allow inserted DOM/CSS to establish layout. Height growth
        // may extend this to 250ms, never to font/image/MathJax readiness.
        if (++passes < 2 || (maxY < target[1] && performance.now() - started < 250)) {
          frame = window.requestAnimationFrame(restore)
          return
        }
        scrollInstantly(target)
        // A subsequent frame can apply native scroll anchoring after a layout
        // task. Correct that once; do not poll for full MathJax/media readiness.
        if (!correctionScheduled && performance.now() - started < 250) {
          correctionScheduled = true
          frame = window.requestAnimationFrame(restore)
        } else {
          watchReadingPosition()
        }
      }
      frame = window.requestAnimationFrame(restore)
    }

    window.addEventListener('popstate', event => {
      if (!event.state?.url) return
      rememberPosition(activeEntry)
      cancelRestore()
      const remembered = positions.get(event.state.uid)
      const savedPosition = isSavedPosition(remembered) ? remembered
        : isSavedPosition(event.state.scrollPos) ? event.state.scrollPos : null
      let reading = readingPositions.get(event.state.uid) || null
      if (!reading && initialReadingPosition?.url === event.state.url) {
        reading = initialReadingPosition.reading
        initialReadingPosition = null
      }
      traversal = {
        state: event.state,
        position: savedPosition || [0, 0],
        hasSavedPosition: Boolean(savedPosition),
        reading
      }
    }, true)

    document.addEventListener('pjax:send', event => {
      updatesAnchorRequest = null
      cancelRestore()
      if (event.history !== false) {
        traversal = null
        rememberPosition(activeEntry)
      }
    })
    document.addEventListener('pjax:complete', () => { activeEntry = window.history.state })
    document.addEventListener('pjax:error', () => { traversal = null; cancelRestore() })
    window.addEventListener('wheel', cancelRestore, { passive: true })
    window.addEventListener('touchstart', cancelRestore, { passive: true })
    window.addEventListener('pointerdown', cancelRestore, { passive: true })
    window.addEventListener('resize', () => {
      // PJAX emits synthetic resize events while switching each selector.
      if (viewportWidth === window.innerWidth && viewportHeight === window.innerHeight) return
      viewportWidth = window.innerWidth
      viewportHeight = window.innerHeight
      cancelRestore()
    })
    window.addEventListener('hashchange', cancelRestore)
    window.addEventListener('pagehide', cancelRestore)
    window.addEventListener('keydown', event => {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) cancelRestore()
    })

    // handleResponse is a documented 0.2.8 extension point, not a private patch.
    const handleResponse = pjax.handleResponse
    pjax.handleResponse = function (html, request, href, options) {
      const destination = options?.history === false ? traversal : null
      const updatesAnchor = getUpdatesAnchor(href)
      const anchorId = updatesAnchor?.hash.slice(1)
      const hasUpdatesAnchor = typeof html === 'string' && anchorId
        && (html.includes(`id="${anchorId}"`) || html.includes(`id='${anchorId}'`))
      if (updatesAnchor && hasUpdatesAnchor) {
        updatesAnchorRequest = { hash: updatesAnchor.hash, restore: Boolean(destination?.hasSavedPosition) }
        if (!destination && options?.history !== false) {
          // 0.2.8 always jumps to a hash after pjax:complete, even while the
          // shell is hidden. Keep its networking/history, and let Updates own
          // positioning after its lanes and local styles are ready.
          const visibleUrl = updatesAnchor.href
          updatesAnchor.hash = ''
          handleResponse.call(this, html, request, updatesAnchor.href, { ...options, scrollTo: 0 })
          if (window.location.href === updatesAnchor.href) {
            window.history.replaceState({ ...window.history.state, url: visibleUrl }, document.title, visibleUrl)
          }
          return
        }
      }
      if (!destination || typeof html !== 'string' || !html) {
        return handleResponse.call(this, html, request, href, options)
      }
      traversal = null
      const token = generation
      handleResponse.call(this, html, request, href, { ...options, scrollRestoration: false })
      if (token !== generation || window.location.href !== destination.state.url) return
      // Preserve page-owned markers and correct the target entry that PJAX just
      // overwrote. replaceState never creates an extra navigation entry.
      activeEntry = {
        ...window.history.state,
        ...destination.state,
        url: window.location.href,
        title: document.title,
        scrollPos: destination.position
      }
      window.history.replaceState(activeEntry, document.title, window.location.href)
      restorePosition(destination.position, token, !destination.hasSavedPosition, destination.reading)
    }
  }

  let updatesAnchorRequest = null
  const getUpdatesAnchor = href => {
    try {
      const url = new URL(href, window.location.href)
      return url.origin === window.location.origin && /^\/updates\/(?:index\.html)?$/.test(url.pathname)
        && /^#update-[a-z0-9-]+$/i.test(url.hash) ? url : null
    } catch { return null }
  }

  // A title switch always has exactly one old/new node. Reading its document
  // avoids selector-count failures when the target omits optional metadata.
  const metadataSelector = 'link[rel="canonical"], meta[name="description"], '
    + 'meta[property^="og:"], meta[name^="twitter:"], script[type="application/ld+json"]'
  const switchTitleAndMetadata = function (oldTitle, newTitle) {
    const incoming = Array.from(newTitle.ownerDocument.head.querySelectorAll(metadataSelector))
      .map(node => document.importNode(node, true))
    document.head.querySelectorAll(metadataSelector).forEach(node => node.remove())
    incoming.forEach(node => document.head.appendChild(node))
    window.Pjax.switches.outerHTML.call(this, oldTitle, newTitle)
  }

  window.SitePjaxNavigation = { installRequestRecovery, installScrollRestoration, switchTitleAndMetadata, getUpdatesAnchorRequest: () => updatesAnchorRequest }
})()
