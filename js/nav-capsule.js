(() => {
  'use strict'

  if (window.SiteNavCapsule) {
    window.SiteNavCapsule.refresh()
    return
  }

  const root = document.documentElement
  const nav = document.querySelector('#page-header #nav')
  const menuSurface = nav?.querySelector('.capsule-menu-surface')
  const morphEnterThreshold = 68
  const morphExitThreshold = 40
  const hideThreshold = 150
  const colors = Object.freeze({
    pink: { accent: '#f3b6df', border: 'rgba(243, 182, 223, .8)', glow: 'rgba(243, 182, 223, .35)' },
    cyan: { accent: '#43dce9', border: 'rgba(67, 220, 233, .8)', glow: 'rgba(67, 220, 233, .34)' },
    violet: { accent: '#bc9cff', border: 'rgba(188, 156, 255, .82)', glow: 'rgba(188, 156, 255, .36)' },
    mint: { accent: '#83e6c4', border: 'rgba(131, 230, 196, .8)', glow: 'rgba(131, 230, 196, .34)' }
  })
  let indicatorFrame = 0
  let indicatorReadyFrame = 0
  let indicatorHideTimer = null
  let pendingIndicator = null
  let hoveredItem = null
  let navigatingItem = null
  let navigatingResetTimer = null
  let indicatorVisible = false
  let lastIndicatorLeft = null
  let lastIndicatorTop = null
  let lastIndicatorWidth = null
  let lastIndicatorHeight = null
  let scrollFrame = 0
  let lastScrollTop = 0
  let scrollTravel = 0
  let spotlightFrame = 0
  let latestSpotlightPoint = null
  let resizeFrame = 0
  const groupCloseTimers = new WeakMap()

  if (!nav) return

  const setStyleIfChanged = (element, name, value) => {
    if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value)
  }

  const setAccent = name => {
    const color = colors[name]
    if (!color) return
    nav.style.setProperty('--capsule-accent', color.accent)
    root.style.setProperty('--accent-color', color.accent)
    root.style.setProperty('--accent-border', color.border)
    root.style.setProperty('--accent-glow', color.glow)
    root.style.setProperty('--accent-soft-glow', color.glow)
    try { localStorage.setItem('site-capsule-accent', name) } catch {}
    nav.querySelectorAll('[data-capsule-accent]').forEach(swatch => {
      swatch.setAttribute('aria-pressed', String(swatch.dataset.capsuleAccent === name))
    })
  }

  const normalizeMaterial = value => value === 'transparent' ? 'transparent' : 'frosted'
  let materialFinishTimer = null
  const materialAnimationSupported = typeof CSS.registerProperty === 'function'
  const finishMaterialTransition = () => {
    window.clearTimeout(materialFinishTimer)
    materialFinishTimer = null
    root.classList.remove('site-material-transitioning')
  }
  root.addEventListener('transitionend', event => {
    if (event.target === root && event.propertyName === '--site-material-progress') finishMaterialTransition()
  })
  const syncMaterial = () => {
    const material = normalizeMaterial(root.dataset.siteMaterial)
    root.dataset.siteMaterial = material
    nav.querySelectorAll('[data-capsule-material]').forEach(button => {
      button.setAttribute('aria-pressed', String(material === 'transparent'))
      const stateEl = button.querySelector('[data-capsule-material-state]')
      if (stateEl) stateEl.textContent = material === 'transparent' ? '透明' : '磨砂'
    })
  }
  const setMaterial = (value, persist = true) => {
    const material = normalizeMaterial(value)
    if (material !== normalizeMaterial(root.dataset.siteMaterial)) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !materialAnimationSupported) {
        finishMaterialTransition()
        root.dataset.siteMaterial = material
      } else {
        window.clearTimeout(materialFinishTimer)
        root.classList.add('site-material-transitioning')
        const style = getComputedStyle(root)
        style.getPropertyValue('--site-material-progress')
        const duration = parseFloat(style.getPropertyValue('--site-material-duration')) || 350
        root.dataset.siteMaterial = material
        materialFinishTimer = window.setTimeout(finishMaterialTransition, duration + 80)
      }
    }
    syncMaterial()
    if (persist) {
      try { localStorage.setItem('site-material', material) } catch {}
    }
  }

  const getActiveMenuItem = () => menuSurface?.querySelector('.menus_items > .menus_item > .site-page.active') || null

  const placeIndicator = (target, hovering = false, animate = indicatorVisible) => {
    if (!menuSurface || !target || target.offsetParent === null) {
      if (indicatorReadyFrame) cancelAnimationFrame(indicatorReadyFrame)
      indicatorReadyFrame = 0
      menuSurface?.classList.remove('capsule-indicator-hovering', 'capsule-indicator-moving')
      menuSurface?.style.setProperty('--capsule-indicator-opacity', '0')
      indicatorVisible = false
      lastIndicatorLeft = null
      lastIndicatorTop = null
      lastIndicatorWidth = null
      lastIndicatorHeight = null
      return
    }
    const surface = menuSurface.getBoundingClientRect()
    const item = target.getBoundingClientRect()
    const left = Math.round((item.left - surface.left - menuSurface.clientLeft) * 2) / 2
    const top = Math.round((item.top - surface.top - menuSurface.clientTop) * 2) / 2
    const width = Math.round(item.width * 2) / 2
    const height = Math.round(item.height * 2) / 2

    if (!animate) {
      menuSurface.classList.remove('capsule-indicator-moving')
    } else if (!menuSurface.classList.contains('capsule-indicator-moving')) {
      menuSurface.classList.add('capsule-indicator-moving')
    }
    menuSurface.classList.toggle('capsule-indicator-hovering', hovering)
    if (left !== lastIndicatorLeft) {
      menuSurface.style.setProperty('--capsule-indicator-left', `${left}px`)
      lastIndicatorLeft = left
    }
    if (top !== lastIndicatorTop) {
      menuSurface.style.setProperty('--capsule-indicator-top', `${top}px`)
      lastIndicatorTop = top
    }
    if (width !== lastIndicatorWidth) {
      menuSurface.style.setProperty('--capsule-indicator-width', `${width}px`)
      lastIndicatorWidth = width
    }
    if (height !== lastIndicatorHeight) {
      menuSurface.style.setProperty('--capsule-indicator-height', `${height}px`)
      lastIndicatorHeight = height
    }
    if (!indicatorVisible) {
      menuSurface.style.setProperty('--capsule-indicator-opacity', '1')
      indicatorVisible = true
    }

    if (!animate) {
      if (indicatorReadyFrame) cancelAnimationFrame(indicatorReadyFrame)
      indicatorReadyFrame = requestAnimationFrame(() => {
        indicatorReadyFrame = 0
        if (indicatorVisible) menuSurface.classList.add('capsule-indicator-moving')
      })
    }
  }

  const queueIndicator = (target, hovering = false) => {
    pendingIndicator = { target, hovering }
    if (indicatorFrame) return
    indicatorFrame = requestAnimationFrame(() => {
      indicatorFrame = 0
      if (pendingIndicator) placeIndicator(pendingIndicator.target, pendingIndicator.hovering, indicatorVisible)
    })
  }

  const cancelIndicatorHide = () => {
    if (indicatorHideTimer !== null) window.clearTimeout(indicatorHideTimer)
    indicatorHideTimer = null
  }

  const restoreActiveIndicator = (animate = indicatorVisible) => {
    cancelIndicatorHide()
    if (indicatorFrame) cancelAnimationFrame(indicatorFrame)
    indicatorFrame = 0
    hoveredItem = null
    pendingIndicator = null
    if (navigatingItem?.isConnected) {
      placeIndicator(navigatingItem, false, animate)
      return
    }
    const active = getActiveMenuItem()
    if (active && active.offsetParent !== null) {
      placeIndicator(active, false, animate)
    } else {
      menuSurface?.classList.remove('capsule-indicator-hovering', 'capsule-indicator-moving')
      menuSurface?.style.setProperty('--capsule-indicator-opacity', '0')
      indicatorVisible = false
      lastIndicatorLeft = null
      lastIndicatorWidth = null
    }
  }

  const scheduleIndicatorRestore = delay => {
    if (navigatingItem) return
    cancelIndicatorHide()
    indicatorHideTimer = window.setTimeout(() => {
      indicatorHideTimer = null
      if (!navigatingItem) restoreActiveIndicator(true)
    }, delay)
  }

  const getScrollTop = () => window.pageYOffset || document.documentElement.scrollTop || 0

  const updateMorphedWidth = () => {
    nav.classList.toggle('hide-menu', window.innerWidth <= 1240)
  }

  const setMorphed = shouldMorph => {
    if (shouldMorph === nav.classList.contains('capsule-morphed')) return
    if (shouldMorph && nav.classList.contains('capsule-has-reading-context')) {
      window.SiteNavProfile?.close?.()
    }
    nav.classList.toggle('capsule-morphed', shouldMorph)
    alignDropdownPanels()
  }

  const updateScrollState = () => {
    const scrollTop = Math.max(0, getScrollTop())
    const direction = scrollTop - lastScrollTop
    const pinned = root.hasAttribute('data-paper-transition-dir')
      || root.classList.contains('mobile-toc-open')
      || nav.classList.contains('capsule-search-open')
      || nav.classList.contains('capsule-profile-open')
      || nav.matches(':hover')
      || Boolean(nav.querySelector('[data-nav-surface-state="closing"]'))
      || Boolean(menuSurface?.querySelector('.menus_item.is-open'))
      || Boolean(nav.querySelector(':focus-visible'))
      || nav.querySelector('[data-capsule-palette]')?.getAttribute('aria-expanded') === 'true'
      || nav.querySelector('[data-dock-music-toggle]')?.getAttribute('aria-expanded') === 'true'

    if (direction && Math.sign(direction) !== Math.sign(scrollTravel)) scrollTravel = 0
    scrollTravel += direction
    if (scrollTop <= hideThreshold || pinned) {
      nav.classList.remove('capsule-scroll-hidden')
      scrollTravel = 0
    } else if (scrollTravel < -10) {
      nav.classList.remove('capsule-scroll-hidden')
      scrollTravel = 0
    } else if (scrollTravel > 12 && scrollTop > hideThreshold) {
      nav.classList.add('capsule-scroll-hidden')
      clearSpotlight()
      scrollTravel = 0
    }

    if (scrollTop > morphEnterThreshold) setMorphed(true)
    else if (scrollTop < morphExitThreshold) setMorphed(false)
    lastScrollTop = scrollTop
  }

  const queueScrollUpdate = () => {
    if (scrollFrame) return
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0
      updateScrollState()
    })
  }

  const alignDropdownPanels = () => {
    const hosts = [...nav.querySelectorAll('.menus_item:has(> .menus_item_child), .capsule-palette, .capsule-music')].filter(host => {
      const panel = host.querySelector(':scope > .menus_item_child, :scope > .capsule-palette__options, :scope > .capsule-music__panel')
      return panel && !panel.hidden && ['open', 'closing'].includes(panel.dataset.navSurfaceState)
        && host.offsetParent !== null
    })
    if (!hosts.length) return
    const bottom = nav.getBoundingClientRect().bottom
    const positions = hosts.map(host => {
      const rect = host.getBoundingClientRect()
      return { host, top: bottom - rect.top - host.clientTop + 8, bridge: Math.max(0, bottom - rect.bottom) + 12 }
    })
    positions.forEach(({ host, top, bridge }) => {
      setStyleIfChanged(host, '--capsule-panel-top', `${top}px`)
      setStyleIfChanged(host, '--capsule-panel-bridge', `${bridge}px`)
    })
  }

  const syncIndicatorGeometry = (animate = false) => {
    const target = navigatingItem?.isConnected
      ? { target: navigatingItem, hovering: false }
      : pendingIndicator?.target?.isConnected
        ? pendingIndicator
        : (hoveredItem?.isConnected ? { target: hoveredItem, hovering: true } : { target: getActiveMenuItem(), hovering: false })
    if (target.target?.isConnected) placeIndicator(target.target, target.hovering, animate)
  }

  const queueResize = () => {
    if (resizeFrame) return
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0
      updateMorphedWidth()
      alignDropdownPanels()
      syncIndicatorGeometry(false)
    })
  }

  const isWithinSearch = target => Boolean(target instanceof Node && (
    nav.querySelector('#capsule-search-panel')?.contains(target)
    || nav.querySelector('#capsule-search-results')?.contains(target)
  ))

  const updateSpotlight = event => {
    const rect = nav.getBoundingClientRect()
    nav.style.setProperty('--capsule-spotlight-x', `${event.clientX - rect.left}px`)
    nav.style.setProperty('--capsule-spotlight-y', `${event.clientY - rect.top}px`)
    nav.classList.add('capsule-spotlight')
  }

  const queueSpotlightUpdate = event => {
    latestSpotlightPoint = { clientX: event.clientX, clientY: event.clientY }
    if (spotlightFrame) return
    spotlightFrame = requestAnimationFrame(() => {
      spotlightFrame = 0
      if (latestSpotlightPoint) updateSpotlight(latestSpotlightPoint)
    })
  }

  const clearSpotlight = () => {
    if (spotlightFrame) cancelAnimationFrame(spotlightFrame)
    spotlightFrame = 0
    latestSpotlightPoint = null
    nav.classList.remove('capsule-spotlight')
  }

  const closePalette = () => {
    const toggle = nav.querySelector('[data-capsule-palette]')
    const options = nav.querySelector('#capsule-palette-options')
    window.SiteNavSurfaceMotion?.setOpen?.(options, false)
    toggle?.setAttribute('aria-expanded', 'false')
  }

  const closeMusic = () => {
    const musicRoot = nav.querySelector('#dock-music-player')
    const toggle = nav.querySelector('[data-dock-music-toggle]')
    const panel = nav.querySelector('#dock-music-panel')
    if (!musicRoot || !panel) return
    musicRoot.classList.remove('is-open')
    window.SiteNavSurfaceMotion?.setOpen?.(panel, false)
    toggle?.setAttribute('aria-expanded', 'false')
  }

  const toggleMusicPanel = () => {
    const musicRoot = nav.querySelector('#dock-music-player')
    const toggle = nav.querySelector('[data-dock-music-toggle]')
    const panel = nav.querySelector('#dock-music-panel')
    if (!musicRoot || !toggle || !panel) return
    const open = toggle.getAttribute('aria-expanded') !== 'true'
    if (open) {
      nav.classList.remove('capsule-scroll-hidden')
      closeSearch()
      closePalette()
      closeGroups()
      window.SiteNavProfile?.close?.()
    }
    musicRoot.classList.toggle('is-open', open)
    window.SiteNavSurfaceMotion?.setOpen?.(panel, open)
    toggle.setAttribute('aria-expanded', String(open))
    if (open) alignDropdownPanels()
  }

  const toggleMusicPlay = () => {
    const musicRoot = nav.querySelector('#dock-music-player')
    if (!musicRoot) return
    const nextPlaying = musicRoot.dataset.playing !== 'true'
    musicRoot.dataset.playing = String(nextPlaying)
    musicRoot.querySelectorAll('[data-dock-music-play]').forEach(el => {
      el.setAttribute('aria-pressed', String(nextPlaying))
    })
    const status = musicRoot.querySelector('[data-dock-music-status]')
    const btnLabel = musicRoot.querySelector('[data-dock-music-btn-label]')
    if (status) status.textContent = nextPlaying ? '黑胶旋转中' : '待接入音源'
    if (btnLabel) btnLabel.textContent = nextPlaying ? '暂停' : '试转黑胶'
  }

  const closeSearch = (restoreFocus = false) => {
    const shell = nav.querySelector('#capsule-search-panel')
    if (!shell) return
    nav.classList.remove('capsule-search-open')
    const trigger = nav.querySelector('[data-capsule-search]')
    trigger?.setAttribute('aria-expanded', 'false')
    window.closeHomeDashboardSearchResults?.()
    if (restoreFocus) trigger?.focus({ preventScroll: true })
  }

  const setGroupOpen = (item, open) => {
    clearTimeout(groupCloseTimers.get(item))
    groupCloseTimers.delete(item)
    window.SiteNavSurfaceMotion?.setOpen?.(item.querySelector(':scope > .menus_item_child'), open)
    item.classList.toggle('is-open', open)
    const trigger = item.querySelector(':scope > .group')
    trigger?.classList.toggle('hide', !open)
    trigger?.setAttribute('aria-expanded', String(open))
    if (open) {
      nav.classList.remove('capsule-scroll-hidden')
      alignDropdownPanels()
    }
  }
  const closeGroups = except => {
    menuSurface?.querySelectorAll('.menus_item').forEach(item => {
      if (item !== except) setGroupOpen(item, false)
    })
  }

  const clearNavigatingLock = () => {
    navigatingItem = null
    if (navigatingResetTimer !== null) {
      window.clearTimeout(navigatingResetTimer)
      navigatingResetTimer = null
    }
  }

  const normalizeRoutePath = rawPath => String(rawPath || '').replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/'

  const refresh = () => {
    if (scrollFrame) cancelAnimationFrame(scrollFrame)
    scrollFrame = 0
    scrollTravel = 0
    clearNavigatingLock()
    lastScrollTop = getScrollTop()
    syncMaterial()
    updateMorphedWidth()
    alignDropdownPanels()
    restoreActiveIndicator(indicatorVisible)
    nav.classList.remove('capsule-scroll-hidden')
    updateScrollState()
  }

  if (nav.querySelector('.capsule-palette')) {
    let savedAccent = 'pink'
    try { savedAccent = localStorage.getItem('site-capsule-accent') || savedAccent } catch {}
    setAccent(savedAccent)
  }
  refresh()
  document.fonts?.ready?.then(() => {
    if (!hoveredItem && !navigatingItem) restoreActiveIndicator(false)
  })
  if (typeof ResizeObserver === 'function' && menuSurface) {
    new ResizeObserver(() => {
      if (!hoveredItem && !navigatingItem) restoreActiveIndicator(false)
    }).observe(menuSurface)
  }

  menuSurface?.addEventListener('pointerover', event => {
    if (navigatingItem) return
    const menuItem = event.target instanceof Element ? event.target.closest('.menus_items > .menus_item') : null
    const trigger = menuItem?.querySelector(':scope > .site-page')
    if (trigger) {
      cancelIndicatorHide()
      if (trigger !== hoveredItem || !menuSurface.classList.contains('capsule-indicator-hovering')) {
        hoveredItem = trigger
        queueIndicator(trigger, true)
      }
    }
  })
  menuSurface?.addEventListener('pointerleave', () => scheduleIndicatorRestore(90))
  menuSurface?.addEventListener('click', event => {
    const link = event.target instanceof Element ? event.target.closest('a.site-page[href]') : null
    if (!link || link.target === '_blank' || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    try {
      const targetUrl = new URL(link.href, window.location.href)
      if (targetUrl.origin !== window.location.origin) return
      if (normalizeRoutePath(targetUrl.pathname) === normalizeRoutePath(window.location.pathname)) return
    } catch {
      return
    }
    const topTrigger = link.closest('.menus_items > .menus_item')?.querySelector(':scope > .site-page')
    if (topTrigger) {
      cancelIndicatorHide()
      clearNavigatingLock()
      navigatingItem = topTrigger
      hoveredItem = null
      pendingIndicator = null
      placeIndicator(topTrigger, false, true)
      navigatingResetTimer = window.setTimeout(clearNavigatingLock, 1500)
    }
  })
  menuSurface?.addEventListener('focusin', event => {
    const item = event.target instanceof Element && event.target.closest('.menus_items > .menus_item > .site-page')
    if (item) {
      cancelIndicatorHide()
      hoveredItem = item
      queueIndicator(item, true)
    }
  })
  menuSurface?.addEventListener('focusout', () => requestAnimationFrame(() => {
    if (!menuSurface.contains(document.activeElement)) restoreActiveIndicator(true)
  }))

  nav.addEventListener('mousemove', queueSpotlightUpdate, { passive: true })
  nav.addEventListener('mouseleave', clearSpotlight)
  nav.addEventListener('transitionend', event => {
    if (event.target === nav && (event.propertyName === 'height' || event.propertyName === 'transform')) {
      alignDropdownPanels()
    }
  })
  window.addEventListener('scroll', queueScrollUpdate, { passive: true })
  window.addEventListener('resize', queueResize, { passive: true })

  // Observe ONLY menuSurface width changes (never #nav transitions or .capsule-tools)
  // so opening search/popovers or scrolling never cancels an active indicator glide.
  if (menuSurface) {
    let lastMenuWidth = menuSurface.offsetWidth
    const menuObserver = new ResizeObserver(() => {
      const nextWidth = menuSurface.offsetWidth
      if (Math.abs(nextWidth - lastMenuWidth) > 1) {
        lastMenuWidth = nextWidth
        syncIndicatorGeometry(false)
      }
    })
    menuObserver.observe(menuSurface)
  }
  document.fonts?.ready.then(() => syncIndicatorGeometry(false))

  nav.querySelector('#capsule-search-input')?.addEventListener('focus', () => {
    nav.classList.add('capsule-search-open')
    nav.classList.remove('capsule-scroll-hidden')
    nav.querySelector('[data-capsule-search]')?.setAttribute('aria-expanded', 'true')
    closePalette()
    closeMusic()
    closeGroups()
  })
  nav.querySelector('#capsule-search-panel')?.addEventListener('focusout', () => requestAnimationFrame(() => {
    if (!isWithinSearch(document.activeElement)) closeSearch()
  }))
  nav.querySelector('#capsule-search-results')?.addEventListener('focusout', () => requestAnimationFrame(() => {
    if (!isWithinSearch(document.activeElement)) closeSearch()
  }))
  menuSurface?.querySelectorAll('.menus_item:has(> .group)').forEach(item => {
    item.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return
      closeSearch()
      closePalette()
      closeMusic()
      closeGroups(item)
      setGroupOpen(item, true)
    })
    item.addEventListener('pointerleave', () => {
      clearTimeout(groupCloseTimers.get(item))
      groupCloseTimers.set(item, setTimeout(() => {
        if (!item.matches(':hover') && !item.contains(document.activeElement)) setGroupOpen(item, false)
      }, 240))
    })
    item.addEventListener('focusout', () => requestAnimationFrame(() => {
      if (!item.contains(document.activeElement)) setGroupOpen(item, false)
    }))
  })
  menuSurface?.addEventListener('keydown', event => {
    const group = event.target.closest('.group')
    if (!group || !['Enter', ' ', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    const item = group.parentElement
    const open = event.key === 'ArrowDown' || !item.classList.contains('is-open')
    closeGroups(item)
    setGroupOpen(item, open)
    if (event.key === 'ArrowDown') item.querySelector('.menus_item_child a')?.focus()
  })
  document.querySelector('#sidebar-menus')?.addEventListener('keydown', event => {
    if (event.target.matches('.group') && ['Enter', ' '].includes(event.key)) {
      event.preventDefault()
      event.target.click()
    }
  })
  document.querySelector('#sidebar-menus')?.addEventListener('click', event => {
    const group = event.target.closest('.group')
    if (group) queueMicrotask(() => group.setAttribute('aria-expanded', String(!group.classList.contains('hide'))))
  })

  nav.addEventListener('click', event => {
    const search = event.target.closest('[data-capsule-search]')
    if (search) {
      if (!nav.classList.contains('capsule-search-open')) event.preventDefault()
      nav.classList.add('capsule-search-open')
      nav.classList.remove('capsule-scroll-hidden')
      search.setAttribute('aria-expanded', 'true')
      closePalette()
      closeMusic()
      closeGroups()
      nav.querySelector('#capsule-search-input').focus({ preventScroll: true })
      return
    }

    const group = event.target.closest('.capsule-menu-surface .group')
    if (group) {
      const item = group.parentElement
      const open = !item.classList.contains('is-open')
      closeMusic()
      closePalette()
      closeGroups(item)
      setGroupOpen(item, open)
      return
    }

    const musicToggle = event.target.closest('[data-dock-music-toggle]')
    if (musicToggle) {
      toggleMusicPanel()
      return
    }

    const musicClose = event.target.closest('[data-dock-music-close]')
    if (musicClose) {
      closeMusic()
      nav.querySelector('[data-dock-music-toggle]')?.focus({ preventScroll: true })
      return
    }

    const musicPlay = event.target.closest('[data-dock-music-play]')
    if (musicPlay) {
      toggleMusicPlay()
      return
    }

    const palette = event.target.closest('[data-capsule-palette]')
    if (palette) {
      closeSearch()
      closeMusic()
      closeGroups()
      const options = nav.querySelector('#capsule-palette-options')
      const open = palette.getAttribute('aria-expanded') !== 'true'
      window.SiteNavSurfaceMotion?.setOpen?.(options, open)
      palette.setAttribute('aria-expanded', String(open))
      if (open) {
        nav.classList.remove('capsule-scroll-hidden')
        alignDropdownPanels()
      }
      return
    }

    const swatch = event.target.closest('[data-capsule-accent]')
    if (swatch) {
      setAccent(swatch.dataset.capsuleAccent)
      closePalette()
      nav.querySelector('[data-capsule-palette]')?.focus()
      return
    }

    const material = event.target.closest('[data-capsule-material]')
    if (material) {
      setMaterial(root.dataset.siteMaterial === 'transparent' ? 'frosted' : 'transparent')
      return
    }
  })

  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('.capsule-palette')) closePalette()
    if (!event.target.closest('.capsule-music')) closeMusic()
    if (!isWithinSearch(event.target)) closeSearch()
    if (!event.target.closest('.capsule-menu-surface')) closeGroups()
  })
  document.addEventListener('keydown', event => {
    const activeTarget = event.target instanceof HTMLElement ? event.target : null
    if (
      activeTarget?.matches('[data-dock-music-play][role="button"]')
      && (event.key === 'Enter' || event.key === ' ')
    ) {
      event.preventDefault()
      toggleMusicPlay()
      return
    }
    if (event.key !== 'Escape') return
    const palette = nav.querySelector('[data-capsule-palette]')
    const paletteWasOpen = palette?.getAttribute('aria-expanded') === 'true'
    closePalette()
    if (paletteWasOpen) {
      event.preventDefault()
      palette?.focus({ preventScroll: true })
    }
    const musicToggle = nav.querySelector('[data-dock-music-toggle]')
    const musicWasOpen = musicToggle?.getAttribute('aria-expanded') === 'true'
    closeMusic()
    if (musicWasOpen) {
      event.preventDefault()
      musicToggle?.focus({ preventScroll: true })
    }
    if (nav.classList.contains('capsule-search-open')) closeSearch(true)
    const openGroup = menuSurface?.querySelector('.menus_item.is-open')
    if (openGroup) { closeGroups(); openGroup.querySelector('.group')?.focus() }
  })
  document.addEventListener('site:nav-surface-open', event => {
    if (event.detail?.source !== 'profile') return
    closePalette()
    closeMusic()
    closeSearch()
    closeGroups()
  })
  document.addEventListener('pjax:send', () => {
    nav.classList.remove('capsule-scroll-hidden')
    finishMaterialTransition()
    cancelIndicatorHide()
    hoveredItem = null
    pendingIndicator = null
    closeSearch()
    closePalette()
    closeMusic()
    closeGroups()
    clearSpotlight()
  })
  document.addEventListener('astro:after-swap', updateScrollState)
  document.addEventListener('pjax:complete', refresh)
  document.addEventListener('pjax:error', refresh)
  window.addEventListener('pageshow', refresh)
  window.addEventListener('pagehide', finishMaterialTransition)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finishMaterialTransition()
  })
  window.addEventListener('storage', event => {
    if (event.key === 'site-material' || event.key === null) setMaterial(event.newValue, false)
  })
  window.SiteNavCapsule = Object.freeze({ refresh, updateMorphedWidth, restoreActiveIndicator })
})()
