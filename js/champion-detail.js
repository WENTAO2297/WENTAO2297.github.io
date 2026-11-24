/**
 * @typedef {{slug: string, index: number, card: HTMLElement, timelineScrollY: number}} DetailOpenContext
 * @typedef {{targetY: number, corrected: boolean, previousDocumentBehavior: string, previousBodyBehavior: string}} TimelineScrollRestore
 */
(() => {
  'use strict'

  const MVP_PREPARE_TIMEOUT_MS = 1800
  const MATCH_CARD_GAP_PX = 18
  const MATCH_DRAG_THRESHOLD_PX = 6
  const ROOT_STATE_CLASSES = [
    'is-detail',
    'is-detail-layout',
    'is-detail-opening',
    'is-detail-closing',
    'is-return-positioning',
    'is-restoring-timeline-view',
    'is-detail-card-visible',
    'is-detail-content-visible',
    'is-detail-copy-visible',
    'is-detail-surface-visible',
    'is-detail-meta-visible',
    'is-detail-body-visible',
    'is-detail-matches-visible'
  ]

  if (window.ChampionDetail) {
    window.ChampionDetail.init()
    return
  }

  const runtime = {
    lifecycle: null,
    transitionRuntime: null,
    root: null,
    viewport: null,
    timelineView: null,
    panels: new Map(),
    heroDetails: new Map(),
    detailId: null,
    panel: null,
    matchViewport: null,
    heroTimeline: null,
    heroDetail: null,
    originCard: null,
    originSlug: null,
    originIndex: null,
    openContext: null,
    previousScrollRestoration: null,
    isManagingScrollRestoration: false,
    /** @type {TimelineScrollRestore|null} */
    timelineScrollRestore: null,
    state: 'timeline',
    pageGeneration: 0,
    pendingDetailOpen: null,
    historyClosePending: false,
    transitionCard: null,
    pagePath: '',
    pageSearch: ''
  }

  const addListener = (target, event, handler, options) => {
    return runtime.lifecycle?.addListener(target, event, handler, options)
  }

  const getTransitionRuntime = () => {
    if (runtime.transitionRuntime && !runtime.transitionRuntime.isDestroyed()) return runtime.transitionRuntime
    runtime.transitionRuntime = window.SitePageRuntime?.create?.({ name: 'champions-detail-transition' }) || null
    return runtime.transitionRuntime
  }

  const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const getTriggerId = trigger => trigger?.getAttribute('data-championship-detail') || ''
  const getDetailTrigger = (root, id) => root?.querySelector(`[data-championship-detail="${CSS.escape(id)}"]`)
  const getHashDetailId = () => window.location.hash.slice(1)
  const isKnownDetailId = id => Boolean(id && runtime.panels.has(id) && runtime.heroDetails.has(id))

  const queueFrame = callback => {
    const transitionRuntime = getTransitionRuntime()
    if (!transitionRuntime) return null
    let frame
    frame = window.requestAnimationFrame(() => {
      transitionRuntime.removeFrame(frame)
      callback()
    })
    return transitionRuntime.addFrame(frame)
  }

  const queueTimer = (callback, delay) => {
    const transitionRuntime = getTransitionRuntime()
    if (!transitionRuntime) return null
    let timer
    timer = window.setTimeout(() => {
      transitionRuntime.removeTimer(timer)
      callback()
    }, delay)
    return transitionRuntime.addTimer(timer)
  }

  const clearAsyncWork = () => {
    runtime.transitionRuntime?.destroy()
    runtime.transitionRuntime = null
    runtime.transitionCard?.remove()
    runtime.transitionCard = null
  }

  const getPageScrollY = () => {
    const scrollY = Number(window.scrollY)
    if (Number.isFinite(scrollY)) return scrollY
    return Number(document.documentElement?.scrollTop || document.body?.scrollTop || 0)
  }

  const getPageScrollX = () => {
    const scrollX = Number(window.scrollX)
    if (Number.isFinite(scrollX)) return scrollX
    return Number(document.documentElement?.scrollLeft || document.body?.scrollLeft || 0)
  }

  const setPageScrollY = scrollY => {
    const targetY = Math.max(0, Number(scrollY) || 0)
    window.scrollTo(getPageScrollX(), targetY)
  }

  const takeOverScrollRestoration = () => {
    if (runtime.isManagingScrollRestoration) return
    try {
      runtime.previousScrollRestoration = window.history.scrollRestoration
      window.history.scrollRestoration = 'manual'
      runtime.isManagingScrollRestoration = true
    } catch {
      runtime.previousScrollRestoration = null
      runtime.isManagingScrollRestoration = false
    }
  }

  const restoreScrollRestoration = () => {
    if (!runtime.isManagingScrollRestoration) return
    try {
      window.history.scrollRestoration = runtime.previousScrollRestoration || 'auto'
    } catch {
      // Ignore browsers that expose a read-only scrollRestoration property.
    }
    runtime.previousScrollRestoration = null
    runtime.isManagingScrollRestoration = false
  }

  const beginTimelineScrollRestore = () => {
    const targetY = Number.isFinite(runtime.openContext?.timelineScrollY)
      ? Math.max(0, runtime.openContext.timelineScrollY)
      : 0
    const documentElement = document.documentElement
    const body = document.body
    runtime.timelineScrollRestore = {
      targetY,
      corrected: false,
      previousDocumentBehavior: documentElement?.style.scrollBehavior || '',
      previousBodyBehavior: body?.style.scrollBehavior || ''
    }
    if (documentElement) documentElement.style.scrollBehavior = 'auto'
    if (body) body.style.scrollBehavior = 'auto'
    setPageScrollY(targetY)
  }

  const settleTimelineScrollRestore = (generation, callback) => {
    const restore = runtime.timelineScrollRestore
    if (!restore) {
      callback?.()
      return
    }

    const finish = () => {
      if (generation !== runtime.pageGeneration) return
      callback?.()
    }

    const confirm = () => {
      if (generation !== runtime.pageGeneration || runtime.timelineScrollRestore !== restore) return
      const deviation = Math.abs(getPageScrollY() - restore.targetY)
      if (deviation > 1 && !restore.corrected) {
        restore.corrected = true
        setPageScrollY(restore.targetY)
        queueFrame(finish)
        return
      }
      finish()
    }

    queueFrame(() => queueFrame(confirm))
  }

  const restoreTimelineScrollControls = () => {
    const restore = runtime.timelineScrollRestore
    if (!restore) return
    const documentElement = document.documentElement
    const body = document.body
    if (documentElement) documentElement.style.scrollBehavior = restore.previousDocumentBehavior
    if (body) body.style.scrollBehavior = restore.previousBodyBehavior
    runtime.timelineScrollRestore = null
  }

  const clearRootState = () => {
    runtime.root?.classList.remove(...ROOT_STATE_CLASSES)
    runtime.root?.removeAttribute('aria-busy')
  }

  const showDetailHero = visible => {
    runtime.heroTimeline?.setAttribute('aria-hidden', visible ? 'true' : 'false')
    runtime.heroDetails.forEach(hero => {
      hero.setAttribute('aria-hidden', hero === runtime.heroDetail && visible ? 'false' : 'true')
    })
  }

  const hideAllPanels = () => {
    runtime.panels.forEach(panel => {
      panel.hidden = true
      panel.classList.remove('is-active')
      panel.setAttribute('aria-hidden', 'true')
    })
    runtime.heroDetails.forEach(hero => hero.classList.remove('is-active'))
  }

  const prepareMvpVisual = source => new Promise(resolve => {
    if (!source) {
      resolve({ ready: true, reason: 'no-image' })
      return
    }

    const image = new Image()
    let settled = false
    let timeoutId = null
    const finish = reason => {
      if (settled) return
      settled = true
      window.clearTimeout(timeoutId)
      image.onload = null
      image.onerror = null
      resolve({ ready: reason === 'decoded', reason })
    }

    timeoutId = window.setTimeout(() => finish('timeout'), MVP_PREPARE_TIMEOUT_MS)
    image.decoding = 'async'
    image.onload = () => {
      Promise.resolve(typeof image.decode === 'function' ? image.decode() : undefined)
        .catch(() => {})
        .then(() => finish('decoded'))
    }
    image.onerror = () => finish('error')
    image.src = source
    if (image.complete) {
      if (image.naturalWidth > 0) image.onload()
      else image.onerror()
    }
  })

  const clearPendingDetailOpen = transaction => {
    if (!transaction || runtime.pendingDetailOpen !== transaction) return
    transaction.trigger.disabled = false
    transaction.trigger.removeAttribute('aria-busy')
    transaction.trigger.removeAttribute('data-detail-pending')
    runtime.pendingDetailOpen = null
  }

  const requestDetailOpen = (trigger, context = {}) => {
    const id = context.slug || getTriggerId(trigger)
    const panel = runtime.panels.get(id)
    const visual = panel?.querySelector('.championship-detail__visual-image')
    if (!trigger || runtime.state !== 'timeline' || !isKnownDetailId(id) || runtime.pendingDetailOpen) return

    const transaction = { trigger, id, context, root: runtime.root }
    runtime.pendingDetailOpen = transaction
    trigger.disabled = true
    trigger.setAttribute('aria-busy', 'true')
    trigger.setAttribute('data-detail-pending', 'true')

    prepareMvpVisual(visual?.currentSrc || visual?.src || '').then(() => {
      if (runtime.pendingDetailOpen !== transaction || runtime.root !== transaction.root || !transaction.root?.isConnected || runtime.state !== 'timeline') return
      clearPendingDetailOpen(transaction)
      const selectedTrigger = getDetailTrigger(runtime.root, id)
      if (selectedTrigger) openDetail(selectedTrigger, context)
    })
  }

  const selectDetail = id => {
    if (!isKnownDetailId(id)) return false
    const panel = runtime.panels.get(id)
    const hero = runtime.heroDetails.get(id)
    const cardSlot = panel.querySelector('.championship-detail__card-slot')
    if (!cardSlot) return false

    hideAllPanels()
    panel.hidden = false
    panel.classList.add('is-active')
    panel.setAttribute('aria-hidden', 'false')
    hero.classList.add('is-active')

    // requestDetailOpen prepares the selected MVP (decode/timeout) before showing its panel.
    // Promote the displayed DOM image to eager/high priority; other panels stay unchanged.
    const visual = panel.querySelector('.championship-detail__visual-image')
    if (visual) {
      visual.loading = 'eager'
      visual.fetchPriority = 'high'
    }

    runtime.detailId = id
    runtime.panel = panel
    runtime.heroDetail = hero
    runtime.matchViewport = panel.querySelector('.championship-detail__match-viewport')
    return true
  }

  const rememberOrigin = (trigger, context = {}) => {
    if (runtime.openContext) return
    takeOverScrollRestoration()
    const events = Array.from(runtime.root?.querySelectorAll('.championship-event') || [])
    const originEvent = trigger?.closest('.championship-event')
    const slug = context.slug || getTriggerId(trigger)
    const index = Number.isInteger(context.index) && context.index >= 0
      ? context.index
      : originEvent ? events.indexOf(originEvent) : -1
    runtime.openContext = Object.freeze({
      slug,
      index,
      card: trigger,
      timelineScrollY: Number.isFinite(context.timelineScrollY)
        ? context.timelineScrollY
        : getPageScrollY()
    })
    runtime.originCard = trigger
    runtime.originSlug = slug
    runtime.originIndex = index
  }

  const positionOriginCard = () => window.ChampionshipTimeline?.centerBySlug?.(runtime.openContext?.slug || runtime.originSlug) || false

  const positionMatchesAtLatest = () => {
    const viewport = runtime.matchViewport
    if (!viewport || viewport.scrollWidth <= viewport.clientWidth) return
    const previousBehavior = viewport.style.scrollBehavior
    const previousSnap = viewport.style.scrollSnapType
    viewport.style.scrollBehavior = 'auto'
    viewport.style.scrollSnapType = 'none'
    viewport.scrollLeft = Math.max(0, viewport.scrollWidth - viewport.clientWidth)
    void viewport.offsetWidth
    viewport.style.scrollSnapType = previousSnap
    viewport.style.scrollBehavior = previousBehavior
  }

  const resetSelection = () => {
    runtime.historyClosePending = false
    hideAllPanels()
    runtime.detailId = null
    runtime.panel = null
    runtime.matchViewport = null
    runtime.heroDetail = null
  }

  const restoreTimeline = ({ position = true } = {}) => {
    if (position) positionOriginCard()
    restoreTimelineScrollControls()
    restoreScrollRestoration()
    runtime.originCard?.setAttribute('aria-expanded', 'false')
    runtime.originCard?.closest('.championship-event')?.classList.remove('is-origin-hidden')
    runtime.originCard = null
    clearRootState()
    showDetailHero(false)
    resetSelection()
    runtime.originSlug = null
    runtime.originIndex = null
    runtime.openContext = null
    runtime.state = 'timeline'
  }

  const removeDetailHash = () => {
    if (!isKnownDetailId(getHashDetailId())) return
    const state = window.history.state && typeof window.history.state === 'object'
      ? { ...window.history.state }
      : {}
    delete state.championDetail
    state.url = new URL(`${window.location.pathname}${window.location.search}`, window.location.href).href
    state.title = document.title
    window.history.replaceState(state, document.title, `${window.location.pathname}${window.location.search}`)
  }

  const abortToTimeline = ({ clearHash = false } = {}) => {
    runtime.pageGeneration += 1
    clearAsyncWork()
    if (clearHash) removeDetailHash()
    restoreTimeline()
    window.ChampionshipTimeline?.replayEntry?.()
  }

  const destroy = () => {
    clearPendingDetailOpen(runtime.pendingDetailOpen)
    runtime.pageGeneration += 1
    clearAsyncWork()
    restoreTimeline({ position: false })
    runtime.lifecycle?.destroy()
    runtime.lifecycle = null
    runtime.root = null
    runtime.viewport = null
    runtime.timelineView = null
    runtime.panels = new Map()
    runtime.heroDetails = new Map()
    runtime.heroTimeline = null
    runtime.pagePath = ''
    runtime.pageSearch = ''
  }

  const setHistoryDetail = id => {
    const state = window.history.state && typeof window.history.state === 'object'
      ? { ...window.history.state }
      : {}
    const targetPath = `${window.location.pathname}${window.location.search}#${id}`
    const fallbackScrollPosition = [
      window.scrollX || document.documentElement.scrollLeft || 0,
      window.scrollY || document.documentElement.scrollTop || 0
    ]
    window.history.pushState({
      ...state,
      url: new URL(targetPath, window.location.href).href,
      title: document.title,
      uid: `pjax${Date.now()}_champion-detail`,
      scrollPos: Array.isArray(state.scrollPos) ? state.scrollPos : fallbackScrollPosition,
      championDetail: id,
      championDetailFromTimeline: true
    }, document.title, targetPath)
  }

  const revealAll = () => {
    runtime.root?.classList.add('is-detail-card-visible', 'is-detail-content-visible', 'is-detail-copy-visible', 'is-detail-surface-visible', 'is-detail-meta-visible', 'is-detail-body-visible', 'is-detail-matches-visible')
    showDetailHero(true)
  }

  const showDetailImmediately = (trigger, id, updateHistory = false, context = {}) => {
    if (!trigger || runtime.state !== 'timeline') return
    window.ChampionshipTimeline?.centerBySlug?.(id)
    trigger = getDetailTrigger(runtime.root, id)
    if (!trigger || !selectDetail(id)) return
    clearAsyncWork()
    runtime.pageGeneration += 1
    rememberOrigin(trigger, context)
    trigger.setAttribute('aria-expanded', 'true')
    clearRootState()
    runtime.root.classList.add('is-detail', 'is-detail-layout')
    runtime.root.dispatchEvent(new CustomEvent('championship:detail-opening'))
    revealAll()
    positionMatchesAtLatest()
    runtime.state = 'detail'
    if (updateHistory) setHistoryDetail(id)
  }

  const openDetail = (trigger, context = {}) => {
    const id = context.slug || getTriggerId(trigger)
    if (!trigger || runtime.state !== 'timeline') return
    if (prefersReducedMotion()) { showDetailImmediately(trigger, id, true, context); return }
    if (!selectDetail(id)) return
    clearAsyncWork()
    const generation = ++runtime.pageGeneration
    const sourceStyle = getComputedStyle(trigger)
    const source = trigger.getBoundingClientRect()
    rememberOrigin(trigger, context)
    trigger.setAttribute('aria-expanded', 'true')
    clearRootState()
    runtime.state = 'transitioning-to-detail'
    runtime.root.classList.add('is-detail-layout', 'is-detail-opening')
    runtime.root.setAttribute('aria-busy', 'true')
    runtime.root.dispatchEvent(new CustomEvent('championship:detail-opening'))
    setHistoryDetail(id)
    positionMatchesAtLatest()
    const target = runtime.panel.querySelector('.championship-detail__card-slot').getBoundingClientRect()
    // Both faces stay in the portrait aspect ratio. Only the outer position moves.
    const clone = document.createElement('div')
    clone.className = 'championship-detail__transition-card type-champions'
    // Carry source colors and text, but inherit live material tokens from the root.
    const materialAliases = new Set(['--glass-blur', '--site-glass-filter', '--capsule-surface-filter', '--gitalk-blur', '--moments-panel-blur'])
    for (const name of sourceStyle) {
      if (name.startsWith('--') && !name.startsWith('--champions-') && !name.startsWith('--carousel-') && !name.startsWith('--site-material-') && !materialAliases.has(name)) clone.style.setProperty(name, sourceStyle.getPropertyValue(name))
    }
    for (const name of ['--champions-panel-bg', '--champions-card-radius', '--champions-card-shadow', '--champions-gold', '--champions-major-title-color']) clone.style.setProperty(name, sourceStyle.getPropertyValue(name))
    for (const name of ['color', 'font-family', 'font-size', 'line-height']) clone.style.setProperty(name, sourceStyle.getPropertyValue(name))
    clone.setAttribute('aria-hidden', 'true')
    Object.assign(clone.style, { left: `${source.left}px`, top: `${source.top}px`, width: `${source.width}px`, height: `${source.height}px` })
    const inner = document.createElement('div')
    inner.className = 'championship-detail__flip-inner'
    const front = document.createElement('div')
    front.className = 'championship-detail__flip-face championship-detail__flip-face--front'
    const card = trigger.cloneNode(true)
    for (const name of ['border-color', 'border-radius', 'box-shadow', 'background-color', 'background-image', 'color']) card.style.setProperty(name, sourceStyle.getPropertyValue(name))
    const sourceCover = trigger.querySelector('.championship-card__cover')
    const clonedCover = card.querySelector('.championship-card__cover')
    if (sourceCover && clonedCover) clonedCover.style.filter = getComputedStyle(sourceCover).filter
    const sourceImage = sourceCover?.querySelector('img')
    if (sourceImage) card.querySelector('.championship-card__cover img').style.filter = getComputedStyle(sourceImage).filter
    card.removeAttribute('data-championship-detail'); card.removeAttribute('aria-expanded'); card.disabled = false
    front.appendChild(card)
    const back = document.createElement('div')
    back.className = 'championship-detail__flip-face championship-detail__flip-face--back'
    const portrait = runtime.panel.querySelector('.championship-detail__portrait').cloneNode(true)
    back.appendChild(portrait)
    inner.append(front, back); clone.appendChild(inner)
    clone.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'))
    document.body.appendChild(clone); runtime.transitionCard = clone
    trigger.closest('.championship-event')?.classList.add('is-origin-hidden')
    // One 3D surface carries both material and geometry; no screen-space blur proxy.
    const flip = inner.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }], { duration: 420, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' })
    let movement = null
    const finishOpening = () => {
      if (generation !== runtime.pageGeneration) return
      runtime.root?.classList.remove('is-detail-opening')
      runtime.root?.classList.add('is-detail')
      runtime.root?.removeAttribute('aria-busy')
      runtime.state = 'detail'
    }
    const revealLandedContent = () => {
      if (generation !== runtime.pageGeneration) return
      runtime.root?.classList.add('is-detail-surface-visible', 'is-detail-body-visible', 'is-detail-content-visible', 'is-detail-matches-visible')
      const copy = runtime.panel.querySelector('.championship-detail__copy')
      const content = runtime.panel.querySelector('.championship-detail__content')
      const matches = runtime.panel.querySelector('.championship-detail__matches')
      // Both regions start in the same style transaction after the portrait takes over.
      Promise.allSettled([copy, content, matches].filter(Boolean).flatMap(element => element.getAnimations().map(animation => animation.finished))).then(finishOpening)
    }
    const startMovement = () => {
      if (generation !== runtime.pageGeneration || clone !== runtime.transitionCard) return
      clone.dataset.phase = 'move'
      movement = clone.animate([
        { transform: 'translateX(0)' },
        { transform: `translateX(${target.left - source.left}px)` }
      ], { duration: 360, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' })
      movement.finished.then(() => {
        if (generation !== runtime.pageGeneration || clone !== runtime.transitionCard) return
        runtime.root?.classList.add('is-detail-card-visible')
        queueFrame(() => {
          if (generation !== runtime.pageGeneration) return
          clone.remove(); runtime.transitionCard = null
          revealLandedContent()
        })
      }).catch(() => {})
    }
    clone.dataset.phase = 'flip'
    flip.finished.then(startMovement).catch(() => {})
    getTransitionRuntime()?.addCleanup(() => { flip.cancel(); movement?.cancel(); clone.remove() })
    const step = (delay, className) => queueTimer(() => {
      if (generation !== runtime.pageGeneration) return
      runtime.root?.classList.add(className)
      if (className === 'is-detail-copy-visible') showDetailHero(true)
    }, delay)
    step(380, 'is-detail-copy-visible')
    step(460, 'is-detail-meta-visible')
  }

  const startReturnAnimation = generation => {
    if (generation !== runtime.pageGeneration) return
    restoreTimeline({ position: false })
    window.ChampionshipTimeline?.replayEntry?.()
  }

  const completeReturnPosition = (generation, callback) => {
    if (generation !== runtime.pageGeneration) return
    const completed = window.ChampionshipTimeline?.completeOriginRestore?.(() => {
      if (generation === runtime.pageGeneration) callback?.()
    })
    if (!completed) callback?.()
  }

  const prepareReturnPosition = (generation, callback) => {
    runtime.root?.classList.add('is-return-positioning', 'is-restoring-timeline-view')
    beginTimelineScrollRestore()
    let verticalComplete = false
    let horizontalComplete = false
    const finishPositioning = () => {
      if (generation !== runtime.pageGeneration) return
      if (!verticalComplete || !horizontalComplete) return
      runtime.root?.classList.remove('is-return-positioning')
      callback?.()
    }

    settleTimelineScrollRestore(generation, () => {
      verticalComplete = true
      finishPositioning()
    })

    const markHorizontalComplete = () => {
      horizontalComplete = true
      finishPositioning()
    }
    const restored = window.ChampionshipTimeline?.restoreBySlug?.(runtime.openContext?.slug, markHorizontalComplete)
    if (restored) return

    queueFrame(() => queueFrame(() => {
      if (generation !== runtime.pageGeneration) return
      positionOriginCard()
      markHorizontalComplete()
    }))
  }

  const closeDetail = animate => {
    if (!runtime.panel || runtime.state === 'timeline' || runtime.state === 'transitioning-to-timeline') return
    clearAsyncWork()
    const generation = ++runtime.pageGeneration
    runtime.state = 'transitioning-to-timeline'
    runtime.root?.classList.add('is-detail-closing', 'is-return-positioning', 'is-restoring-timeline-view')
    runtime.root?.setAttribute('aria-busy', 'true')
    prepareReturnPosition(generation, () => {
      completeReturnPosition(generation, () => {
        if (!animate || prefersReducedMotion()) restoreTimeline({ position: false })
        else queueTimer(() => startReturnAnimation(generation), 300)
      })
    })
  }

  const requestClose = () => {
    if (runtime.pendingDetailOpen) {
      clearPendingDetailOpen(runtime.pendingDetailOpen)
      return
    }
    if (runtime.historyClosePending || runtime.state === 'timeline' || runtime.state === 'transitioning-to-timeline') return
    const id = runtime.detailId
    if (window.location.hash === `#${id}` && window.history.state?.championDetail === id && window.history.state?.championDetailFromTimeline) {
      runtime.historyClosePending = true
      window.history.back()
      return
    }
    if (window.location.hash === `#${id}`) removeDetailHash()
    closeDetail(true)
  }

  const syncFromUrl = () => {
    const requestedId = getHashDetailId()
    const wantsDetail = isKnownDetailId(requestedId)
    if (wantsDetail && runtime.state === 'timeline') {
      showDetailImmediately(getDetailTrigger(runtime.root, requestedId), requestedId)
      return
    }
    if (wantsDetail && runtime.detailId !== requestedId) {
      abortToTimeline()
      showDetailImmediately(getDetailTrigger(runtime.root, requestedId), requestedId)
      return
    }
    if (wantsDetail && runtime.state === 'transitioning-to-timeline') {
      // Forward can revisit the same detail before Back finishes its close.
      // Invalidate both queued positioning work and the delayed timeline reveal.
      runtime.pageGeneration += 1
      clearAsyncWork()
      restoreTimelineScrollControls()
      runtime.historyClosePending = false
      clearRootState()
      runtime.root?.classList.add('is-detail', 'is-detail-layout')
      runtime.originCard?.setAttribute('aria-expanded', 'true')
      revealAll()
      runtime.state = 'detail'
      return
    }
    if (!wantsDetail && runtime.state === 'detail') closeDetail(true)
    else if (!wantsDetail && runtime.state === 'transitioning-to-detail') abortToTimeline()
  }

  const bindMatchTrack = viewport => {
    const drag = { pointerId: null, startX: 0, startScrollLeft: 0, isDragging: false }
    const resetDrag = () => {
      if (drag.pointerId !== null && viewport.hasPointerCapture?.(drag.pointerId)) viewport.releasePointerCapture(drag.pointerId)
      viewport.classList.remove('is-dragging')
      drag.pointerId = null
      drag.startX = 0
      drag.startScrollLeft = 0
      drag.isDragging = false
    }
    const scrollMatches = direction => {
      const firstCard = viewport.querySelector('.championship-match-card')
      const list = viewport.querySelector('.championship-detail__match-list')
      if (!firstCard || !list) return
      const gap = Number.parseFloat(getComputedStyle(list).columnGap) || MATCH_CARD_GAP_PX
      viewport.scrollTo({
        left: viewport.scrollLeft + direction * (firstCard.getBoundingClientRect().width + gap),
        behavior: prefersReducedMotion() ? 'auto' : 'smooth'
      })
    }
    addListener(viewport, 'pointerdown', event => {
      // Touch/pen keep the browser's native scrolling, inertia and vertical pan.
      if (event.pointerType !== 'mouse' || event.button !== 0) return
      drag.pointerId = event.pointerId
      drag.startX = event.clientX
      drag.startScrollLeft = viewport.scrollLeft
      drag.isDragging = false
    })
    addListener(viewport, 'pointermove', event => {
      if (drag.pointerId !== event.pointerId) return
      const delta = event.clientX - drag.startX
      if (!drag.isDragging && Math.abs(delta) < MATCH_DRAG_THRESHOLD_PX) return
      if (!drag.isDragging) {
        drag.isDragging = true
        viewport.classList.add('is-dragging')
        viewport.setPointerCapture?.(event.pointerId)
      }
      event.preventDefault()
      viewport.scrollLeft = drag.startScrollLeft - delta
    })
    addListener(viewport, 'pointerup', resetDrag)
    addListener(viewport, 'pointercancel', resetDrag)
    addListener(viewport, 'lostpointercapture', resetDrag)
    addListener(viewport, 'keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      scrollMatches(event.key === 'ArrowLeft' ? -1 : 1)
    })
  }

  const bindImageFallbacks = root => {
    root.querySelectorAll('.championship-detail img').forEach(image => {
      const team = image.closest('[data-match-team]')
      const fallback = team?.querySelector('[data-match-logo-fallback]')
      const showImage = () => {
        image.hidden = false
        fallback?.setAttribute('hidden', '')
        fallback?.setAttribute('aria-hidden', 'true')
      }
      const showFallback = () => {
        image.hidden = true
        if (team) {
          fallback?.removeAttribute('hidden')
          fallback?.setAttribute('aria-hidden', 'false')
        } else {
          image.closest('.championship-detail__visual-media')?.classList.add('is-image-failed')
        }
      }

      addListener(image, 'load', showImage)
      addListener(image, 'error', showFallback)
      if (image.complete) {
        if (image.naturalWidth > 0) showImage()
        else showFallback()
      }
    })
  }

  const initializeChampionDetailPage = () => {
    destroy()
    const root = document.querySelector('.champions-page')
    const timelineView = root?.querySelector('[data-champions-timeline-view]')
    const shell = root?.querySelector('.champions-timeline-shell')
    const viewport = shell?.querySelector('.champions-timeline__viewport')
    if (!root || !timelineView || !shell || !viewport) return false
    const lifecycle = window.SitePageRuntime?.create?.({ name: 'champions-detail' })
    if (!lifecycle) return false
    runtime.lifecycle = lifecycle
    if (!shell.classList.contains('is-ready')) {
      lifecycle.addListener(root, 'championship:timeline-ready', () => {
        if (!lifecycle.isDestroyed() && root.isConnected && document.querySelector('.champions-page') === root) initializeChampionDetailPage()
      }, { once: true })
      return true
    }

    const panels = new Map(Array.from(root.querySelectorAll('[data-championship-detail-panel]')).map(panel => [panel.getAttribute('data-championship-detail-panel'), panel]))
    const heroDetails = new Map(Array.from(root.querySelectorAll('[data-champions-hero-detail]')).map(hero => [hero.getAttribute('data-champions-hero-detail'), hero]))
    const validIds = new Set(Array.from(root.querySelectorAll('[data-championship-detail]')).map(trigger => getTriggerId(trigger)))
    for (const id of panels.keys()) {
      if (!validIds.has(id) || !heroDetails.has(id)) panels.delete(id)
    }
    if (!panels.size) {
      root.removeAttribute('data-champions-pending')
      destroy()
      return false
    }

    runtime.root = root
    runtime.viewport = viewport
    runtime.timelineView = timelineView
    runtime.panels = panels
    runtime.heroDetails = heroDetails
    runtime.heroTimeline = root.querySelector('[data-champions-hero-timeline]')
    runtime.pagePath = window.location.pathname
    runtime.pageSearch = window.location.search
    root.querySelectorAll('[data-championship-detail]').forEach(trigger => trigger.setAttribute('aria-expanded', 'false'))
    hideAllPanels()
    showDetailHero(false)

    addListener(root, 'championship:open-detail', event => {
      const trigger = event.detail?.card || event.detail?.trigger
      if (!trigger || !root.contains(trigger)) return
      requestDetailOpen(trigger, {
        slug: event.detail?.slug || getTriggerId(trigger),
        index: event.detail?.index
      })
    })

    const handleHistoryChange = event => {
      const samePage = window.location.pathname === runtime.pagePath && window.location.search === runtime.pageSearch
      if (!samePage) return
      const wantsDetail = isKnownDetailId(getHashDetailId())
      if (event.type === 'popstate' && (wantsDetail || runtime.state !== 'timeline')) event.stopImmediatePropagation()
      syncFromUrl()
    }

    addListener(window, 'popstate', handleHistoryChange, { capture: true })
    addListener(window, 'championship:history-popstate', syncFromUrl)
    addListener(window, 'hashchange', handleHistoryChange)
    addListener(document, 'keydown', event => {
      if (event.key === 'Escape') requestClose()
    })
    addListener(window, 'resize', () => {
      if (runtime.state.startsWith('transitioning')) abortToTimeline({ clearHash: true })
    })

    root.querySelectorAll('.championship-detail__match-viewport').forEach(matchViewport => bindMatchTrack(matchViewport))
    bindImageFallbacks(root)
    syncFromUrl()
    root.removeAttribute('data-champions-pending')
    return true
  }

  const shouldHandleHistory = event => {
    if (!runtime.root) return false
    const samePage = window.location.pathname === runtime.pagePath && window.location.search === runtime.pageSearch
    return samePage && (Boolean(event?.state?.championDetail) || runtime.state !== 'timeline')
  }

  window.ChampionDetail = { init: initializeChampionDetailPage, destroy, shouldHandleHistory }
  initializeChampionDetailPage()

  if (!window.championDetailLifecycleBound) {
    window.championDetailLifecycleBound = true
    document.addEventListener('pjax:send', destroy)
    document.addEventListener('pjax:error', destroy)
    window.addEventListener('pageshow', event => {
      if (!event.persisted || !document.querySelector('.champions-page')) return
      const hasDetailHash = isKnownDetailId(getHashDetailId())
      if (!hasDetailHash && runtime.root?.classList.contains('is-restoring-timeline-view')) {
        runtime.pageGeneration += 1
        clearAsyncWork()
        restoreTimeline()
      }
      if (!runtime.lifecycle) initializeChampionDetailPage()
    })
  }
})()
