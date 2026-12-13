import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import gsap from 'gsap'
import { soundManager } from '../animations/soundManager.js'
import { preloadImage } from '../utils/preloadImage.js'

function rectOf(element) {
  if (!element) return null
  const { left, top, width, height } = element.getBoundingClientRect()
  if (!width || !height) return null
  return { left, top, width, height }
}

function ratioValue(aspectRatio) {
  // Numeric width / height of an "a / b" string, exposed to CSS as --ar so the
  // image slot can be capped by the height that is actually available.
  const [width, height] = String(aspectRatio).split('/').map(Number)
  return width > 0 && height > 0 ? Number((width / height).toFixed(4)) : 0.8
}

function prefersCompactMotion() {
  return window.matchMedia('(max-width: 760px), (pointer: coarse)').matches
}

// The transition image animates its real box (left/top/width/height) rather than a
// scale, so object-fit: cover never stretches the photograph between the cropped
// card and the uncropped viewer.
function transformBetween(from, to) {
  return { left: to.left, top: to.top, width: to.width, height: to.height }
}

function setImageRect(element, rect, extra = {}) {
  gsap.set(element, {
    position: 'fixed',
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    ...extra,
  })
}

export function PhotoViewer({
  photo,
  number,
  total,
  originElement,
  photos,
  getOriginElement,
  onActiveChange,
  onClose,
  soundEnabled,
}) {
  const slotRef = useRef(null)
  const imageRef = useRef(null)
  const scrimRef = useRef(null)
  const detailsRef = useRef(null)
  const closeRef = useRef(null)
  const navigationRef = useRef(null)
  const viewerRef = useRef(null)
  const timelineRef = useRef(null)
  const closingRef = useRef(false)
  const transitioningRef = useRef(true)
  const viewIndexRef = useRef(number - 1)
  const renderedIndexRef = useRef(number - 1)
  const visibleOriginRef = useRef(originElement)
  const [viewIndex, setViewIndex] = useState(number - 1)
  const [opening] = useState(() => ({ photo, originElement }))
  const viewPhoto = photos[viewIndex]

  // Warm the neighbouring photographs so arrow navigation never waits on a fetch.
  useEffect(() => {
    if (photos.length < 2) return
    preloadImage(photos[(viewIndex + 1) % photos.length].image)
    preloadImage(photos[(viewIndex - 1 + photos.length) % photos.length].image)
  }, [viewIndex, photos])

  const setTransitioning = useCallback((active) => {
    transitioningRef.current = active
    const navigationButtons = navigationRef.current?.querySelectorAll('button')
    navigationButtons?.forEach((button) => { button.disabled = active })
    viewerRef.current?.classList.toggle('is-transitioning', active)
  }, [])

  useLayoutEffect(() => {
    const from = rectOf(opening.originElement)
    const to = rectOf(slotRef.current)
    const image = imageRef.current
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const controls = [closeRef.current, navigationRef.current]

    setTransitioning(true)
    gsap.set(scrimRef.current, { autoAlpha: 0 })
    gsap.set(detailsRef.current, { autoAlpha: 0, y: 8 })
    // opacity only (not visibility): the close button is focused below and a hidden
    // element cannot take focus
    gsap.set(controls, { opacity: 0 })

    if (!from || !to) {
      gsap.set(scrimRef.current, { autoAlpha: 1 })
      gsap.set(detailsRef.current, { autoAlpha: 1, y: 0 })
      gsap.set(controls, { opacity: 1 })
      setTransitioning(false)
      closeRef.current?.focus({ preventScroll: true })
      return undefined
    }

    setImageRect(image, from, { autoAlpha: 1 })

    if (reducedMotion) {
      gsap.set(image, transformBetween(from, to))
      gsap.set(scrimRef.current, { autoAlpha: 1 })
      gsap.set(detailsRef.current, { autoAlpha: 1, y: 0 })
      gsap.set(controls, { opacity: 1 })
      setTransitioning(false)
    } else if (prefersCompactMotion()) {
      // Phones: fade the photograph into its final slot instead of animating
      // left/top/width/height, which would re-lay-out a large image every frame.
      setImageRect(image, transformBetween(from, to), { autoAlpha: 0 })
      const timeline = gsap.timeline({ onComplete: () => setTransitioning(false) })
      timelineRef.current = timeline
      timeline.to(scrimRef.current, { autoAlpha: 1, duration: 0.35, ease: 'power1.out' }, 0)
        .to(image, { autoAlpha: 1, duration: 0.35, ease: 'power1.out' }, 0)
        .to(detailsRef.current, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 0.08)
        .set(controls, { opacity: 1 }, 0)
    } else {
      const timeline = gsap.timeline({
        onComplete: () => setTransitioning(false),
      })
      timelineRef.current = timeline
      // The print lifts out of its mat on a symmetrical ease while the room dims
      // behind it; the caption block fades in as the photograph lands, its lines
      // arriving a beat apart.
      timeline.to(scrimRef.current, { autoAlpha: 1, duration: 0.7, ease: 'power1.out' }, 0)
        .to(image, { ...transformBetween(from, to), autoAlpha: 1, duration: 0.9, ease: 'power3.inOut' }, 0)
        .to(controls, { opacity: 1, duration: 0.6, ease: 'power1.out' }, 0.45)
        .to(detailsRef.current, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 0.5)
        .fromTo(detailsRef.current.children, { y: 8 }, { y: 0, duration: 0.8, stagger: 0.07, ease: 'power3.out', clearProps: 'transform' }, 0.5)
    }

    closeRef.current?.focus({ preventScroll: true })
    return () => timelineRef.current?.kill()
  }, [opening, setTransitioning])

  useLayoutEffect(() => {
    if (renderedIndexRef.current === viewIndex) return undefined
    renderedIndexRef.current = viewIndex

    const currentRect = rectOf(imageRef.current)
    const nextRect = rectOf(slotRef.current)
    const nextOrigin = getOriginElement(viewIndex)
    if (nextOrigin) visibleOriginRef.current = nextOrigin

    if (!currentRect || !nextRect) {
      setTransitioning(false)
      onActiveChange(viewIndex)
      return undefined
    }

    const image = imageRef.current
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reducedMotion || prefersCompactMotion()) {
      // Snap the new photograph into the slot on phones; no layout tween.
      setImageRect(image, nextRect, { autoAlpha: 1 })
      gsap.set(detailsRef.current, { autoAlpha: 1, y: 0 })
      setTransitioning(false)
      onActiveChange(viewIndex)
      return undefined
    }

    setImageRect(image, currentRect, { autoAlpha: 0, scaleX: 0.98, scaleY: 0.98 })

    gsap.set(detailsRef.current, { autoAlpha: 0, y: 5 })
    const timeline = gsap.timeline({
      onComplete: () => {
        setTransitioning(false)
        onActiveChange(viewIndex)
      },
    })
    timelineRef.current = timeline
    timeline.to(image, { ...transformBetween(currentRect, nextRect), autoAlpha: 1, duration: 0.55, ease: 'power2.out' }, 0)
      .to(detailsRef.current, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 0.12)

    return () => timeline.kill()
  }, [viewIndex, getOriginElement, onActiveChange, setTransitioning])

  const close = useCallback(() => {
    if (closingRef.current) return
    closingRef.current = true
    setTransitioning(true)
    if (soundEnabled) soundManager.play('photoClose')

    const activeIndex = viewIndexRef.current
    const current = rectOf(imageRef.current)
    const origin = rectOf(getOriginElement(activeIndex) ?? visibleOriginRef.current)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    timelineRef.current?.kill()

    if (!current || !origin || reducedMotion) {
      onClose(activeIndex)
      return
    }

    if (prefersCompactMotion()) {
      // Phones: quick fade instead of flying the photograph back into the print.
      const timeline = gsap.timeline({ onComplete: () => onClose(activeIndex) })
      timelineRef.current = timeline
      timeline.to([scrimRef.current, imageRef.current, detailsRef.current], { autoAlpha: 0, duration: 0.22, ease: 'power1.in' }, 0)
        .to([closeRef.current, navigationRef.current], { opacity: 0, duration: 0.15, ease: 'power1.in' }, 0)
      return
    }

    setImageRect(imageRef.current, current, { autoAlpha: 1 })
    const timeline = gsap.timeline({ onComplete: () => onClose(activeIndex) })
    timelineRef.current = timeline
    timeline.to([closeRef.current, navigationRef.current], { opacity: 0, duration: 0.3, ease: 'power1.in' }, 0)
      .to(detailsRef.current, { autoAlpha: 0, y: 8, duration: 0.24, ease: 'power1.in' }, 0)
      .to(scrimRef.current, { autoAlpha: 0, duration: 0.7, ease: 'power1.inOut' }, 0.1)
      .to(imageRef.current, { ...transformBetween(current, origin), autoAlpha: 1, duration: 0.8, ease: 'power3.inOut' }, 0.05)
  }, [getOriginElement, onClose, setTransitioning, soundEnabled])

  const navigate = useCallback((direction) => {
    if (transitioningRef.current || closingRef.current || photos.length < 2) return
    const nextIndex = (viewIndexRef.current + direction + photos.length) % photos.length
    setTransitioning(true)
    if (soundEnabled) soundManager.play('photoSelect')

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || prefersCompactMotion()) {
      viewIndexRef.current = nextIndex
      setViewIndex(nextIndex)
      return
    }

    const timeline = gsap.timeline({
      onComplete: () => {
        viewIndexRef.current = nextIndex
        setViewIndex(nextIndex)
      },
    })
    timelineRef.current = timeline
    timeline.to(imageRef.current, { autoAlpha: 0, duration: 0.24, ease: 'power1.in' }, 0)
      .to(detailsRef.current, { autoAlpha: 0, y: -6, duration: 0.2, ease: 'power1.in' }, 0)
  }, [photos.length, setTransitioning, soundEnabled])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') close()
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        navigate(-1)
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        navigate(1)
      }
      if (event.key === 'Tab' && viewerRef.current) {
        // Keep keyboard focus inside the modal dialog: wrap at either end.
        const focusable = [...viewerRef.current.querySelectorAll('button:not([tabindex="-1"]):not(:disabled)')]
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        const active = document.activeElement
        if (!viewerRef.current.contains(active) || (event.shiftKey && active === first)) {
          event.preventDefault()
          ;(event.shiftKey ? last : first).focus()
        } else if (!event.shiftKey && active === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [close, navigate])

  const previousIndex = (viewIndex + photos.length - 1) % photos.length
  const nextIndex = (viewIndex + 1) % photos.length

  return createPortal(
    <div className="photo-viewer is-transitioning" ref={viewerRef} role="dialog" aria-modal="true" aria-label={viewPhoto.title}>
      <button className="photo-viewer__scrim" ref={scrimRef} type="button" tabIndex={-1} aria-label="Close photograph" onClick={close} />
      <button className="photo-viewer__close" ref={closeRef} type="button" onClick={close} aria-label="Close photograph">
        <X size={19} strokeWidth={1.4} />
        <span>Close</span>
      </button>
      <nav className="photo-viewer__navigation" ref={navigationRef} aria-label="Photograph navigation">
        <button type="button" onClick={() => navigate(-1)} aria-label={`Previous photograph: ${photos[previousIndex].title}`}>
          <ChevronLeft size={20} strokeWidth={1.4} />
        </button>
        <button type="button" onClick={() => navigate(1)} aria-label={`Next photograph: ${photos[nextIndex].title}`}>
          <ChevronRight size={20} strokeWidth={1.4} />
        </button>
      </nav>
      <div className="photo-viewer__layout">
        <div className="photo-viewer__image-slot" ref={slotRef} style={{ aspectRatio: viewPhoto.fullRatio, '--ar': ratioValue(viewPhoto.fullRatio) }}>
          <img className="photo-viewer__placeholder" src={viewPhoto.image} alt="" fetchPriority="low" decoding="async" />
        </div>
        <div className="photo-viewer__details" ref={detailsRef}>
          <p className="photo-viewer__index">{String(viewIndex + 1).padStart(2, '0')} <span>/</span> {String(total).padStart(2, '0')}</p>
          <p className="photo-viewer__category">{viewPhoto.category}</p>
          <h2>{viewPhoto.title}</h2>
          <p className="photo-viewer__description">{viewPhoto.description}</p>
          <span className="photo-viewer__credit">{viewPhoto.year ? `${viewPhoto.year} · ` : ''}A MOMENT, HELD</span>
        </div>
      </div>
      <img className="photo-viewer__transition-image" ref={imageRef} src={viewPhoto.image} alt={viewPhoto.alt} fetchPriority="high" decoding="async" />
    </div>,
    document.body,
  )
}
