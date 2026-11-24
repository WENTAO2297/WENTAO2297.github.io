(() => {
  'use strict'

  if (window.GlassCardLifecycle) return

  const selectors = [
    '.home-dashboard .dashboard-card',
    '#recent-posts .recent-post-item',
    '#aside-content .card-widget'
  ]

  const getCards = (container = document.getElementById('content-inner')) => {
    if (!container) return []

    const cards = new Set()
    selectors.forEach(selector => container.querySelectorAll(selector).forEach(card => cards.add(card)))

    const primaryContent = container.querySelector(':scope > #post, :scope > #page') || container.firstElementChild
    if (primaryContent?.tagName === 'DIV' && !primaryContent.classList.contains('nc')) {
      cards.add(primaryContent)
    }

    return Array.from(cards)
  }

  const forceComposite = (container) => {
    const cards = getCards(container)
    cards.forEach(card => {
      void card.offsetWidth
      const style = window.getComputedStyle(card)
      void style.backgroundColor
      void style.backdropFilter
      void style.webkitBackdropFilter
    })
    return cards
  }

  window.GlassCardLifecycle = Object.freeze({ forceComposite })
})()
