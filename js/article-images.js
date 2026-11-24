(() => {
  'use strict'
  if (window.SiteArticleImages) { window.SiteArticleImages.init(); return }
  let root = null
  let dialog = null
  let image = null
  let status = null
  let count = null
  let original = null
  let trigger = null
  let photos = []
  let index = 0
  let previous = null
  let next = null

  const render = () => {
    const photo = photos[index]
    if (!photo) return
    const nextSrc = photo.currentSrc || photo.src
    image.alt = photo.alt || '文章图片'
    original.href = nextSrc
    count.textContent = `${index + 1} / ${photos.length}`
    previous.disabled = index === 0
    next.disabled = index === photos.length - 1
    if (image.getAttribute('src') === nextSrc && image.complete) {
      if (image.naturalWidth > 0) {
        image.hidden = false
        status.hidden = true
      } else {
        image.hidden = true
        status.textContent = '图片暂时无法加载，可选择“打开原图”再试。'
        status.hidden = false
      }
      return
    }
    status.textContent = '图片加载中…'
    status.hidden = false
    image.hidden = true
    image.src = nextSrc
  }
  const close = () => dialog?.close()
  const cleanup = () => {
    root?.removeEventListener('click', onClick)
    root?.removeEventListener('keydown', onKey)
    if (dialog?.open) close()
    dialog?.remove()
    root = null
    dialog = null
    image = null
    status = null
    count = null
    original = null
    trigger = null
    previous = null
    next = null
    photos = []
  }
  const eligible = photo => photo instanceof HTMLImageElement && photo.classList.contains('article-zoomable')
  const open = photo => {
    index = photos.indexOf(photo)
    if (index < 0 || !dialog) return
    trigger = photo
    render()
    dialog.showModal()
  }
  function onClick(event) {
    if (!eligible(event.target)) return
    event.preventDefault()
    open(event.target)
  }
  function onKey(event) {
    if (!eligible(event.target) || !['Enter', ' '].includes(event.key)) return
    event.preventDefault()
    open(event.target)
  }
  const makeButton = (text, label, action) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = text
    button.setAttribute('aria-label', label)
    button.addEventListener('click', action)
    return button
  }
  const init = () => {
    const incoming = document.querySelector('#post #article-container')
    if (incoming === root) return
    cleanup()
    if (!incoming || typeof HTMLDialogElement === 'undefined') return
    root = incoming
    photos = [...root.querySelectorAll('img')].filter(photo => !photo.closest('a, .swiper, .mermaid, button'))
    if (!photos.length) return
    photos.forEach(photo => {
      photo.classList.add('article-zoomable')
      photo.setAttribute('role', 'button')
      photo.tabIndex = 0
      photo.setAttribute('aria-label', `放大查看图片${photo.alt ? `：${photo.alt}` : ''}`)
    })
    dialog = document.createElement('dialog')
    dialog.className = 'article-lightbox'
    dialog.setAttribute('aria-label', '查看文章图片')
    const closeButton = makeButton('×', '关闭图片', close)
    closeButton.className = 'article-lightbox__close'
    const stage = document.createElement('div')
    stage.className = 'article-lightbox__stage'
    image = document.createElement('img')
    image.className = 'article-lightbox__image'
    image.decoding = 'async'
    status = document.createElement('p')
    status.className = 'article-lightbox__status'
    status.setAttribute('role', 'status')
    image.addEventListener('load', () => { image.hidden = false; status.hidden = true })
    image.addEventListener('error', () => {
      image.hidden = true
      status.textContent = '图片暂时无法加载，可选择“打开原图”再试。'
      status.hidden = false
    })
    stage.append(image, status)
    const controls = document.createElement('div')
    controls.className = 'article-lightbox__controls'
    previous = makeButton('上一张', '查看上一张图片', () => { index -= 1; render() })
    next = makeButton('下一张', '查看下一张图片', () => { index += 1; render() })
    count = document.createElement('span')
    count.setAttribute('aria-live', 'polite')
    original = document.createElement('a')
    original.textContent = '打开原图'
    original.target = '_blank'
    original.rel = 'noopener noreferrer'
    controls.append(previous, count, next, original)
    dialog.append(closeButton, stage, controls)
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return
      const rect = dialog.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close()
    })
    dialog.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' && index > 0) { event.preventDefault(); index -= 1; render() }
      if (event.key === 'ArrowRight' && index < photos.length - 1) { event.preventDefault(); index += 1; render() }
    })
    dialog.addEventListener('close', () => {
      image.removeAttribute('src')
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    })
    document.body.append(dialog)
    root.addEventListener('click', onClick)
    root.addEventListener('keydown', onKey)
  }
  window.SiteArticleImages = { init, cleanup }
  document.addEventListener('pjax:send', cleanup)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:error', init)
  window.addEventListener('pagehide', close)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true })
  else init()
})()
