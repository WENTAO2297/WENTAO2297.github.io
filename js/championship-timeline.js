(() => {
  'use strict'
  if (window.ChampionshipTimeline) { window.ChampionshipTimeline.init(); return }
  let lifecycle = null
  let selectBySlug = null
  let replayEntry = null
  const destroy = () => { lifecycle?.destroy(); lifecycle = null; selectBySlug = null; replayEntry = null }
  const init = () => {
    destroy()
    const root = document.querySelector('.champions-page')
    const shell = root?.querySelector('.champions-timeline-shell')
    const viewport = shell?.querySelector('.champions-timeline__viewport')
    const events = Array.from(shell?.querySelectorAll('.championship-event') || [])
    if (!viewport || !events.length) return false
    lifecycle = window.SitePageRuntime?.create?.({ name: 'champions-timeline' })
    if (!lifecycle) return false
    const pageLifecycle = lifecycle
    pageLifecycle.addListener(document, 'pjax:send', destroy, { once: true })
    const start = (animateEntry = true) => {
    const bind = (target, type, handler, options) => lifecycle.addListener(target, type, handler, options)
    const cards = events.map(event => event.querySelector('[data-championship-detail]'))
    const axis = shell.querySelector('[data-championship-axis]')
    const nodes = Array.from(shell.querySelectorAll('[data-championship-node]'))
    let current = events.length - 1
    let pointer = null
    let suppressClick = false
    let selectionFrame = null
    let position = current
    let velocity = 0
    let previousFrameTime = 0
    let entryTimer = null
    let suppressClickTimer = null
    let wheelTimer = null
    let wheelTotal = 0
    let wheelLatched = false
    let visibleLayers = 2
    const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const resetWheel = () => {
      if (wheelTimer) { clearTimeout(wheelTimer); lifecycle.removeTimer(wheelTimer) }
      wheelTimer = null; wheelTotal = 0; wheelLatched = false
    }
    const geometry = () => {
      const width = viewport.clientWidth
      const cardWidth = events[0].offsetWidth
      visibleLayers = width < 980 ? 1 : 2
      const preferred = width >= 980 ? 244 : width >= 650 ? 200 : 145
      const step = Math.min(preferred, (width / 2 - cardWidth * (1 - visibleLayers * .1) / 2 - 12) / visibleLayers)
      viewport.style.setProperty('--carousel-step', `${Math.max(20, step)}px`)
    }
    const clearSuppressClickTimer = () => {
      if (suppressClickTimer) { clearTimeout(suppressClickTimer); lifecycle.removeTimer(suppressClickTimer); suppressClickTimer = null }
    }
    const resetPointer = () => {
      clearSuppressClickTimer()
      if (pointer && viewport.hasPointerCapture?.(pointer.id)) viewport.releasePointerCapture(pointer.id)
      pointer = null
      suppressClick = false
      viewport.classList.remove('is-dragging')
    }
    lifecycle.addCleanup(() => {
      resetPointer(); resetWheel()
      events.forEach(event => event.classList.remove('is-card-entering', 'is-card-entering-play'))
      shell.classList.remove('is-carousel-moving', 'is-carousel-instant')
    })
    const locked = () => root.classList.contains('is-detail-layout') || !!shell.querySelector('[data-detail-pending]') || shell.classList.contains('is-list-entering')
    const stopSelection = () => {
      if (selectionFrame !== null) { cancelAnimationFrame(selectionFrame); lifecycle.removeFrame(selectionFrame); selectionFrame = null }
      previousFrameTime = 0
    }
    const renderPosition = () => {
      cards.forEach((card, index) => {
        const distance = index - position
        const depth = Math.abs(distance)
        const visible = depth <= visibleLayers + .98
        const event = events[index]
        const emphasis = depth < 1 ? 1 - depth * .28 : Math.max(0, .72 - (depth - 1) * .3)
        event.style.setProperty('--carousel-offset', distance)
        event.style.setProperty('--carousel-depth', depth)
        event.style.setProperty('--carousel-scale', 1 - Math.min(2, depth) * .1)
        event.style.setProperty('--champions-card-opacity', emphasis)
        event.style.setProperty('--carousel-presence', Math.min(1, Math.max(0, visibleLayers + 1 - depth)))
        event.style.zIndex = String(1000 - Math.round(depth * 100))
        event.classList.toggle('is-current', index === Math.round(position))
        event.classList.toggle('is-carousel-hidden', !visible)
        card.tabIndex = visible ? 0 : -1
        card.setAttribute('aria-label', `${index === current ? '查看详情' : '切换到'} ${card.querySelector('h3')?.textContent || ''}`)
        card.setAttribute('aria-current', index === current ? 'true' : 'false')
      })
      root.dataset.championshipPosition = String(position)
    }
    const animateSelection = now => {
      lifecycle.removeFrame(selectionFrame); selectionFrame = null
      const dt = previousFrameTime ? Math.min(.032, (now - previousFrameTime) / 1000) : 1 / 60
      previousFrameTime = now
      // A critically damped spring keeps both position and velocity when retargeted.
      const omega = 14, offset = position - current, term = velocity + omega * offset, decay = Math.exp(-omega * dt)
      position = current + (offset + term * dt) * decay
      velocity = (velocity - omega * term * dt) * decay
      if (position < 0 || position > events.length - 1) { position = Math.max(0, Math.min(events.length - 1, position)); velocity = 0 }
      if (Math.abs(position - current) < .001 && Math.abs(velocity) < .02) {
        position = current; velocity = 0; previousFrameTime = 0
        renderPosition(); shell.classList.remove('is-carousel-moving')
        return
      }
      renderPosition()
      selectionFrame = lifecycle.addFrame(requestAnimationFrame(animateSelection))
    }
    lifecycle.addCleanup(stopSelection)
    const select = (index, immediate = false) => {
      const target = Math.max(0, Math.min(events.length - 1, index))
      if (!immediate && target === current) return
      current = target
      if (immediate || reduced()) {
        stopSelection(); position = current; velocity = 0
        shell.classList.add('is-carousel-instant'); renderPosition()
        shell.classList.remove('is-carousel-moving')
      } else {
        shell.classList.add('is-carousel-moving')
        if (selectionFrame === null) selectionFrame = lifecycle.addFrame(requestAnimationFrame(animateSelection))
      }
      root.dataset.championshipSelected = cards[current].dataset.championshipDetail
      nodes.forEach(node => {
        const selected = node.dataset.championshipNode === cards[current].dataset.championshipDetail
        node.classList.toggle('is-selected', selected)
        node.setAttribute('aria-current', selected ? 'true' : 'false')
        const date = node.querySelector('time')
        if (date) date.textContent = selected ? date.dataset.axisDateFull : date.dataset.axisDateShort
      })
      const selectedNode = nodes.find(node => node.classList.contains('is-selected'))
      if (axis && selectedNode) {
        const axisRect = axis.getBoundingClientRect()
        const nodeRect = selectedNode.getBoundingClientRect()
        axis.scrollTo({
          left: axis.scrollLeft + nodeRect.left - axisRect.left - (axis.clientWidth - nodeRect.width) / 2,
          behavior: immediate || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        })
      }
      if (immediate || reduced()) {
        void shell.offsetWidth
        shell.classList.remove('is-carousel-instant')
      }
    }
    selectBySlug = slug => {
      const index = cards.findIndex(card => card.dataset.championshipDetail === slug)
      if (index < 0) return false
      select(index, true)
      return true
    }
    bind(viewport, 'click', event => {
      if (suppressClick) { suppressClick = false; event.preventDefault(); return }
      if (locked()) return
      const card = event.target.closest('[data-championship-detail]')
      const index = cards.indexOf(card)
      if (index < 0) return
      if (index !== current) { select(index); return }
      if (shell.classList.contains('is-carousel-moving')) return
      card.dispatchEvent(new CustomEvent('championship:open-detail', { bubbles: true, detail: { card, trigger: card, slug: card.dataset.championshipDetail, index } }))
    })
    nodes.forEach(node => bind(node, 'click', () => {
      if (locked()) return
      const index = cards.findIndex(card => card.dataset.championshipDetail === node.dataset.championshipNode)
      if (index >= 0) select(index)
    }))
    const handleDirection = event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || locked()) return
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      event.preventDefault(); select(current + (event.key === 'ArrowRight' ? 1 : -1))
    }
    bind(viewport, 'keydown', handleDirection)
    if (axis) bind(axis, 'keydown', handleDirection)
    bind(viewport, 'pointerdown', event => {
      if (locked() || (event.pointerType === 'mouse' && event.button !== 0)) return
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false }
    })
    bind(viewport, 'dragstart', event => event.preventDefault())
    bind(viewport, 'pointermove', event => {
      if (!pointer || pointer.id !== event.pointerId) return
      const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        pointer.dragged = true; viewport.setPointerCapture?.(event.pointerId)
        viewport.classList.add('is-dragging')
      }
    })
    const endDrag = event => {
      if (!pointer || pointer.id !== event.pointerId) return
      if (pointer.dragged) {
        clearSuppressClickTimer()
        suppressClick = true
        const dx = event.clientX - pointer.x
        if (Math.abs(dx) > 35) select(current + (dx < 0 ? 1 : -1))
        suppressClickTimer = lifecycle.addTimer(setTimeout(() => { suppressClickTimer = null; suppressClick = false }, 450))
      }
      viewport.classList.remove('is-dragging')
      if (viewport.hasPointerCapture?.(event.pointerId)) viewport.releasePointerCapture(event.pointerId)
      pointer = null
    }
    bind(viewport, 'pointerup', endDrag)
    bind(viewport, 'pointercancel', resetPointer)
    bind(viewport, 'wheel', event => {
      const horizontal = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX
      if (Math.abs(horizontal) <= Math.abs(event.shiftKey ? 0 : event.deltaY) * 1.15 || !horizontal || locked()) return
      event.preventDefault()
      const factor = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1
      if (!wheelLatched) {
        if (wheelTotal && Math.sign(wheelTotal) !== Math.sign(horizontal)) wheelTotal = 0
        wheelTotal += horizontal * factor
        if (Math.abs(wheelTotal) >= 45) { select(current + Math.sign(wheelTotal)); wheelLatched = true }
      }
      if (wheelTimer) { clearTimeout(wheelTimer); lifecycle.removeTimer(wheelTimer) }
      wheelTimer = lifecycle.addTimer(setTimeout(resetWheel, 180))
    }, { passive: false })
    const finishEntry = () => {
      events.forEach(event => event.classList.remove('is-card-entering', 'is-card-entering-play'))
      shell.classList.remove('is-list-entering')
      if (entryTimer) { clearTimeout(entryTimer); lifecycle.removeTimer(entryTimer); entryTimer = null }
    }
    replayEntry = () => {
      finishEntry(); resetPointer(); resetWheel()
      if (reduced() || root.classList.contains('is-detail-layout')) return
      shell.classList.add('is-list-entering')
      const visible = events.filter(event => !event.classList.contains('is-carousel-hidden'))
      visible.forEach((event, index) => { event.style.setProperty('--card-entry-delay', `${index * 115}ms`); event.classList.add('is-card-entering') })
      void viewport.offsetWidth
      visible.forEach(event => event.classList.add('is-card-entering-play'))
      entryTimer = lifecycle.addTimer(setTimeout(finishEntry, 550 + (visible.length - 1) * 115 + 30))
    }
    lifecycle.addCleanup(finishEntry)
    bind(window, 'resize', () => { finishEntry(); resetPointer(); resetWheel(); geometry(); select(current, true) })
    bind(window, 'hashchange', () => { resetPointer(); resetWheel() })
    bind(root, 'championship:detail-opening', () => { finishEntry(); resetPointer(); resetWheel() })
    cards.forEach(card => {
      const image = card.querySelector('img')
      if (!image) return
      const fallback = () => { image.hidden = true; card.querySelector('.championship-card__placeholder')?.removeAttribute('hidden') }
      bind(image, 'error', fallback)
      if (image.complete && !image.naturalWidth) fallback()
    })
    geometry()
    selectBySlug(location.hash.slice(1) || root.dataset.championshipSelected || root.dataset.championshipLatest) || select(0, true)
    shell.classList.remove('is-initializing'); shell.classList.add('is-ready'); shell.setAttribute('aria-busy', 'false')
    if (!location.hash) {
      if (animateEntry) replayEntry()
      root.removeAttribute('data-champions-pending')
    } else {
      const pendingFallback = pageLifecycle.addTimer(setTimeout(() => {
        if (!pageLifecycle.isDestroyed() && root.isConnected) root.removeAttribute('data-champions-pending')
      }, 1500))
      pageLifecycle.addCleanup(() => clearTimeout(pendingFallback))
    }
    root.dispatchEvent(new CustomEvent('championship:timeline-ready'))
    return true
    }
    const stylesheet = root.parentElement.querySelector('link[href*="/css/pages/champions.css"]')
    let styleFailed = false
    if (stylesheet) pageLifecycle.addListener(stylesheet, 'error', () => { styleFailed = true }, { once: true })
    const deadline = performance.now() + 4000
    let readinessFrame = null
    const waitUntilReady = () => {
      pageLifecycle.removeFrame(readinessFrame)
      if (pageLifecycle.isDestroyed() || lifecycle !== pageLifecycle || !root.isConnected || document.querySelector('.champions-page') !== root) return
      const pageClasses = document.documentElement.classList
      const outerHidden = pageClasses.contains('pjax-content-preparing') || pageClasses.contains('pjax-content-leaving')
      const styleReady = !stylesheet || Boolean(stylesheet.sheet)
      if (styleReady && !outerHidden && viewport.clientWidth > 0 && events[0].offsetWidth > 0) {
        start()
        return
      }
      if (styleFailed || performance.now() >= deadline) {
        // A missing stylesheet must not leave the server-rendered content hidden.
        if (styleReady) start(false)
        else root.removeAttribute('data-champions-pending')
        return
      }
      readinessFrame = pageLifecycle.addFrame(requestAnimationFrame(waitUntilReady))
    }
    waitUntilReady()
    return true
  }
  window.ChampionshipTimeline = {
    init, destroy, replayEntry: () => replayEntry?.(),
    centerBySlug: slug => selectBySlug?.(slug) || false,
    restoreBySlug: (slug, callback) => { if (!selectBySlug?.(slug)) return false; callback?.(); return true },
    completeOriginRestore: callback => { callback?.(); return true }
  }
  init()
  document.addEventListener('pjax:error', destroy)
  window.addEventListener('pageshow', event => { if (event.persisted && !lifecycle) init() })
})()
