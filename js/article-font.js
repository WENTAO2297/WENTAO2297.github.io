(() => {
  'use strict'

  if (window.SiteArticleFont) {
    window.SiteArticleFont.init()
    return
  }

  const family = 'LXGW WenKai Screen'
  const fontStack = `'${family}', sans-serif`
  const property = '--site-reading-font'
  let instance = null

  // Keep pending font promises independent of the page DOM. FontFaceSet.load
  // cannot be aborted, but leaving a page must release the module's own wait.
  const bounded = (promise, signal) => new Promise(resolve => {
    let settled = false
    const finish = ok => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
      resolve(ok)
    }
    const abort = () => finish(false)
    const timer = setTimeout(abort, 12000)
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) { abort(); return }
    Promise.resolve(promise).then(() => finish(true), abort)
  })

  const waitForFontStylesheet = (link, signal) => {
    if (link.dataset?.fontLoadState === 'failed') return Promise.resolve(false)
    const wait = window.SitePageRuntime?.waitForStylesheet
      ? window.SitePageRuntime.waitForStylesheet(link, { timeoutMs: 4000, signal, checkMedia: true })
      : Promise.resolve(Boolean(link.sheet && link.media !== 'print'))
    return wait.then(ok => {
      if (link.dataset && (ok || !signal.aborted)) {
        link.dataset.fontLoadState = ok ? 'loaded' : 'failed'
      }
      return ok
    })
  }

  const destroy = () => {
    instance?.stop()
    instance = null
  }

  const init = () => {
    const article = document.querySelector('#post #article-container[data-font-stage="pending"]')
    if (instance?.article === article && article?.isConnected) return
    destroy()
    if (!article) return

    const controller = new AbortController()
    const { signal } = controller
    let frame = null
    const isCurrent = () => !signal.aborted && article.isConnected
    const finish = state => {
      if (!isCurrent()) return
      // Also release partial batches left by a canceled navigation/BFCache entry.
      Array.from(article.children).forEach(block => block.style.removeProperty(property))
      article.dataset.fontStage = state
    }
    instance = { article, stop: () => {
      controller.abort()
      if (frame !== null) cancelAnimationFrame(frame)
    } }

    const activate = () => {
      const blocks = Array.from(article.children).filter(block => !['SCRIPT', 'STYLE', 'LINK', 'NOSCRIPT', 'PRE'].includes(block.tagName)
        && !block.matches('figure.highlight'))
      let index = 0
      const step = () => {
        frame = null
        if (!isCurrent()) return
        for (let count = 0; count < 3 && index < blocks.length; count++, index++) {
          const block = blocks[index]
          block.style.setProperty(property, fontStack)
        }
        if (index < blocks.length) frame = requestAnimationFrame(step)
        else frame = requestAnimationFrame(() => { frame = null; finish('ready') })
      }
      frame = requestAnimationFrame(step)
    }

    const prepare = async () => {
      if (!document.fonts?.load || !document.createTreeWalker) { finish('fallback'); return }
      const stylesheet = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
        .find(link => /\/lxgwwenkaiscreen\.css(?:[?#]|$)/.test(link.href))
      if (!stylesheet || !await waitForFontStylesheet(stylesheet, signal)) { finish('fallback'); return }
      if (!isCurrent()) return

      const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
        acceptNode: node => node.parentElement?.closest('script, style, noscript, template, code, pre, mjx-container')
          ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
      })
      const glyphs = new Set()
      let node
      while ((node = walker.nextNode())) {
        for (const glyph of node.data) if (!/\s/.test(glyph)) glyphs.add(glyph)
      }
      const text = Array.from(glyphs).join('')
      const weights = Array.from(new Set(Array.from(document.fonts)
        .filter(face => face.family.replace(/["']/g, '') === family).map(face => face.weight)))
      if (!weights.length || !text) { finish('fallback'); return }
      if (weights.every(weight => document.fonts.check(`${weight} 16px "${family}"`, text))) { finish('ready'); return }
      const loaded = await bounded(Promise.all(weights.map(weight => document.fonts.load(`${weight} 16px "${family}"`, text))), signal)
      if (!isCurrent()) return
      if (loaded) activate()
      else finish('fallback')
    }

    prepare().catch(() => finish('fallback'))
  }

  document.addEventListener('pjax:send', destroy)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:error', init)
  window.addEventListener('pagehide', destroy)
  window.addEventListener('pageshow', init)
  window.SiteArticleFont = Object.freeze({ init })
  init()
})()
