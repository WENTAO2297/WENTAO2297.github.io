(() => {
  'use strict'

  const root = document.documentElement
  const controlledBodyClasses = ['site-video-body', 'home-dashboard-body']
  const stylesheetTimeout = 900
  const siteVideoIdleDelayMs = 1200
  const slowNavigationRevealMs = 750
  const memorableMomentsDetailNavigationClass = 'is-memorable-moments-detail-navigation'
  const memorableMomentsRestoreClass = 'is-restoring-memorable-moments'
  let navigationGeneration = 0
  let siteVideoStartTimer = null
  let outgoingContent = null
  let slowNavigationTimer = null

  const releaseOutgoingContent = () => {
    if (slowNavigationTimer !== null) window.clearTimeout(slowNavigationTimer)
    slowNavigationTimer = null
    if (!outgoingContent) return
    const { element, opacity, priority, inert, busy } = outgoingContent
    if (opacity) element.style.setProperty('opacity', opacity, priority)
    else element.style.removeProperty('opacity')
    element.inert = inert
    if (busy === null) element.removeAttribute('aria-busy')
    else element.setAttribute('aria-busy', busy)
    outgoingContent = null
  }

  const holdOutgoingContent = generation => {
    const element = document.getElementById('content-inner')
    if (!element) return
    outgoingContent = {
      element,
      opacity: element.style.getPropertyValue('opacity'),
      priority: element.style.getPropertyPriority('opacity'),
      inert: element.inert,
      busy: element.getAttribute('aria-busy')
    }
    element.inert = true
    element.setAttribute('aria-busy', 'true')
    slowNavigationTimer = window.setTimeout(() => {
      slowNavigationTimer = null
      if (generation !== navigationGeneration || element !== document.getElementById('content-inner')) return
      // Keep the usual fast exit. On a slow connection, leave the outgoing page
      // readable while the persistent navigation remains available to change course.
      if (root.classList.contains('pjax-content-leaving')) element.style.setProperty('opacity', '1')
    }, slowNavigationRevealMs)
  }

  const clearMemorableMomentsNavigationState = () => {
    root.classList.remove(memorableMomentsDetailNavigationClass)
  }

  const shouldPreserveMemorableMomentsShell = () => {
    const detailNavigation = root.classList.contains(memorableMomentsDetailNavigationClass)
    const detailReturn = root.classList.contains(memorableMomentsRestoreClass)
      && Boolean(document.querySelector('.memorable-moment-detail'))
    return (detailNavigation || detailReturn) && Boolean(
      document.querySelector('.memorable-moments') || document.querySelector('.memorable-moment-detail')
    )
  }

  const isMemorableMomentsRestore = content => Boolean(
    root.classList.contains(memorableMomentsRestoreClass)
      && content?.querySelector('.memorable-moments')
  )

  const getSiteVideoElements = () => ({
    container: document.querySelector('.site-video-background'),
    media: document.querySelector('.site-video-background__media')
  })

  const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const playSiteVideo = media => {
    if (!media || document.visibilityState === 'hidden' || prefersReducedMotion()) return
    const playPromise = media.play?.()
    playPromise?.catch?.(() => {})
  }

  const scheduleSiteVideoPlayback = media => {
    if (!media || media.dataset.siteVideoStarted === 'true' || siteVideoStartTimer !== null) return
    siteVideoStartTimer = window.setTimeout(() => {
      siteVideoStartTimer = null
      if (document.visibilityState === 'hidden' || prefersReducedMotion()) return
      media.dataset.siteVideoStarted = 'true'
      playSiteVideo(media)
    }, siteVideoIdleDelayMs)
  }

  const bindSiteVideoMedia = (container, media) => {
    if (!container || !media || media.dataset.siteVideoBound === 'true') return

    media.dataset.siteVideoBound = 'true'
    const revealVideo = () => {
      container.classList.add('is-video-ready')
      container.classList.remove('is-video-failed')
    }
    media.addEventListener('playing', revealVideo)
    media.addEventListener('canplay', () => {
      if (!media.paused) revealVideo()
    })
    media.addEventListener('error', () => {
      container.classList.remove('is-video-ready')
      container.classList.add('is-video-failed')
    })

    if (media.readyState >= 3 && !media.paused) revealVideo()
  }

  const syncSiteVideoPlayback = () => {
    const { container, media } = getSiteVideoElements()
    if (!container || !media) return

    bindSiteVideoMedia(container, media)

    const reducedMotion = prefersReducedMotion()
    container.classList.toggle('is-reduced-motion', reducedMotion)

    if (reducedMotion || document.visibilityState === 'hidden') media.pause()
    else if (media.dataset.siteVideoStarted === 'true') playSiteVideo(media)
    else scheduleSiteVideoPlayback(media)
  }

  const normalizePath = (path) => {
    const normalized = path.replace(/\/index\.html$/, '/').replace(/\/+$/, '')
    return normalized || '/'
  }

  const isCurrentNavigation = (link, currentPath) => {
    const linkUrl = new URL(link.href, window.location.href)
    if (linkUrl.origin !== window.location.origin) return false
    const linkPath = normalizePath(linkUrl.pathname)
    if (linkPath === '/') return currentPath === '/'
    return currentPath === linkPath || currentPath.startsWith(`${linkPath}/`)
  }

  const updateNavigation = () => {
    const currentPath = normalizePath(window.location.pathname)
    document.querySelectorAll('#nav a.site-page, #sidebar-menus a.site-page').forEach(link => {
      let active = false

      try {
        active = isCurrentNavigation(link, currentPath)
      } catch (error) {
        active = false
      }

      link.classList.toggle('active', active)
      if (active) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    })
    document.querySelectorAll('#nav .menus_item, #sidebar-menus .menus_item').forEach(item => {
      item.querySelector(':scope > .group')?.classList.toggle('active', Boolean(item.querySelector('a.active')))
    })
  }

  const waitForContentStyles = content => {
    const stylesheets = content
      ? Array.from(content.querySelectorAll('link[rel="stylesheet"]'))
      : []

    if (!stylesheets.length) return Promise.resolve([])
    if (window.SitePageRuntime?.waitForStylesheets) {
      return window.SitePageRuntime.waitForStylesheets(stylesheets, { timeoutMs: stylesheetTimeout })
    }
    return Promise.resolve([])
  }

  const revealPreparedContent = async generation => {
    const content = document.getElementById('content-inner')
    await waitForContentStyles(content)
    if (generation !== navigationGeneration || content !== document.getElementById('content-inner')) return

    window.requestAnimationFrame(() => {
      if (generation !== navigationGeneration || content !== document.getElementById('content-inner')) return
      root.classList.remove('pjax-content-preparing', 'pjax-content-leaving')
    })
  }

  const syncPersistentShell = () => {
    const content = document.getElementById('content-inner')
    const bodyWrap = document.getElementById('body-wrap')
    const header = document.getElementById('page-header')
    const headerState = document.getElementById('pjax-page-header')

    if (content) {
      const nextBodyClasses = new Set((content.dataset.bodyClass || '').split(/\s+/).filter(Boolean))
      controlledBodyClasses.forEach(className => {
        document.body.classList.toggle(className, nextBodyClasses.has(className))
      })

      if (bodyWrap) bodyWrap.className = content.dataset.bodyWrapClass || ''
    }

    if (header && headerState) {
      header.className = headerState.dataset.headerClass || ''
      const headerStyle = headerState.dataset.headerStyle || ''
      if (headerStyle) header.setAttribute('style', headerStyle)
      else header.removeAttribute('style')

      const pageTitle = document.querySelector('#nav .nav-page-title')
      if (pageTitle) {
        const isPost = headerState.dataset.pageType === 'post'
        pageTitle.classList.toggle('is-hidden', !isPost)
        const title = pageTitle.querySelector('.site-name:first-child')
        if (title) title.textContent = headerState.dataset.pageTitle || document.title
      }
    }

    updateNavigation()
  }

  window.syncPersistentShell = syncPersistentShell
  syncPersistentShell()
  syncSiteVideoPlayback()

  document.addEventListener('pjax:send', () => {
    // Navbar/Header stay mounted as the persistent App Shell during PJAX navigation.
    releaseOutgoingContent()
    navigationGeneration += 1
    root.classList.add('app-shell-persistent')
    root.classList.remove('pjax-content-preparing')
    if (shouldPreserveMemorableMomentsShell()) root.classList.remove('pjax-content-leaving')
    else root.classList.add('pjax-content-leaving')
    holdOutgoingContent(navigationGeneration)
    window.closeHomeDashboardSearchResults?.()
  })

  document.addEventListener('pjax:complete', event => {
    if (!window.SitePjaxNavigation?.isCurrentRequest?.(event)) return
    releaseOutgoingContent()
    // Butterfly syncs the persistent shell first; content stays gated until its local CSS is ready.
    const content = document.getElementById('content-inner')
    if (isMemorableMomentsRestore(content)) {
      root.classList.remove('pjax-content-preparing', 'pjax-content-leaving')
      clearMemorableMomentsNavigationState()
      return
    }
    root.classList.add('pjax-content-preparing')
    clearMemorableMomentsNavigationState()
    revealPreparedContent(navigationGeneration)
  })

  document.addEventListener('pjax:error', event => {
    if (!window.SitePjaxNavigation?.isCurrentRequest?.(event)) return
    releaseOutgoingContent()
    navigationGeneration += 1
    root.classList.remove('pjax-content-preparing', 'pjax-content-leaving')
    clearMemorableMomentsNavigationState()
  })

  document.addEventListener('visibilitychange', syncSiteVideoPlayback)
  window.addEventListener('pageshow', syncSiteVideoPlayback)
  window.addEventListener('pagehide', () => {
    releaseOutgoingContent()
    navigationGeneration += 1
    root.classList.remove('pjax-content-preparing', 'pjax-content-leaving')
    clearMemorableMomentsNavigationState()
    window.SitePjaxNavigation?.cancelPendingRequest?.()
    getSiteVideoElements().media?.pause?.()
  })
  const motionPreference = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  if (motionPreference?.addEventListener) motionPreference.addEventListener('change', syncSiteVideoPlayback)
  else motionPreference?.addListener?.(syncSiteVideoPlayback)
})()
