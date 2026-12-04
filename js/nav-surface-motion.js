(() => {
  'use strict'
  if (window.SiteNavSurfaceMotion) return
  const states = new WeakMap()
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  // Horizontal centering uses CSS `translate` independently, so `transform` is
  // purely dedicated to clean, non-compounding open/close motion.
  const setOpen = (element, open) => {
    if (!element) return
    const previous = states.get(element)
    if (previous?.open === open) return
    const visible = !element.hidden && getComputedStyle(element).display !== 'none'
    const current = visible ? {
      opacity: getComputedStyle(element).opacity,
      transform: getComputedStyle(element).transform === 'none' ? 'translateY(0px) scale(1)' : getComputedStyle(element).transform
    } : null
    previous?.animation?.cancel()
    const state = { open, animation: null }
    states.set(element, state)
    element.inert = !open
    element.setAttribute('aria-hidden', String(!open))
    if (!visible && !open) { element.hidden = true; return }

    element.dataset.navSurfaceState = open ? 'open' : 'closing'
    element.hidden = false
    const end = { opacity: '1', transform: 'translateY(0px) scale(1)' }
    const start = { opacity: '0', transform: 'translateY(-6px) scale(0.985)' }
    const finish = () => {
      if (states.get(element) !== state) return
      element.hidden = !open
      element.dataset.navSurfaceState = open ? 'open' : 'closed'
      state.animation?.cancel()
      state.animation = null
    }
    if (reducedMotion.matches || !element.animate) { finish(); return }
    state.animation = element.animate(open ? [current || start, end] : [current || end, start], {
      duration: open ? 200 : 160,
      easing: 'cubic-bezier(.2, .8, .2, 1)',
      fill: 'both'
    })
    state.animation.onfinish = finish
  }
  window.SiteNavSurfaceMotion = Object.freeze({ setOpen })
})()
