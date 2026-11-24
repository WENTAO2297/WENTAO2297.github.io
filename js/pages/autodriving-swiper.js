(() => {
  'use strict'

  if (window.AutoDrivingSwiper) {
    window.AutoDrivingSwiper.init()
    return
  }

  const libraryUrl = 'https://cdn.jsdelivr.net/npm/swiper@11.1.9/swiper-bundle.min.js'
  const instances = new Set()
  let libraryPromise = null
  let currentGeneration = 0

  const loadLibrary = () => {
    if (typeof window.Swiper === 'function') return Promise.resolve(true)
    if (libraryPromise) return libraryPromise

    libraryPromise = new Promise(resolve => {
      const script = document.createElement('script')
      let settled = false
      let timer = null
      const finish = ok => {
        if (settled) return
        settled = true
        window.clearTimeout(timer)
        if (!ok) script.remove()
        resolve(ok)
      }
      script.src = libraryUrl
      script.async = true
      script.onload = () => finish(typeof window.Swiper === 'function')
      script.onerror = () => finish(false)
      timer = window.setTimeout(() => finish(false), 12000)
      document.head.append(script)
    }).then(ready => {
      if (!ready) libraryPromise = null
      return ready
    })
    return libraryPromise
  }

  const init = async () => {
    const generation = currentGeneration
    if (!document.querySelector('.post-content .swiper')) return
    if (!await loadLibrary()) return
    if (generation !== currentGeneration) return

    document.querySelectorAll('.post-content .swiper').forEach((element, index) => {
      if (!element.isConnected || (element.swiper && !element.swiper.destroyed)) return
      const options = {
        loop: true,
        navigation: {
          nextEl: element.querySelector('.swiper-button-next'),
          prevEl: element.querySelector('.swiper-button-prev')
        },
        pagination: {
          el: element.querySelector('.swiper-pagination'),
          clickable: true
        }
      }
      if (index === 0) options.autoHeight = true
      instances.add(new window.Swiper(element, options))
    })
  }

  const destroy = () => {
    currentGeneration += 1
    instances.forEach(instance => instance.destroy(true, true))
    instances.clear()
  }

  window.AutoDrivingSwiper = { init, destroy }
  document.addEventListener('pjax:send', destroy)
  document.addEventListener('pjax:complete', init)
  init()
})()
