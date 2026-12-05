(() => {
  'use strict'
  if (window.SiteNavProfile) return
  const nav = document.querySelector('#page-header #nav')
  const panel = nav?.querySelector('#nav-profile')
  const trigger = nav?.querySelector('.nav-site-title')
  if (!panel || !trigger) return

  let closeTimer = null
  let ticker = null
  let touchPointer = false
  let progressFrame = 0
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const weeks = [...panel.querySelectorAll('.nav-profile__week')]
  const heatmap = panel.querySelector('.nav-profile__heatmap')
  const monthLabels = [...panel.querySelectorAll('.nav-profile__months span')]
  let usagePromise = null
  let lastUsageAttempt = 0
  let latestUsageTime = 0
  let pendingUsage = null
  let activeWeek = null
  const tooltip = document.createElement('div')
  const tooltipDate = document.createElement('span')
  const tooltipUsage = document.createElement('strong')
  tooltip.id = 'nav-profile-usage-tooltip'
  tooltip.className = 'nav-profile__tooltip'
  tooltip.setAttribute('role', 'tooltip')
  tooltip.setAttribute('aria-hidden', 'true')
  tooltip.append(tooltipDate, tooltipUsage)
  panel.append(tooltip)
  heatmap?.setAttribute('role', 'group')
  const hideUsageTooltip = () => {
    activeWeek?.removeAttribute('aria-describedby')
    activeWeek = null
    tooltip.classList.remove('is-visible')
    tooltip.setAttribute('aria-hidden', 'true')
  }
  const showUsageTooltip = cell => {
    if (!isOpen()) return
    activeWeek?.removeAttribute('aria-describedby')
    activeWeek = cell
    tooltipDate.textContent = cell.dataset.tipDate || 'Codex Token用量'
    tooltipUsage.textContent = cell.dataset.tipUsage || '正在加载…'
    cell.setAttribute('aria-describedby', tooltip.id)
    const box = panel.getBoundingClientRect()
    const target = cell.getBoundingClientRect()
    const left = target.left - box.left - panel.clientLeft + target.width / 2 - tooltip.offsetWidth / 2
    const above = target.top - box.top - panel.clientTop + panel.scrollTop - tooltip.offsetHeight - 7
    const below = target.bottom - box.top - panel.clientTop + panel.scrollTop + 7
    tooltip.style.left = `${Math.max(8, Math.min(left, panel.clientWidth - tooltip.offsetWidth - 8))}px`
    tooltip.style.top = `${Math.max(panel.scrollTop + 8, Math.min(above >= panel.scrollTop + 8 ? above : below, panel.scrollTop + panel.clientHeight - tooltip.offsetHeight - 8))}px`
    tooltip.classList.add('is-visible')
    tooltip.setAttribute('aria-hidden', 'false')
  }
  weeks.forEach((cell, index) => {
    cell.removeAttribute('title')
    cell.dataset.level = '0'
    cell.setAttribute('role', 'img')
    cell.tabIndex = index === weeks.length - 1 ? 0 : -1
    cell.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') showUsageTooltip(cell) })
    cell.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'touch' && document.activeElement !== cell) hideUsageTooltip()
    })
    cell.addEventListener('focus', () => {
      weeks.forEach(item => { item.tabIndex = item === cell ? 0 : -1 })
      showUsageTooltip(cell)
    })
    cell.addEventListener('blur', () => { if (!cell.matches(':hover')) hideUsageTooltip() })
    cell.addEventListener('pointerdown', event => { if (event.pointerType === 'touch') showUsageTooltip(cell) })
    cell.addEventListener('keydown', event => {
      const offset = { ArrowLeft: -4, ArrowRight: 4, ArrowUp: -1, ArrowDown: 1 }[event.key]
      if (offset === undefined) return
      event.preventDefault()
      weeks[Math.max(0, Math.min(weeks.length - 1, index + offset))].focus({ preventScroll: true })
    })
  })
  const usageDate = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
  })
  const dateLabel = date => date.slice(5).replace('-', '.')
  const formatTokens = tokens => {
    const [divisor, suffix] = tokens >= 100000000 ? [100000000, '亿'] : tokens >= 10000 ? [10000, '万'] : [1, '']
    return `${Number((tokens / divisor).toFixed(2))}${suffix}`
  }
  const validUsage = data => data?.version === 1 && data.scope === 'local-codex' &&
    data.timeZone === 'Asia/Shanghai' && data.weekStartsOn === 'monday' &&
    Number.isFinite(Date.parse(data.generatedAt)) && Array.isArray(data.weeks) && data.weeks.length === 48 &&
    data.weeks.every((item, index) => {
      const date = new Date(item.start)
      return /^\d{4}-\d{2}-\d{2}$/.test(item.start) && Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === item.start && date.getUTCDay() === 1 &&
        Number.isSafeInteger(item.tokens) && item.tokens >= 0 &&
        (!index || date.getTime() - Date.parse(data.weeks[index - 1].start) === 7 * 86400000)
    })
  const paintUsage = data => {
    if (Date.parse(data.generatedAt) < latestUsageTime) return
    if (progressFrame) {
      if (!pendingUsage || Date.parse(data.generatedAt) >= Date.parse(pendingUsage.generatedAt)) pendingUsage = data
      return
    }
    latestUsageTime = Date.parse(data.generatedAt)
    const peak = Math.max(...data.weeks.map(item => item.tokens))
    const updated = usageDate.format(new Date(data.generatedAt))
    const now = new Date(Date.now() + 8 * 3600000)
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - (now.getUTCDay() + 6) % 7 * 86400000).toISOString().slice(0, 10)
    data.weeks.forEach((item, index) => {
      const cell = weeks[index]
      const end = new Date(Date.parse(item.start) + 6 * 86400000).toISOString().slice(0, 10)
      const current = item.start === monday
      const unavailable = !data.coverageStart || end < data.coverageStart
      const level = item.tokens && peak ? Math.min(4, Math.ceil(Math.sqrt(item.tokens / peak) * 4)) : 0
      cell.dataset.level = String(level)
      cell.dataset.weekStart = item.start
      cell.dataset.tokens = String(item.tokens)
      cell.toggleAttribute('data-current-week', current)
      cell.dataset.tipDate = `${current ? '本周 · ' : ''}${dateLabel(item.start)} — ${dateLabel(end)}`
      cell.dataset.tipUsage = `Codex 用量 · ${unavailable ? '暂无本地记录' : `${formatTokens(item.tokens)} Token`}`
      cell.setAttribute('aria-label', `${item.start.replaceAll('-', '.')} — ${dateLabel(end)}，Codex ${unavailable ? '暂无本地用量记录' : `${item.tokens.toLocaleString('zh-CN')} 个 Token`}，同步于${updated}`)
    })
    monthLabels.forEach((label, index) => {
      const first = data.weeks[index * 4].start
      const last = data.weeks[index * 4 + 3].start
      label.textContent = String(Number(last.slice(5, 7)))
      label.title = `${first}–${new Date(Date.parse(last) + 6 * 86400000).toISOString().slice(0, 10)}`
    })
    heatmap?.setAttribute('aria-label', `Codex 最近48周 Token用量，颜色越深用量越多。本机记录，同步于${updated}`)
    if (heatmap) heatmap.dataset.usageState = 'ready'
    if (activeWeek) showUsageTooltip(activeWeek)
  }
  const flushUsage = () => {
    if (!pendingUsage) return
    const data = pendingUsage
    pendingUsage = null
    paintUsage(data)
  }
  const loadUsage = () => {
    if (usagePromise || Date.now() - lastUsageAttempt < 60000) return usagePromise
    lastUsageAttempt = Date.now()
    usagePromise = (async () => {
      const snapshotUrl = panel.dataset.usageUrl || new URL('data/codex-usage.json', trigger.href).href
      for (const url of [panel.dataset.usageApi, snapshotUrl].filter(Boolean)) {
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 5000)
        try {
          const response = await fetch(url, { cache: 'no-store', credentials: 'omit', signal: controller.signal })
          if (!response.ok) continue
          const data = await response.json()
          if (!validUsage(data)) continue
          paintUsage(data)
          return
        } catch { /* Keep the last successful snapshot when temporarily offline. */ }
        finally { clearTimeout(timeout) }
      }
      if (!latestUsageTime) {
        if (heatmap) {
          heatmap.dataset.usageState = 'unavailable'
          heatmap.setAttribute('aria-label', 'Codex Token用量暂不可用')
        }
        weeks.forEach(cell => { cell.dataset.tipUsage = '用量暂不可用，稍后重试' })
        if (activeWeek) showUsageTooltip(activeWeek)
      }
    })().finally(() => { usagePromise = null })
    return usagePromise
  }
  // The grid flows down four rows before advancing to the next column.
  const weekDelays = weeks.map((week, index) => 60 + Math.floor(index / 4) * 30 + index % 4 * 16)
  const isOpen = () => trigger.getAttribute('aria-expanded') === 'true'
  const yearFlip = panel.querySelector('.nav-profile__year')
  const reminder = () => yearFlip?.querySelector('.nav-profile__year-back')?.textContent || ''
  let flipTouch = false
  const updateFlipLabel = () => {
    if (!yearFlip) return
    const flipped = yearFlip.classList.contains('is-flipped')
    const percent = panel.querySelector('[data-profile-percent="year"]')?.textContent || '0%'
    yearFlip.setAttribute('aria-label', flipped ? `${reminder()} 点击返回年进度` : `今年已过 ${percent}，翻转查看时间提醒`)
  }
  const setFlipped = flipped => {
    if (!yearFlip) return
    yearFlip.classList.toggle('is-flipped', flipped)
    yearFlip.setAttribute('aria-pressed', String(flipped))
    yearFlip.querySelector('.nav-profile__year-front')?.setAttribute('aria-hidden', String(flipped))
    yearFlip.querySelector('.nav-profile__year-back')?.setAttribute('aria-hidden', String(!flipped))
    updateFlipLabel()
  }
  if (yearFlip) {
    yearFlip.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') setFlipped(true) })
    yearFlip.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') setFlipped(false) })
    yearFlip.addEventListener('pointerdown', event => { flipTouch = event.pointerType === 'touch' })
    yearFlip.addEventListener('click', event => {
      if (event.detail === 0 || flipTouch || matchMedia('(hover: none)').matches) setFlipped(!yearFlip.classList.contains('is-flipped'))
    })
    yearFlip.addEventListener('blur', () => { if (!yearFlip.matches(':hover')) setFlipped(false) })
  }
  const progressFields = ['year'].map(key => ({
    label: panel.querySelector(`[data-profile-percent="${key}"]`),
    bar: panel.querySelector(`[data-profile-progress="${key}"]`)
  }))
  const paintProgress = values => progressFields.forEach((field, index) => {
    if (field.label) field.label.textContent = `${Math.floor(values[index])}%`
    if (field.bar) field.bar.value = values[index]
    updateFlipLabel()
  })
  const clearHeatmap = () => weeks.forEach(week => week.style.removeProperty('opacity'))
  const stopReveal = () => {
    cancelAnimationFrame(progressFrame)
    progressFrame = 0
    clearHeatmap()
    flushUsage()
  }
  const loadReveal = values => {
    stopReveal()
    if (reducedMotion.matches) { paintProgress(values); return }
    paintProgress([0])
    weeks.forEach(week => { week.style.opacity = '0' })
    const duration = 700
    const ease = fraction => fraction * fraction * (3 - 2 * fraction)
    const fractionAt = (elapsed, delay) => Math.min(1, Math.max(0, (elapsed - delay) / (duration - delay)))
    let started = null
    const step = time => {
      if (!isOpen()) { stopReveal(); return }
      if (started === null) started = time
      const elapsed = Math.round(time - started)
      const finished = elapsed >= duration
      // One frame clock and one endpoint keep the grid and progress in sync.
      // Opacity alone preserves the fractional grid positions throughout.
      paintProgress(values.map(value => value * ease(fractionAt(elapsed, 60))))
      weeks.forEach((week, index) => {
        week.style.opacity = String(ease(fractionAt(elapsed, weekDelays[index])))
      })
      if (finished) clearHeatmap()
      progressFrame = finished ? 0 : requestAnimationFrame(step)
      if (finished) flushUsage()
    }
    progressFrame = requestAnimationFrame(step)
  }
  const fields = [...panel.querySelectorAll('[data-profile-time]')]
  const start = new Date(panel.dataset.start)
  // Calendar arithmetic in the owner's timezone, independent of a visitor's timezone.
  const shanghaiOffset = 8 * 60 * 60 * 1000
  const shiftedStart = new Date(start.getTime() + shanghaiOffset)
  const addMonths = count => {
    const date = new Date(shiftedStart)
    const day = date.getUTCDate()
    date.setUTCDate(1)
    date.setUTCMonth(date.getUTCMonth() + count)
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
    date.setUTCDate(Math.min(day, lastDay))
    return date
  }
  const updateTime = (animateProgress = false) => {
    const now = new Date(Date.now() + shanghaiOffset)
    if (Number.isFinite(start.getTime())) {
      let months = Math.max(0, (now.getUTCFullYear() - shiftedStart.getUTCFullYear()) * 12 + now.getUTCMonth() - shiftedStart.getUTCMonth())
      if (months > 0 && addMonths(months) > now) months--
      const seconds = Math.max(0, Math.floor((now - addMonths(months)) / 1000))
      const values = [Math.floor(months / 12), months % 12, Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
      fields.forEach((field, index) => { field.textContent = String(values[index]).padStart(2, '0') })
    }
    const year = now.getUTCFullYear()
    panel.querySelector('[data-profile-year]').textContent = String(year)
    const from = Date.UTC(year, 0, 1)
    const to = Date.UTC(year + 1, 0, 1)
    const values = [(now.getTime() - from) / (to - from) * 100]
    if (animateProgress) loadReveal(values)
    else if (!progressFrame) paintProgress(values)
  }
  reducedMotion.addEventListener('change', event => {
    if (!event.matches) return
    stopReveal()
    if (isOpen()) updateTime()
  })

  const stopClock = () => { clearInterval(ticker); ticker = null }
  const tick = () => { updateTime(); loadUsage() }
  const cancelClose = () => { clearTimeout(closeTimer); closeTimer = null }
  const close = (restoreFocus = false) => {
    hideUsageTooltip()
    cancelClose()
    stopClock()
    stopReveal()
    window.SiteNavSurfaceMotion?.setOpen?.(panel, false)
    trigger.setAttribute('aria-expanded', 'false')
    nav.classList.remove('capsule-profile-open')
    if (restoreFocus) trigger.focus({ preventScroll: true })
  }
  const open = () => {
    cancelClose()
    if (isOpen()) return
    // Notify navigation surfaces without emitting a synthetic pointerdown that cancels scroll restoration.
    document.dispatchEvent(new CustomEvent('site:nav-surface-open', { detail: { source: 'profile' } }))
    setFlipped(false)
    window.SiteNavSurfaceMotion?.setOpen?.(panel, true)
    trigger.setAttribute('aria-expanded', 'true')
    nav.classList.add('capsule-profile-open')
    nav.classList.remove('capsule-scroll-hidden')
    // Local time and the entrance never wait for the usage network request.
    // paintUsage queues incoming colors until this same reveal has finished.
    updateTime(true)
    loadUsage()
    stopClock()
    ticker = setInterval(tick, 1000)
  }
  const scheduleClose = () => {
    cancelClose()
    closeTimer = setTimeout(() => {
      if (!panel.matches(':hover') && !trigger.matches(':hover') && !panel.contains(document.activeElement) && document.activeElement !== trigger) close()
    }, 220)
  }
  for (const element of [trigger, panel]) {
    element.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') { cancelClose(); open() } })
    element.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') scheduleClose() })
    element.addEventListener('focusout', scheduleClose)
  }
  trigger.addEventListener('pointerdown', event => { if (event.isTrusted) touchPointer = event.pointerType === 'touch' })
  trigger.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    // On touch the portrait opens the card; the adjacent signature is the home link.
    if ((touchPointer || matchMedia('(hover: none)').matches) && event.target.matches('.nav-signature img')) {
      event.preventDefault()
      event.stopPropagation()
      isOpen() ? close() : open()
    } else if (isOpen()) {
      close()
    }
  }, true)
  trigger.addEventListener('keydown', event => {
    if (!['ArrowDown', ' '].includes(event.key)) return
    event.preventDefault()
    open()
    panel.focus({ preventScroll: true })
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen()) close(panel.contains(document.activeElement))
  })
  document.addEventListener('pointerdown', event => {
    if (!heatmap.contains(event.target)) hideUsageTooltip()
    if (!panel.contains(event.target) && !trigger.contains(event.target)) close()
  })
  nav.querySelector('#menus')?.addEventListener('pointerenter', () => close())
  nav.querySelector('.capsule-tools')?.addEventListener('focusin', () => close())
  nav.querySelector('#menus')?.addEventListener('focusin', () => close())
  document.addEventListener('pjax:send', () => close())
  document.addEventListener('visibilitychange', () => {
    hideUsageTooltip()
    stopClock()
    stopReveal()
    if (isOpen() && !document.hidden) { tick(); ticker = setInterval(tick, 1000) }
  })
  window.addEventListener('pagehide', () => close())
  window.SiteNavProfile = Object.freeze({ close })
  // Warm the tiny snapshot before hovering without blocking the panel entrance.
  loadUsage()
})()
