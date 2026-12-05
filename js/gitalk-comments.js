(() => {
  if (window.BlogGitalk) {
    window.BlogGitalk.init()
    return
  }

  const state = {
    container: null,
    pageId: '',
    generation: 0,
    errorObserver: null,
    retryDraft: null,
    draftCleanup: null
  }

  const normalizePathname = value => {
    let pathname = value || '/'

    try {
      pathname = new URL(pathname, window.location.origin).pathname
      pathname = decodeURIComponent(pathname)
    } catch (_) {
      // Keep the original path when malformed escape sequences cannot be decoded.
    }

    pathname = pathname.normalize('NFC').replace(/\\+/g, '/').replace(/\/{2,}/g, '/')
    pathname = pathname.replace(/\/index\.html$/i, '/')
    if (!pathname.startsWith('/')) pathname = `/${pathname}`
    if (pathname !== '/') pathname = `${pathname.replace(/\/+$/, '')}/`
    return pathname
  }

  const fnv1a = (value, seed) => {
    let hash = seed >>> 0
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index)
      hash = Math.imul(hash, 0x01000193)
    }
    return (hash >>> 0).toString(16).padStart(8, '0')
  }

  const createPageId = pathname => {
    const normalized = normalizePathname(pathname)
    return `gitalk-${fnv1a(normalized, 0x811c9dc5)}${fnv1a(normalized, 0x9e3779b9)}`
  }

  const isPlaceholder = value => !value || value.startsWith('REPLACE_WITH_') || value.includes('example.workers.dev')

  const parseBoolean = value => value === true || value === 'true'

  const installGitHubBasicAuthGuard = (clientID, clientSecret, owner, repo) => {
    if (window.blogGitalkGitHubBasicAuthGuard || clientSecret !== 'server-side-secret') return

    const githubRequests = new WeakSet()
    const basicPlaceholder = `Basic ${window.btoa(`${clientID}:${clientSecret}`)}`
    const issuePath = `/repos/${owner}/${repo}/issues`
    const nativeOpen = window.XMLHttpRequest.prototype.open
    const nativeSetRequestHeader = window.XMLHttpRequest.prototype.setRequestHeader

    window.XMLHttpRequest.prototype.open = function (method, url, ...rest) {
      try {
        const requestUrl = new URL(String(url), window.location.href)
        if (
          requestUrl.origin === 'https://api.github.com' &&
          (requestUrl.pathname === issuePath || requestUrl.pathname.startsWith(`${issuePath}/`))
        ) {
          githubRequests.add(this)
        }
      } catch (_) {
        // Let XMLHttpRequest handle malformed URLs normally.
      }

      return nativeOpen.call(this, method, url, ...rest)
    }

    window.XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
      if (githubRequests.has(this) && name.toLowerCase() === 'authorization' && value === basicPlaceholder) {
        let accessToken = ''
        try {
          accessToken = window.localStorage.getItem('GT_ACCESS_TOKEN') || ''
        } catch {
          accessToken = ''
        }
        if (!accessToken) return
        return nativeSetRequestHeader.call(this, name, `token ${accessToken}`)
      }
      return nativeSetRequestHeader.call(this, name, value)
    }

    window.blogGitalkGitHubBasicAuthGuard = true
  }

  // Astro can replace a pending head element with a new one bearing the same ID.
  const resourceLoads = new WeakMap()
  const resourceTimeout = 12000

  const loadResource = (url, id, kind) => {
    if (!url) return Promise.resolve()
    const isScript = kind === 'script'
    const existing = document.getElementById(id)
    if (resourceLoads.has(existing)) return resourceLoads.get(existing)
    const ready = isScript
      ? typeof window.Gitalk === 'function'
      : existing && (existing.sheet || existing.dataset.gitalkResourceLoaded === 'true')
    if (ready) return Promise.resolve()
    // Private loader IDs can only be reused after a confirmed load. A failed
    // or abandoned node has no future load event for another init to await.
    existing?.remove()

    const element = document.createElement(isScript ? 'script' : 'link')
    element.id = id
    if (isScript) {
      element.src = url
      element.async = true
    } else {
      element.rel = 'stylesheet'
      element.href = url
    }

    const label = isScript ? '脚本' : '样式'
    let finish
    const promise = new Promise((resolve, reject) => {
      let settled = false
      let timer
      const loaded = () => {
        const error = isScript && typeof window.Gitalk !== 'function'
          ? new Error('评论脚本未提供 Gitalk 组件。')
          : null
        finish(error)
      }
      const failed = () => finish(new Error(`无法加载${label}：${url}`))
      finish = error => {
        if (settled) return
        settled = true
        window.clearTimeout(timer)
        element.removeEventListener('load', loaded)
        element.removeEventListener('error', failed)
        resourceLoads.delete(element)
        if (error) {
          element.remove()
          reject(error)
        } else {
          element.dataset.gitalkResourceLoaded = 'true'
          resolve()
        }
      }
      element.addEventListener('load', loaded)
      element.addEventListener('error', failed)
      timer = window.setTimeout(() => finish(new Error(`加载${label}超时：${url}`)), resourceTimeout)
    })
    resourceLoads.set(element, promise)
    try {
      document.head.appendChild(element)
    } catch (error) {
      finish(error)
    }
    return promise
  }

  const loadStyle = (href, id) => loadResource(href, id, 'style')
  const loadScript = (src, id) => loadResource(src, id, 'script')

  const addRetryButton = status => {
    if (status.querySelector(':scope > .gitalk-retry')) return
    const retry = document.createElement('button')
    retry.className = 'gitalk-retry'
    retry.type = 'button'
    retry.textContent = '重新加载'
    retry.setAttribute('aria-label', '重新加载评论')
    retry.setAttribute('aria-controls', 'gitalk-container')
    retry.addEventListener('click', () => {
      const container = retry.closest('#gitalk-container')
      if (container !== state.container || !container?.isConnected) return
      const textarea = container.querySelector('.gt-header-textarea')
      if (textarea) state.retryDraft = { pageId: state.pageId, value: textarea.value }
      retry.disabled = true
      delete container.dataset.gitalkInitialized
      init()
    })
    status.appendChild(retry)
  }

  const renderStatus = (container, message, type = 'pending') => {
    container.replaceChildren()
    const status = document.createElement('div')
    status.className = `gitalk-status gitalk-status-${type}`
    status.setAttribute('role', type === 'error' ? 'alert' : 'status')
    const text = document.createElement('span')
    text.className = 'gitalk-status-message'
    text.textContent = message
    status.appendChild(text)
    if (type === 'error') addRetryButton(status)
    container.appendChild(status)
  }

  // Normalize only Gitalk's top-level error text, never rendered comments.
  // Keep upstream text nodes inside a message span; the retry button survives.
  const observeFriendlyErrors = container => {
    const rateLimit = '评论暂时无法加载\nGitHub API 请求较频繁，请稍后再试。'
    const generic = '评论加载失败\n请稍后再试。'
    const normalize = () => {
      if (state.container !== container || !container.isConnected) return
      container.querySelectorAll('.gt-container > .gt-error, :scope > .gitalk-status-error').forEach(error => {
        let text = error.querySelector(':scope > .gitalk-status-message')
        const freshText = Array.from(error.childNodes).filter(node => node.nodeType === Node.TEXT_NODE)
        if (!text) {
          text = document.createElement('span')
          text.className = 'gitalk-status-message'
          error.prepend(text)
        }
        if (freshText.length) text.replaceChildren(...freshText)
        const raw = text.textContent.trim()
        const message = raw === rateLimit || raw === generic
          ? raw
          : /rate[\s_-]*limit|too many requests/i.test(raw) ? rateLimit : generic
        if (raw !== message) {
          if (text.childNodes.length === 1 && text.firstChild.nodeType === Node.TEXT_NODE) {
            text.firstChild.nodeValue = message
          } else {
            text.textContent = message
          }
        }
        addRetryButton(error)
        error.classList.add('gitalk-friendly-error')
        error.setAttribute('role', 'status')
        error.setAttribute('aria-live', 'polite')
      })
    }
    state.errorObserver = new MutationObserver(normalize)
    state.errorObserver.observe(container, { childList: true, subtree: true, characterData: true })
    normalize()
  }

  const getConfig = container => {
    const { dataset } = container
    return {
      clientID: dataset.gitalkClientId,
      clientSecret: dataset.gitalkClientSecret || 'server-side-secret',
      repo: dataset.gitalkRepo,
      owner: dataset.gitalkOwner,
      admin: (dataset.gitalkAdmin || '').split(',').map(value => value.trim()).filter(Boolean),
      proxy: dataset.gitalkProxy,
      language: dataset.gitalkLanguage || 'zh-CN',
      perPage: Number.parseInt(dataset.gitalkPerPage, 10) || 10,
      pagerDirection: dataset.gitalkPagerDirection || 'last',
      distractionFreeMode: parseBoolean(dataset.gitalkDistractionFree),
      createIssueManually: parseBoolean(dataset.gitalkCreateManually),
      labels: (dataset.gitalkLabels || '').split(',').map(value => value.trim()).filter(Boolean),
      siteUrl: (dataset.gitalkSiteUrl || '').replace(/\/+$/, ''),
      scriptUrl: dataset.gitalkJs,
      stylesheetUrl: dataset.gitalkCss,
      themeStylesheetUrl: dataset.gitalkThemeCss
    }
  }

  const isConfigured = config => {
    return ![
      config.clientID,
      config.repo,
      config.owner,
      config.admin[0],
      config.proxy
    ].some(isPlaceholder)
  }

  const getPageTitle = () => {
    const pageTitle = document.querySelector('#pjax-page-header')?.dataset.pageTitle
    return pageTitle || document.querySelector('meta[property="og:title"]')?.content || document.title
  }

  const getCanonicalUrl = (siteUrl, pathname) => {
    const base = siteUrl || window.location.origin
    return new URL(normalizePathname(pathname).replace(/^\//, ''), `${base}/`).href
  }

  const updateCommentCount = count => {
    const target = document.querySelector('#post-meta .gitalk-comment-count')
    if (target) target.textContent = count
  }

  // Gitalk 1.8.0 bundles Autosize 3.0.21 but exposes no unmount API.
  // Its public destroy event removes both the Window resize handler and Map
  // entry. A late GitHub response can still render into the detached root:
  // Autosize's bubbling resized event tears that assignment down as well.
  // This listener lives only on the old root, retaining no node in a registry.
  const destroyDetachedAutosize = event => {
    const textarea = event.target
    if (textarea instanceof HTMLTextAreaElement
      && textarea.classList.contains('gt-header-textarea') && !textarea.isConnected) {
      textarea.dispatchEvent(new Event('autosize:destroy'))
    }
  }

  const restoreRetryDraft = (container, pageId, generation) => {
    const draft = state.retryDraft
    if (!draft || draft.pageId !== pageId) return

    const release = () => {
      observer.disconnect()
      container.removeEventListener('beforeinput', edited, true)
      container.removeEventListener('input', edited, true)
      if (state.draftCleanup === release) state.draftCleanup = null
    }
    const discard = () => {
      release()
      if (state.retryDraft === draft) state.retryDraft = null
    }
    const edited = event => {
      if (event.target.classList?.contains('gt-header-textarea')) discard()
    }
    const restore = () => {
      if (state.generation !== generation || state.container !== container || state.pageId !== pageId
        || createPageId(window.location.pathname) !== pageId || !container.isConnected) {
        release()
        return
      }
      const textarea = container.querySelector('.gt-header-textarea')
      if (!textarea) return
      // A prefilled editor or an input event belongs to newer work. Never
      // replace it with the draft captured before this retry.
      if (textarea.value) { discard(); return }
      discard()
      textarea.value = draft.value
      // Gitalk 1.8.0's textarea onChange is normalized to input by its bundled
      // React compatibility layer. Notify it to restore comment state too.
      textarea.dispatchEvent(new Event('input', { bubbles: true }))
    }
    const observer = new MutationObserver(restore)
    state.draftCleanup = release
    container.addEventListener('beforeinput', edited, true)
    container.addEventListener('input', edited, true)
    observer.observe(container, { childList: true, subtree: true })
    restore()
  }

  const cleanup = ({ keepRetryDraft = false } = {}) => {
    state.generation += 1
    state.draftCleanup?.()
    if (!keepRetryDraft) state.retryDraft = null
    state.errorObserver?.disconnect()
    state.errorObserver = null
    if (state.container) {
      state.container.querySelectorAll('.gt-container').forEach(root => {
        root.addEventListener('autosize:resized', destroyDetachedAutosize)
      })
      state.container.querySelectorAll('.gt-header-textarea').forEach(textarea => {
        textarea.dispatchEvent(new Event('autosize:destroy'))
      })
      state.container.replaceChildren()
      delete state.container.dataset.gitalkInitialized
    }
    state.container = null
    state.pageId = ''
  }

  const init = async () => {
    const container = document.getElementById('gitalk-container')
    if (!container) {
      cleanup()
      return
    }

    const pathname = normalizePathname(window.location.pathname)
    const pageId = createPageId(pathname)
    if (state.container === container && state.pageId === pageId && container.dataset.gitalkInitialized) return

    cleanup({ keepRetryDraft: state.retryDraft?.pageId === pageId })
    state.container = container
    state.pageId = pageId
    container.dataset.gitalkPageId = pageId
    container.dataset.gitalkInitialized = 'pending'
    const generation = state.generation
    const config = getConfig(container)
    observeFriendlyErrors(container)

    try {
      renderStatus(container, '正在加载评论…')
      if (!isConfigured(config)) {
        await loadStyle(config.themeStylesheetUrl, 'blog-gitalk-theme')
        if (generation !== state.generation || !container.isConnected) return
        container.dataset.gitalkInitialized = 'true'
        renderStatus(container, '评论系统等待站长完成 GitHub OAuth 与服务端代理配置。')
        return
      }

      installGitHubBasicAuthGuard(config.clientID, config.clientSecret, config.owner, config.repo)

      await Promise.all([
        loadStyle(config.stylesheetUrl, 'gitalk-upstream-theme'),
        loadStyle(config.themeStylesheetUrl, 'blog-gitalk-theme'),
        loadScript(config.scriptUrl, 'gitalk-upstream-script')
      ])
      if (generation !== state.generation || !container.isConnected) return

      const canonicalUrl = getCanonicalUrl(config.siteUrl, pathname)
      const gitalk = new window.Gitalk({
        clientID: config.clientID,
        clientSecret: 'server-side-secret',
        repo: config.repo,
        owner: config.owner,
        admin: config.admin,
        proxy: config.proxy,
        language: config.language,
        perPage: config.perPage,
        pagerDirection: config.pagerDirection,
        distractionFreeMode: config.distractionFreeMode,
        createIssueManually: config.createIssueManually,
        labels: config.labels,
        id: pageId,
        title: getPageTitle(),
        body: `页面：${canonicalUrl}`,
        updateCountCallback: count => {
          // Gitalk can finish an old request after PJAX has changed articles.
          if (generation !== state.generation || state.container !== container
            || state.pageId !== pageId || !container.isConnected
            || createPageId(window.location.pathname) !== pageId) return
          updateCommentCount(count)
        }
      })

      container.replaceChildren()
      restoreRetryDraft(container, pageId, generation)
      gitalk.render(container)
      container.dataset.gitalkInitialized = 'true'
    } catch (error) {
      if (generation !== state.generation || !container.isConnected) return
      delete container.dataset.gitalkInitialized
      renderStatus(container, '评论组件加载失败，请稍后重试。', 'error')
      console.error('[Gitalk] initialization failed:', error)
    }
  }

  window.BlogGitalk = {
    init,
    cleanup,
    normalizePathname,
    createPageId
  }

  if (!window.blogGitalkPjaxBound) {
    window.blogGitalkPjaxBound = true
    document.addEventListener('astro:before-swap', cleanup)
    document.addEventListener('pjax:complete', init)
    document.addEventListener('pjax:error', cleanup)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true })
  } else {
    init()
  }
})()
