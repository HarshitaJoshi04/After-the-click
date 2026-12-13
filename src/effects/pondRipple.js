// Pond ripple engine — a small canvas 2D renderer with no dependencies.
//
// Each "touch" of the water is a short wave packet: a leading crest followed by a
// trough and a fainter crest. A crest is drawn as a dark rim on its lower-right edge
// and a luminous icy rim on its upper-left edge (light from above-left); a trough is
// drawn the other way round, which is what reads as water relief. Rings are slightly
// squashed so the surface sits at a shallow angle, and no two ripples are identical.
//
// Cost model: nothing runs while the pointer is still. The requestAnimationFrame
// loop starts when a ripple is spawned and stops when the last one has faded, only
// the region touched by ripples is cleared each frame, and there are no filters.

const MAX_RIPPLES = 12 // hard cap on simultaneous ripples; the oldest is recycled
const MAX_DPR = 1.5 // canvas resolution cap
const MOVE_DISTANCE = 34 // px of pointer travel between ripples
const MOVE_INTERVAL = 65 // ms minimum between ripples
const TAP_MAX_TRAVEL = 10 // px a touch may move and still count as a tap
const TAP_MAX_TIME = 350 // ms a touch may last and still count as a tap

const HIGHLIGHT = '198, 244, 255' // icy blue-white
const GLOW = '118, 214, 238'
const SHADOW = '2, 14, 26'
// Relative strength of the crest, the trough behind it, and the trailing crest.
const RING_AMPLITUDE = [1, 0.6, 0.32]

const easeOutCubic = (t) => 1 - (1 - t) ** 3
const smoothstep = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

