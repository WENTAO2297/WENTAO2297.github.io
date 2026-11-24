(() => {
  if (window.initHomeDashboardSearch) {
    window.initHomeDashboardSearch()
    return
  }

  const loadSearchIndex = () => {
    if (window.homeSearchIndexPromise) return window.homeSearchIndexPromise

    // The theme declares GLOBAL_CONFIG with const, so it is not a window property.
    const searchConfig = typeof GLOBAL_CONFIG !== 'undefined' ? GLOBAL_CONFIG.localSearch : window.GLOBAL_CONFIG?.localSearch
    const searchPath = searchConfig?.path || '/search-index.json'
    const controller = new AbortController()
    let timeout
    const request = new Promise((resolve, reject) => {
      // A stalled response body must be bounded too. Explicit rejection also
      // releases the shared promise if an intermediary ignores cancellation.
      timeout = window.setTimeout(() => {
        controller.abort()
        reject(new Error('Search index request timed out'))
      }, 12000)
      fetch(searchPath, { signal: controller.signal })
        .then(response => {
          if (!response.ok) throw new Error(`Search index returned ${response.status}`)
          return response.json()
        })
        .then(entries => {
          if (!Array.isArray(entries)) throw new Error('Search index is not valid JSON array')
          return entries.map(entry => ({
            title: String(entry?.title || '').trim(),
            content: String(entry?.content || ''),
            description: String(entry?.description || ''),
            sectionLabel: String(entry?.sectionLabel || ''),
            url: String(entry?.url || '').trim()
          })).filter(entry => entry.title && entry.url)
        })
        .then(resolve, reject)
    })
      .catch(error => {
        if (window.homeSearchIndexPromise === request) window.homeSearchIndexPromise = null
        throw error
      })
      .finally(() => window.clearTimeout(timeout))

    window.homeSearchIndexPromise = request
    return request
  }

  const makeExcerpt = (content, keywords) => {
    if (!content) return '打开文章查看内容。'
    const normalizedContent = content.toLocaleLowerCase()
    const positions = keywords
      .map(keyword => normalizedContent.indexOf(keyword))
      .filter(position => position >= 0)
    const firstMatch = positions.length ? Math.min(...positions) : 0
    const start = Math.max(0, firstMatch - 30)
    const end = Math.min(content.length, firstMatch + 100)
    return `${start > 0 ? '…' : ''}${content.slice(start, end)}${end < content.length ? '…' : ''}`
  }

  const setResultsOpen = (container, input, isOpen) => {
    if (container.closest('#nav')) window.SiteNavSurfaceMotion?.setOpen?.(container, isOpen)
    else container.hidden = !isOpen
    container.classList.toggle('is-open', isOpen)
    container.setAttribute('aria-hidden', String(!isOpen))
    input.setAttribute('aria-expanded', String(isOpen))
  }

  const closeCurrentResults = () => {
    document.querySelectorAll('.dashboard-search__input').forEach(input => {
      const results = document.getElementById(input.getAttribute('aria-controls'))
      input.closest('form')?.dispatchEvent(new Event('search:close'))
      if (results) setResultsOpen(results, input, false)
    })
  }

  const renderResults = (container, input, entries, query) => {
    const status = container.querySelector('.dashboard-search-results__status')
    const list = container.querySelector('.dashboard-search-results__list')
    const keywords = query.toLocaleLowerCase().split(/\s+/).filter(Boolean)

    const results = entries.map(entry => {
      const title = entry.title.toLocaleLowerCase()
      const content = `${entry.description} ${entry.sectionLabel} ${entry.content}`.toLocaleLowerCase()
      const matchedKeywords = keywords.filter(keyword => title.includes(keyword) || content.includes(keyword))
      if (!matchedKeywords.length) return null

      return {
        ...entry,
        score: matchedKeywords.length * 10 + keywords.filter(keyword => title.includes(keyword)).length * 20
      }
    }).filter(Boolean).sort((left, right) => right.score - left.score).slice(0, 8)

    list.replaceChildren()
    status.textContent = results.length ? `找到 ${results.length} 条相关内容` : `没有找到与“${query}”相关的内容`

    results.forEach(result => {
      const item = document.createElement('li')
      const link = document.createElement('a')
      const title = document.createElement('span')
      const excerpt = document.createElement('p')

      item.className = 'dashboard-search-result'
      link.href = result.url
      title.className = 'dashboard-search-result__title'
      excerpt.className = 'dashboard-search-result__excerpt'
      title.textContent = result.title
      excerpt.textContent = makeExcerpt(result.description || result.content, keywords)
      link.append(title, excerpt)
      item.append(link)
      list.append(item)
    })

    window.pjax?.refresh(container)
    if (input) setResultsOpen(container, input, true)
  }

  const initHomeSearch = () => {
    document.querySelectorAll('.dashboard-search').forEach(initSearchForm)
  }

  const initSearchForm = form => {
    const input = form.querySelector('.dashboard-search__input')
    const results = input && document.getElementById(input.getAttribute('aria-controls'))
    if (!form || !input || !results || form.dataset.searchReady === 'true') return

    let requestId = 0
    let searchTimer = 0
    form.addEventListener('search:close', () => {
      clearTimeout(searchTimer)
      requestId++
    })
    form.dataset.searchReady = 'true'
    form.addEventListener('submit', event => {
      event.preventDefault()
      clearTimeout(searchTimer)
      const query = input.value.trim()
      const currentRequest = ++requestId

      if (!query) {
        setResultsOpen(results, input, false)
        return
      }

      setResultsOpen(results, input, true)
      results.querySelector('.dashboard-search-results__status').textContent = '正在搜索…'
      results.querySelector('.dashboard-search-results__list').replaceChildren()

      loadSearchIndex()
        .then(entries => {
          if (currentRequest !== requestId || !form.isConnected || input.value.trim() !== query || input.getAttribute('aria-expanded') !== 'true') return
          renderResults(results, input, entries, query)
        })
        .catch(() => {
          if (currentRequest !== requestId || !form.isConnected || input.getAttribute('aria-expanded') !== 'true') return
          results.querySelector('.dashboard-search-results__status').textContent = '搜索索引暂时不可用，请稍后再试。'
        })
    })

    const scheduleSearch = event => {
      requestId++
      clearTimeout(searchTimer)
      if (!input.value.trim()) {
        setResultsOpen(results, input, false)
        return
      }
      if (form.dataset.searchLive === 'true' && !event.isComposing) {
        searchTimer = setTimeout(() => form.requestSubmit(), 180)
      }
    }
    input.addEventListener('input', scheduleSearch)
    input.addEventListener('compositionend', scheduleSearch)

    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return
      event.preventDefault()
      form.requestSubmit()
    })
  }

  window.initHomeDashboardSearch = initHomeSearch
  window.closeHomeDashboardSearchResults = closeCurrentResults
  initHomeSearch()

  if (!window.homeDashboardSearchPjaxBound) {
    window.homeDashboardSearchPjaxBound = true
    window.addEventListener('pjax:complete', initHomeSearch)
    document.addEventListener('site:nav-surface-open', event => {
      if (event.detail?.source === 'profile') window.closeHomeDashboardSearchResults?.()
    })
    document.addEventListener('click', event => {
      document.querySelectorAll('.dashboard-search').forEach(form => {
        const searchShell = form.closest('.dashboard-search-shell, .notes-search-shell')
        if (!searchShell) return
        const input = form.querySelector('.dashboard-search__input')
        const results = input && document.getElementById(input.getAttribute('aria-controls'))
        if (!input || !results?.classList.contains('is-open')) return
        if (searchShell.contains(event.target) || results.contains(event.target)) return
        form.dispatchEvent(new Event('search:close'))
        setResultsOpen(results, input, false)
      })
    })
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') window.closeHomeDashboardSearchResults?.()
    })
  }
})()
