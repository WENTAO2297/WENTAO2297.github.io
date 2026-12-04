(() => {
  'use strict'

  if (window.HomeActivityPanels) {
    window.HomeActivityPanels.init()
    return
  }

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')

  const STAGE_DURATION_MS = 640
  const GESTURE_PAUSE_MS = 72
  // Preview and rebound use a critically damped spring.
  const OMEGA_REBOUND = 14.0
  const OMEGA_SCRUB = 18.0
  const OMEGA_COVER_DRAG = 52
  const SETTLE_POS_EPS = 0.0035
  const SETTLE_VEL_EPS = 0.028
  const SCRUB_POS_EPS = 0.0008
  const SCRUB_VEL_EPS = 0.004

  // Damped detent & rubber-band parameters.
  const COVER_WHEEL_COMMIT_PX = 40
  const COVER_IDLE_REBOUND_MS = 200
  const COVER_TOUCH_COMMIT_PX = 56

  const RETURN_PULL_THRESHOLD = 185
  const RETURN_RUBBER_K = 120
  const PULL_READY_RATIO = 0.8
  const PULL_IDLE_REBOUND_MS = 280
  const CONTENT_TOUCH_PULL_THRESHOLD = 115

  // Bidirectional inertia-tail absorption parameters.
  const INERTIA_GAP_MS = 200
  const MIN_SETTLE_MS = 130

  let instance = null

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

  // Resist the first upward pull, then let a longer pull move the sheet freely.
  const returnPullProgress = (pixels, height) =>
    pixels / height * (1 - 0.75 * RETURN_RUBBER_K / (pixels + RETURN_RUBBER_K))

  const destroy = () => {
    if (!instance) return
    const current = instance
    instance = null
    current.runtime.destroy()
  }

  const isOverlayActive = () => {
    if (document.documentElement.classList.contains('mobile-sidebar-open')) return true
    const nav = document.getElementById('nav')
    if (!nav) return false
    if (nav.classList.contains('capsule-search-open') || nav.classList.contains('capsule-profile-open')) return true
    if (nav.querySelector('.menus_item.is-open, [data-dock-music-toggle][aria-expanded="true"], [data-capsule-palette][aria-expanded="true"]')) {
      return true
    }
    return Boolean(nav.querySelector('#capsule-profile-card[data-nav-surface-state="open"], #nav-profile[aria-hidden="false"]'))
  }

  const isInteractiveScrollSurface = target => Boolean(
    target instanceof Element && target.closest('#nav, #sidebar, #mobile-toc-mask, #card-toc')
  )

  const normalizeWheelDeltaY = event => {
    if (event.deltaMode === 1) return event.deltaY * 40
    if (event.deltaMode === 2) return event.deltaY * (window.innerHeight || 900)
    return event.deltaY
  }

  const init = () => {
    const root = document.querySelector('#home-dashboard #home-editorial')
    if (!root) {
      destroy()
      return
    }
    if (instance?.root === root && root.isConnected) return

    destroy()
    const runtime = window.SitePageRuntime?.create?.({ name: 'home-activity-panels' })
    if (!runtime) return

    const dashboard = root.closest('#home-dashboard')
    const heroEl = dashboard?.querySelector('.home-hero--cinematic') || null
    const editorialEl = root
    const scrollCueEl = dashboard?.querySelector('[data-home-scroll-down]') || null
    const pullCueEl = root.querySelector('.home-editorial__pull-cue')
    const pullCueLabel = root.querySelector('[data-pull-cue-label]')

    const current = { root, dashboard, runtime, enterContent: null, returnToCover: null, syncInitialScroll: null }
    instance = current

    // Cover and paper share one progress value and one animation frame.
    let stage = 'cover'
    let motion = 'idle'
    let progress = 0
    let velocity = 0
    let targetProgress = 0
    let springOmega = OMEGA_SCRUB
    let motionKind = null // 'scrub' | 'stage' | 'rebound' | null
    let stageTransition = null
    let frameId = null
    let lastFrameAt = 0

    // Scrub & inertia-tail tracking.
    let coverDownTravel = 0
    let coverScrubResetTimer = null
    let reverseWheelTravel = 0
    let lastReverseWheelAt = 0

    let returnUpTravel = 0
    let pullResetTimer = null

    let downArrivalLock = false
    let downQuietTimer = null
    let downRiseFrom = null
    let downSettledAt = 0
    let lastDownWheelAt = 0
    let lastDownDelta = 0
    let downPeakDelta = 0
    let downDecayed = false

    let upArrivalLock = false
    let lastUpWheelAt = 0
    let lastUpDelta = 0
    let lastNonZeroScrollAt = 0

    let touchState = null

    const clearTimerRef = timerId => {
      if (timerId === null) return null
      window.clearTimeout(timerId)
      runtime.removeTimer(timerId)
      return null
    }

    const scheduleTimer = (fn, delay) => {
      const id = runtime.addTimer(window.setTimeout(() => {
        runtime.removeTimer(id)
        if (!runtime.isDestroyed()) fn()
      }, delay))
      return id
    }

    const setCoverPullFeedback = ratio => {
      if (!scrollCueEl) return
      const clamped = clamp(ratio, 0, 1)
      if (clamped <= 0.001) scrollCueEl.style.removeProperty('--cover-pull')
      else scrollCueEl.style.setProperty('--cover-pull', clamped.toFixed(3))
    }

    const setPullCue = (ratio, isReady = false) => {
      const clamped = clamp(ratio, 0, 1)
      if (pullCueEl) {
        if (clamped <= 0.001) {
          pullCueEl.style.removeProperty('--pull-ratio')
          pullCueEl.setAttribute('aria-hidden', 'true')
        } else {
          pullCueEl.style.setProperty('--pull-ratio', clamped.toFixed(3))
          pullCueEl.setAttribute('aria-hidden', 'false')
        }
      }
      if (dashboard) {
        if (isReady) dashboard.dataset.coverPullReady = 'true'
        else delete dashboard.dataset.coverPullReady
      }
      if (pullCueLabel) {
        const nextText = isReady ? '继续上滑 · 返回封面' : '继续上滑返回封面'
        if (pullCueLabel.textContent !== nextText) pullCueLabel.textContent = nextText
      }
    }

    const setMotion = (nextMotion, scrollLock) => {
      motion = nextMotion
      if (!dashboard) return
      dashboard.dataset.homeMotion = nextMotion
      if (scrollLock) dashboard.dataset.homeScrollLock = 'true'
      else delete dashboard.dataset.homeScrollLock
    }

    const renderProgress = nextProgress => {
      progress = clamp(nextProgress, 0, 1)
      if (heroEl) {
        // The paper travels a full screen while the cover recedes behind it.
        heroEl.style.transform = `translate3d(0, ${(-progress * 12).toFixed(4)}svh, 0) scale(${(1 - progress * 0.035).toFixed(4)})`
        heroEl.style.opacity = (1 - progress * 0.24).toFixed(4)
      }
      if (editorialEl) {
        editorialEl.style.transform = `translate3d(0, ${((1 - progress) * 100).toFixed(4)}svh, 0)`
      }
    }

    const cancelAnimation = () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId)
        runtime.removeFrame(frameId)
        frameId = null
      }
      motionKind = null
      stageTransition = null
    }

    const resetCoverScrub = () => {
      coverScrubResetTimer = clearTimerRef(coverScrubResetTimer)
      coverDownTravel = 0
      setCoverPullFeedback(0)
    }

    const resetPullState = () => {
      pullResetTimer = clearTimerRef(pullResetTimer)
      returnUpTravel = 0
      setPullCue(0, false)
    }

    const releaseDownArrival = () => {
      downQuietTimer = clearTimerRef(downQuietTimer)
      downArrivalLock = false
      downRiseFrom = null
      downPeakDelta = 0
      downDecayed = false
      if (stage === 'content' && motion === 'idle') setMotion('idle', Boolean(touchState?.committed))
    }

    const waitForWheelQuiet = () => {
      downQuietTimer = clearTimerRef(downQuietTimer)
      downQuietTimer = scheduleTimer(releaseDownArrival, INERTIA_GAP_MS)
    }

    const recordDownWheel = (now, delta) => {
      downArrivalLock = true
      lastDownWheelAt = now
      downPeakDelta = Math.max(downPeakDelta, delta)
      if (delta <= lastDownDelta && delta <= downPeakDelta * 0.55) downDecayed = true
      lastDownDelta = delta
    }

    const hasWheelReversed = (reverseDelta, now) => {
      if (reverseDelta <= 0 || now - lastReverseWheelAt >= INERTIA_GAP_MS) reverseWheelTravel = 0
      reverseWheelTravel += Math.max(0, reverseDelta)
      lastReverseWheelAt = now
      return reverseWheelTravel >= COVER_WHEEL_COMMIT_PX
    }

    // A coalesced wheel sample can spike even during a decaying macOS tail.
    // Require a second sustained sample before treating acceleration as a new stroke.
    const isDownRestart = delta => {
      if (!downDecayed) return false
      if (downRiseFrom !== null && delta >= lastDownDelta * 0.9 &&
          delta >= Math.max(22, downRiseFrom + 12, downRiseFrom * 1.7)) return true
      if (delta > lastDownDelta + Math.max(1, lastDownDelta * 0.15)) {
        if (downRiseFrom === null) downRiseFrom = lastDownDelta
      } else {
        downRiseFrom = null
      }
      return false
    }

    const finalizeStage = (target, preserveMidPageScroll = false) => {
      cancelAnimation()
      resetCoverScrub()
      resetPullState()
      upArrivalLock = false
      lastUpDelta = 0
      progress = target
      velocity = 0
      targetProgress = target
      stage = target === 1 ? 'content' : 'cover'
      if (dashboard) dashboard.dataset.homeStage = stage
      if (target === 0) releaseDownArrival()
      setMotion('idle', target === 0 || downArrivalLock || Boolean(touchState?.committed))

      if (heroEl) {
        heroEl.style.transform = ''
        heroEl.style.opacity = ''
      }
      if (editorialEl) {
        editorialEl.style.transform = ''
      }

      if (target === 1 && downArrivalLock) {
        downSettledAt = performance.now()
        waitForWheelQuiet()
      }
      if (!preserveMidPageScroll && window.scrollY > 0) {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
      if (target === 0) lastNonZeroScrollAt = 0
      window.SiteNavCapsule?.refresh?.()
    }

    const stepMotion = now => {
      runtime.removeFrame(frameId)
      frameId = null
      if (runtime.isDestroyed() || !root.isConnected || !motionKind) return

      if (stageTransition) {
        // A quintic settle carries the release velocity and lands with zero
        // velocity and acceleration. A tap or a release from rest eases in too.
        const { startAt, duration, start, tangent } = stageTransition
        const t = clamp((now - startAt) / duration, 0, 1)
        const remaining = 1 - t
        const distance = targetProgress - start
        const ease = t ** 3 * (10 - 15 * t + 6 * t * t)
        const slope = 30 * t * t * remaining * remaining
        const carry = t * remaining ** 3 * (1 + 3 * t)
        const carrySlope = remaining * remaining * (1 + 2 * t - 15 * t * t)
        renderProgress(start + distance * ease + tangent * carry)
        velocity = (distance * slope + tangent * carrySlope) * 1000 / duration
        if (t === 1) finalizeStage(targetProgress)
        else frameId = runtime.addFrame(window.requestAnimationFrame(stepMotion))
        return
      }

      const dt = Math.max(0, (now - lastFrameAt) / 1000)
      lastFrameAt = now
      // Closed-form critical damping keeps short drags consistent at 60 and 120 Hz.
      const offset = progress - targetProgress
      const rate = velocity + springOmega * offset
      const decay = Math.exp(-springOmega * dt)
      velocity = (velocity - springOmega * rate * dt) * decay
      renderProgress(targetProgress + (offset + rate * dt) * decay)
      if ((progress === 0 && velocity < 0) || (progress === 1 && velocity > 0)) velocity = 0

      const dist = Math.abs(targetProgress - progress)
      const speed = Math.abs(velocity)

      if (motionKind === 'scrub') {
        if (dist <= SCRUB_POS_EPS && speed <= SCRUB_VEL_EPS) {
          renderProgress(targetProgress)
          velocity = 0
          return
        }
      } else if (dist <= SETTLE_POS_EPS && speed <= SETTLE_VEL_EPS) {
        finalizeStage(targetProgress >= 0.5 ? 1 : 0)
        return
      }

      frameId = runtime.addFrame(window.requestAnimationFrame(stepMotion))
    }

    const requestMotionFrame = () => {
      if (frameId !== null) return
      lastFrameAt = performance.now()
      frameId = runtime.addFrame(window.requestAnimationFrame(stepMotion))
    }

    const setScrubTarget = (nextTarget, scrollLock) => {
      if (runtime.isDestroyed() || !root.isConnected) return
      targetProgress = clamp(nextTarget, 0, 1)
      springOmega = stage === 'cover' ? OMEGA_COVER_DRAG : OMEGA_SCRUB
      motionKind = 'scrub'
      if (motion === 'idle') renderProgress(progress)
      setMotion('scrubbing', scrollLock)

      if (motionPreference.matches) {
        renderProgress(targetProgress)
        velocity = 0
        return
      }
      requestMotionFrame()
    }

    const animateTo = (target, kind = 'stage') => {
      if (runtime.isDestroyed() || !root.isConnected) return
      coverScrubResetTimer = clearTimerRef(coverScrubResetTimer)
      pullResetTimer = clearTimerRef(pullResetTimer)

      if (motionPreference.matches) {
        finalizeStage(target)
        return
      }

      if (motion === 'animating' && targetProgress === target && motionKind === kind) return
      if (
        motion === 'idle' &&
        ((target === 1 && stage === 'content' && progress >= 1) ||
          (target === 0 && stage === 'cover' && progress <= 0))
      ) {
        return
      }

      const currentScrollY = window.scrollY || document.documentElement.scrollTop || 0
      const scrollLock = target === 1 ? true : currentScrollY <= 2

      if (motion === 'idle') renderProgress(progress)
      if (target === 0) releaseDownArrival()
      reverseWheelTravel = 0
      stage = target === 1 ? 'content' : 'cover'
      if (dashboard) dashboard.dataset.homeStage = stage
      targetProgress = target
      springOmega = OMEGA_REBOUND
      motionKind = kind
      setMotion('animating', scrollLock)
      setPullCue(0, false)
      setCoverPullFeedback(0)

      const diff = target - progress
      if (diff === 0 || (Math.abs(diff) <= SETTLE_POS_EPS && Math.abs(velocity) <= SETTLE_VEL_EPS)) {
        finalizeStage(target)
        return
      }
      if (kind === 'stage') {
        const travel = Math.abs(diff)
        const releaseSpeed = Math.max(0, Math.sign(diff) * velocity)
        const fromRest = STAGE_DURATION_MS * Math.sqrt(travel)
        // Shorten a fast release instead of discarding its velocity. A tangent
        // of at most 2.5 times the distance keeps this quintic monotone.
        const duration = releaseSpeed > 0 ? Math.min(fromRest, 2500 * travel / releaseSpeed) : fromRest
        const tangent = Math.sign(diff) * releaseSpeed * duration / 1000
        stageTransition = { startAt: performance.now(), duration, start: progress, tangent }
      } else {
        stageTransition = null
        const maxInitialSpeed = springOmega * Math.abs(diff) * 0.85
        velocity = clamp(velocity, -maxInitialSpeed, maxInitialSpeed)
      }

      requestMotionFrame()
    }

    current.enterContent = () => {
      animateTo(1, 'stage')
    }
    current.returnToCover = () => {
      animateTo(0, 'stage')
    }
    current.syncInitialScroll = () => {
      if (runtime.isDestroyed() || !root.isConnected || motion !== 'idle') return
      const currentY = window.scrollY || document.documentElement.scrollTop || 0
      if (stage === 'cover' && currentY > 10) {
        finalizeStage(1, true)
      }
    }

    const initialScrollY = window.scrollY || document.documentElement.scrollTop || 0
    finalizeStage(initialScrollY > 10 ? 1 : 0, initialScrollY > 10)

    runtime.addListener(window, 'scroll', () => {
      if (runtime.isDestroyed() || stage !== 'content' || motion === 'animating') return
      if ((downArrivalLock || touchState?.committed) && window.scrollY > 0) {
        // A native scroll queued before the document lock belongs to the same gesture.
        window.scrollTo({ top: 0, behavior: 'instant' })
        return
      }
      if (window.scrollY > 2) {
        lastNonZeroScrollAt = performance.now()
        if (motion === 'scrubbing') {
          cancelAnimation()
          resetPullState()
          progress = 1
          velocity = 0
          targetProgress = 1
          if (editorialEl) editorialEl.style.transform = ''
          if (heroEl) {
            heroEl.style.transform = ''
            heroEl.style.opacity = ''
          }
          setMotion('idle', false)
        } else {
          resetPullState()
        }
      }
    }, { passive: true })

    runtime.addListener(window, 'wheel', event => {
      if (runtime.isDestroyed() || !root.isConnected || event.ctrlKey) return
      const rawY = normalizeWheelDeltaY(event)
      if (!rawY) return

      const now = performance.now()
      const absDelta = Math.abs(rawY)
      const viewportH = window.innerHeight || 900
      const inControl = isInteractiveScrollSurface(event.target) || isOverlayActive()
      if (motionKind === 'stage') {
        const entering = targetProgress === 1
        if (entering && rawY > 0) recordDownWheel(now, absDelta)
        if (inControl || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return
        if (event.cancelable) event.preventDefault()
        const early = entering ? progress < 0.55 : progress > 0.45
        if (early && hasWheelReversed(entering ? -rawY : rawY, now)) {
          if (!entering) recordDownWheel(now, absDelta)
          animateTo(entering ? 0 : 1)
        }
        return
      }
      if (rawY > 0 && stage === 'content') {
        if (downArrivalLock && motion === 'idle') {
          const gap = now - Math.max(downSettledAt, lastDownWheelAt)
          if (gap < INERTIA_GAP_MS && !isDownRestart(absDelta)) {
            recordDownWheel(now, absDelta)
            waitForWheelQuiet()
            if (!inControl && event.cancelable) event.preventDefault()
            return
          }
          releaseDownArrival()
        }
      }
      if (inControl || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return

      if (motion === 'animating') {
        if (event.cancelable) event.preventDefault()

        if (targetProgress === 0 && motionKind === 'rebound' && rawY > 0) {
          // Immediately resume Cover scrub if user scrolls down again during micro-rebound.
          coverDownTravel = progress * viewportH
          // Fall through to cover scrub handler below.
        } else if (targetProgress === 1 && motionKind === 'rebound' && rawY < 0 && now - lastNonZeroScrollAt >= MIN_SETTLE_MS) {
          // Resume Content upward pull cleanly.
        } else {
          return
        }
      }

      if (stage === 'cover') {
        if (rawY < 0 && motion === 'idle') return
        if (event.cancelable) event.preventDefault()
        coverScrubResetTimer = clearTimerRef(coverScrubResetTimer)
        coverDownTravel = Math.max(0, coverDownTravel + rawY)
        const reversing = hasWheelReversed(-rawY, now)
        if (rawY > 0) recordDownWheel(now, absDelta)
        if (rawY > 0 && motionPreference.matches) {
          finalizeStage(1)
        } else if (coverDownTravel === 0 || reversing) {
          animateTo(0, 'rebound')
        } else {
          setCoverPullFeedback(coverDownTravel / COVER_WHEEL_COMMIT_PX)
          setScrubTarget(coverDownTravel / viewportH, true)
          const ready = coverDownTravel >= COVER_WHEEL_COMMIT_PX
          if (coverDownTravel >= viewportH || (ready && rawY > 0 && downDecayed)) {
            animateTo(1)
          } else {
            coverScrubResetTimer = scheduleTimer(
              () => animateTo(ready ? 1 : 0, ready ? 'stage' : 'rebound'),
              ready ? GESTURE_PAUSE_MS : COVER_IDLE_REBOUND_MS
            )
          }
        }
        return
      }

      // A fresh downward gesture in the content stage scrolls natively.
      if (rawY > 0) {
        if (motion === 'scrubbing' || (targetProgress === 1 && motionKind === 'rebound')) {
          if (event.cancelable) event.preventDefault()
          resetPullState()
          animateTo(1, 'rebound')
          return
        }

        upArrivalLock = false
        lastUpDelta = 0
        resetPullState()

        return
      }

      // Upward scroll in Content stage: free native scroll while below top.
      if (downArrivalLock) {
        // Ignore tiny sign changes at the end of the downward wheel transaction.
        if (absDelta < 4) {
          if (event.cancelable) event.preventDefault()
          return
        }
        releaseDownArrival()
      }
      if (window.scrollY > 2) {
        upArrivalLock = true
        lastUpWheelAt = now
        lastUpDelta = absDelta
        lastNonZeroScrollAt = now
        resetPullState()
        return
      }

      // At scrollY <= 2 scrolling upward: absorb arrival inertia tail, then engage damped rubber-band return.
      if (event.cancelable) event.preventDefault()
      if (upArrivalLock) {
        const gap = now - lastUpWheelAt
        const sinceTop = now - lastNonZeroScrollAt
        const isFreshSwipe = sinceTop >= MIN_SETTLE_MS && absDelta > Math.max(lastUpDelta * 1.85 + 14, 26)
        if (gap < INERTIA_GAP_MS && !isFreshSwipe) {
          lastUpWheelAt = now
          lastUpDelta = absDelta
          return
        }
        upArrivalLock = false
      }
      if (now - lastNonZeroScrollAt < MIN_SETTLE_MS) return

      returnUpTravel += Math.min(72, absDelta)
      const pullRatio = clamp(returnUpTravel / RETURN_PULL_THRESHOLD, 0, 1)
      setPullCue(pullRatio, pullRatio >= PULL_READY_RATIO)
      setScrubTarget(1 - returnPullProgress(returnUpTravel, viewportH), true)

      pullResetTimer = clearTimerRef(pullResetTimer)
      const ready = returnUpTravel >= RETURN_PULL_THRESHOLD
      const slowing = absDelta < lastUpDelta * 0.8
      lastUpDelta = absDelta
      if (ready && (motionPreference.matches || slowing || returnUpTravel >= viewportH)) {
        animateTo(0)
      } else {
        pullResetTimer = scheduleTimer(
          () => animateTo(ready ? 0 : 1, ready ? 'stage' : 'rebound'),
          ready ? GESTURE_PAUSE_MS : PULL_IDLE_REBOUND_MS
        )
      }
    }, { capture: true, passive: false })

    runtime.addListener(window, 'keydown', event => {
      if (downArrivalLock && motion === 'idle' && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(event.key)) {
        releaseDownArrival()
      }
      if (runtime.isDestroyed() || stage !== 'cover' || motion === 'animating' || isOverlayActive()) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const activeEl = document.activeElement
      if (activeEl instanceof Element && activeEl.closest('input, textarea, select, button, a, [contenteditable]')) return
      if (['ArrowDown', 'PageDown', ' '].includes(event.key)) {
        event.preventDefault()
        animateTo(1, 'stage')
      }
    })

    runtime.addListener(window, 'touchstart', event => {
      if (event.touches.length > 1) {
        if (touchState) touchState.pinching = true
        return
      }
      touchState = null
      if (runtime.isDestroyed() || motionKind === 'stage' || isOverlayActive()) return
      if (isInteractiveScrollSurface(event.target)) return
      if (downArrivalLock) releaseDownArrival()
      if (stage === 'content') {
        if (window.scrollY > 2) return
        if (performance.now() - lastNonZeroScrollAt < MIN_SETTLE_MS) return
      }
      const touch = event.touches[0]
      touchState = {
        startX: touch.clientX,
        startY: touch.clientY,
        startProgress: progress,
        lastAt: performance.now(),
        lastDy: 0,
        startStage: stage,
        committed: false,
        pinching: false,
        locked: null
      }
    }, { passive: true })

    runtime.addListener(window, 'touchmove', event => {
      if (!touchState || touchState.pinching || event.touches.length !== 1) return
      if (touchState.committed) {
        // The same finger still owns this gesture after the stage changes.
        if (event.cancelable) event.preventDefault()
        return
      }
      if (motionKind === 'stage') return
      const touch = event.touches[0]
      const now = performance.now()
      const dx = touch.clientX - touchState.startX
      const dy = touch.clientY - touchState.startY
      if (!touchState.locked) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
        touchState.locked = Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x'
      }
      if (touchState.locked !== 'y') {
        touchState = null
        return
      }

      const onCover = touchState.startStage === 'cover'
      const pull = Math.max(0, onCover ? -dy : dy)
      // Let a downward swipe in the content stage scroll natively. Once a
      // vertical pull owns the sheet, also follow it back to its starting point.
      if (!pull && motion !== 'scrubbing') return
      if (!onCover && window.scrollY > 2) return
      if (event.cancelable) event.preventDefault()
      if (motionPreference.matches) {
        if (onCover || pull >= CONTENT_TOUCH_PULL_THRESHOLD) {
          touchState.committed = true
          finalizeStage(onCover ? 1 : 0)
        }
        return
      }

      const viewportH = window.innerHeight || 844
      const dt = Math.max(0.008, (now - touchState.lastAt) / 1000)
      const next = onCover
        ? touchState.startProgress - dy / viewportH
        : touchState.startProgress - returnPullProgress(pull, viewportH)
      cancelAnimation()
      targetProgress = clamp(next, 0, 1)
      velocity = (targetProgress - progress) / dt
      renderProgress(targetProgress)
      setMotion('scrubbing', true)
      touchState.lastAt = now
      touchState.lastDy = dy
      if (onCover) {
        coverScrubResetTimer = clearTimerRef(coverScrubResetTimer)
        setCoverPullFeedback(pull / COVER_TOUCH_COMMIT_PX)
      } else {
        pullResetTimer = clearTimerRef(pullResetTimer)
        const pullRatio = clamp(pull / CONTENT_TOUCH_PULL_THRESHOLD, 0, 1)
        setPullCue(pullRatio, pullRatio >= PULL_READY_RATIO)
      }
    }, { capture: true, passive: false })

    const releaseTouch = event => {
      if (event.touches.length > 0) return
      const currentTouch = touchState
      touchState = null
      if (!currentTouch) return
      if (currentTouch.committed) {
        if (stage === 'content' && motion === 'idle') setMotion('idle', downArrivalLock)
        return
      }
      if (motion !== 'scrubbing') return
      if (performance.now() - currentTouch.lastAt >= GESTURE_PAUSE_MS) velocity = 0
      const onCover = currentTouch.startStage === 'cover'
      const pastThreshold = onCover
        ? -currentTouch.lastDy >= COVER_TOUCH_COMMIT_PX || velocity > 0.65
        : currentTouch.lastDy >= CONTENT_TOUCH_PULL_THRESHOLD
      const commit = !currentTouch.pinching && event.type === 'touchend' && pastThreshold
      const origin = onCover ? 0 : 1
      animateTo(commit ? 1 - origin : origin, commit ? 'stage' : 'rebound')
    }

    runtime.addListener(window, 'touchend', releaseTouch, { passive: true })
    runtime.addListener(window, 'touchcancel', releaseTouch, { passive: true })

    if (scrollCueEl) {
      runtime.addListener(scrollCueEl, 'click', current.enterContent)
    }

    const nav = document.getElementById('nav')
    if (nav) {
      runtime.addListener(nav, 'click', event => {
        const homeLink = event.target instanceof Element
          ? event.target.closest('a.nav-site-title[href="/"], a.site-page[href="/"]')
          : null
        if (!homeLink || stage !== 'content') return
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
        event.preventDefault()
        // Keep current scrollY untouched while Cover glides over the viewport; finalizeStage(0) resets silently.
        animateTo(0, 'stage')
      })
    }

    runtime.addListener(motionPreference, 'change', () => {
      if (motionPreference.matches && motion !== 'idle') finalizeStage(targetProgress >= 0.5 ? 1 : 0)
    })

    runtime.addCleanup(() => {
      cancelAnimation()
      coverScrubResetTimer = clearTimerRef(coverScrubResetTimer)
      pullResetTimer = clearTimerRef(pullResetTimer)
      downQuietTimer = clearTimerRef(downQuietTimer)
      setCoverPullFeedback(0)
      if (pullCueEl) {
        pullCueEl.style.removeProperty('--pull-ratio')
        pullCueEl.setAttribute('aria-hidden', 'true')
      }
      if (pullCueLabel) pullCueLabel.textContent = '继续上滑返回封面'
      if (heroEl) {
        heroEl.style.transform = ''
        heroEl.style.opacity = ''
      }
      if (editorialEl) {
        editorialEl.style.transform = ''
      }
      if (dashboard) {
        delete dashboard.dataset.homeScrollLock
        delete dashboard.dataset.coverPullReady
      }
    })
  }

  const enterContent = () => instance?.enterContent?.()
  const returnToCover = () => instance?.returnToCover?.()

  document.addEventListener('pjax:send', destroy)
  document.addEventListener('pjax:complete', init)
  document.addEventListener('pjax:error', init)
  window.addEventListener('pagehide', destroy)
  window.addEventListener('pageshow', () => {
    init()
    instance?.syncInitialScroll?.()
  })
  window.HomeActivityPanels = { init, destroy, enterContent, returnToCover }
  init()
})()