export function createPondRipple(canvas, { isPaused } = {}) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { destroy() {} }

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  const ripples = []
  let frame = 0
  let dpr = 1
  let cssWidth = 0
  let cssHeight = 0
  let dirty = null // region drawn on the previous frame, in CSS px
  let attached = false
  let lastSpawn = { x: 0, y: 0, time: -Infinity }
  let tap = null

  // ---- sizing -------------------------------------------------------------------
  function resize() {
    const rect = canvas.getBoundingClientRect()
    cssWidth = rect.width
    cssHeight = rect.height
    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    const width = Math.max(1, Math.round(cssWidth * dpr))
    const height = Math.max(1, Math.round(cssHeight * dpr))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height // resizing clears the bitmap
      dirty = null
    }
  }

  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas)
  resize()

  // ---- ripples ------------------------------------------------------------------
  function spawn(x, y, strength, rings, now) {
    if (ripples.length >= MAX_RIPPLES) ripples.shift()
    ripples.push({
      x,
      y,
      start: now,
      life: 1800 + Math.random() * 700,
      radius: (58 + Math.random() * 42) * strength,
      wavelength: 8 + Math.random() * 3,
      squash: 0.74 + Math.random() * 0.1,
      tilt: (Math.random() - 0.5) * 0.24,
      strength,
      rings,
    })
    requestFrame()
  }

  function drawRing(ripple, cx, cy, radius, alpha, width, inverted) {
    if (radius < 1.5 || alpha < 0.004) return
    const rx = radius
    const ry = radius * ripple.squash
    // Light comes from the upper left: a crest throws its shadow lower right and
    // catches light upper left. A trough is the reverse.
    const dir = inverted ? -1 : 1
    const tilt = ripple.tilt

    ctx.lineWidth = width * 3.6
    ctx.strokeStyle = `rgba(${GLOW}, ${(alpha * 0.32).toFixed(3)})`
    ctx.beginPath()
    ctx.ellipse(cx, cy, rx, ry, tilt, 0, Math.PI * 2)
    ctx.stroke()

    ctx.lineWidth = width * 1.8
    ctx.strokeStyle = `rgba(${SHADOW}, ${(alpha * 1.6).toFixed(3)})`
    ctx.beginPath()
    ctx.ellipse(cx + dir * 0.9, cy + dir * 1.1, rx, ry, tilt, 0, Math.PI * 2)
    ctx.stroke()

    ctx.lineWidth = width
    ctx.strokeStyle = `rgba(${HIGHLIGHT}, ${alpha.toFixed(3)})`
    ctx.beginPath()
    ctx.ellipse(cx - dir * 0.7, cy - dir * 0.9, rx, ry, tilt, 0, Math.PI * 2)
    ctx.stroke()
  }

  function draw(now) {
    frame = 0

    // Clear only what was drawn last frame.
    if (dirty) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(dirty.x0, dirty.y0, dirty.x1 - dirty.x0, dirty.y1 - dirty.y0)
      dirty = null
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const ripple = ripples[i]
      const progress = (now - ripple.start) / ripple.life
      if (progress >= 1) {
        ripples.splice(i, 1)
        continue
      }
      if (progress < 0) continue

      const front = ripple.radius * easeOutCubic(progress)
      const wavelength = ripple.wavelength * (1 + progress * 0.7) // waves spread as they travel
      // Fade in over the first few percent so a ripple never pops, then die away
      // faster than linear — a real pond's energy falls off quickly with distance.
      const envelope = smoothstep(0, 0.07, progress) * (1 - progress) ** 1.7
      const width = 1.2 - progress * 0.42

      for (let ring = 0; ring < ripple.rings; ring += 1) {
        const radius = front - ring * wavelength
        const alpha = 0.34 * ripple.strength * RING_AMPLITUDE[ring] * envelope
        drawRing(ripple, ripple.x, ripple.y, radius, alpha, width, ring === 1)
      }

      const reach = front + 6
      if (ripple.x - reach < x0) x0 = ripple.x - reach
      if (ripple.y - reach < y0) y0 = ripple.y - reach
      if (ripple.x + reach > x1) x1 = ripple.x + reach
      if (ripple.y + reach > y1) y1 = ripple.y + reach
    }

    if (ripples.length === 0) return // loop stops; nothing is scheduled

    dirty = {
      x0: Math.max(0, Math.floor(x0)),
      y0: Math.max(0, Math.floor(y0)),
      x1: Math.min(cssWidth, Math.ceil(x1)),
      y1: Math.min(cssHeight, Math.ceil(y1)),
    }
    requestFrame()
  }

  function requestFrame() {
    if (!frame) frame = window.requestAnimationFrame(draw)
  }

  // ---- input --------------------------------------------------------------------
  function localPoint(event) {
    const rect = canvas.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return null
    return { x, y }
  }

  function onPointerMove(event) {
    // Touch never drives a trail; only a mouse or pen hovering does.
    if (event.pointerType === 'touch') return
    const dx = event.clientX - lastSpawn.x
    const dy = event.clientY - lastSpawn.y
    const now = performance.now()
    if (dx * dx + dy * dy < MOVE_DISTANCE * MOVE_DISTANCE || now - lastSpawn.time < MOVE_INTERVAL) return
    if (isPaused?.()) return
    const point = localPoint(event)
    if (!point) return

    // Faster strokes disturb the water a little more, within a narrow range.
    const speed = Math.hypot(dx, dy) / Math.max(1, now - lastSpawn.time)
    const strength = 0.64 + Math.min(1, speed / 1.8) * 0.3
    lastSpawn = { x: event.clientX, y: event.clientY, time: now }
    spawn(point.x, point.y, strength, 3, now)
  }

  function onPointerDown(event) {
    tap = event.pointerType === 'touch'
      ? { x: event.clientX, y: event.clientY, time: performance.now(), id: event.pointerId }
      : null
  }

  function onPointerUp(event) {
    if (!tap || tap.id !== event.pointerId) return
    const { x, y, time } = tap
    tap = null
    const now = performance.now()
    if (now - time > TAP_MAX_TIME || Math.hypot(event.clientX - x, event.clientY - y) > TAP_MAX_TRAVEL) return
    if (isPaused?.()) return
    const point = localPoint(event)
    if (point) spawn(point.x, point.y, 0.84, 2, now) // one small, two-ring ripple per tap
  }

  function onPointerCancel() {
    tap = null // a scroll or pinch began — not a tap
  }

  function stopAndClear() {
    window.cancelAnimationFrame(frame)
    frame = 0
    ripples.length = 0
    tap = null
    dirty = null
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  function onVisibilityChange() {
    if (document.hidden) stopAndClear()
  }

  // ---- lifecycle ----------------------------------------------------------------
  function attach() {
    if (attached) return
    attached = true
    // Passive listeners on window: the canvas itself never receives pointer events.
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('pointerup', onPointerUp, { passive: true })
    window.addEventListener('pointercancel', onPointerCancel, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)
  }

  function detach() {
    if (!attached) return
    attached = false
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerCancel)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    stopAndClear()
  }

  function syncWithMotionPreference() {
    if (reducedMotionQuery.matches) detach()
    else attach()
  }

  syncWithMotionPreference()
  reducedMotionQuery.addEventListener('change', syncWithMotionPreference)

  return {
    destroy() {
      reducedMotionQuery.removeEventListener('change', syncWithMotionPreference)
      resizeObserver.disconnect()
      detach()
    },
  }
}
