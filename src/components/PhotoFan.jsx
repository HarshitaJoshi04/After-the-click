import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { photos } from '../data/photos.js'
import { soundManager } from '../animations/soundManager.js'
import { preloadImage } from '../utils/preloadImage.js'
import { PhotoViewer } from './PhotoViewer.jsx'

function getLayout(width) {
  if (width <= 600) return 'mobile'
  if (width <= 1080) return 'tablet'
  return 'desktop'
}

export const PhotoFan = memo(function PhotoFan({ isOpen, soundEnabled }) {
  const fanRef = useRef(null)
  const cardRefs = useRef([])
  const selectionLockRef = useRef(false)
  const [selection, setSelection] = useState(null)

  // Warm the lightweight fan thumbnails while the intro is idle so the reveal never
  // shows blank cards — without decoding fifteen full-size photographs up front.
  useEffect(() => {
    const decode = () => {
      photos.forEach((photo) => {
        const image = new Image()
        image.src = photo.fanImage
        image.decode?.().catch(() => {})
      })
    }

    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(decode, { timeout: 1500 })
      return () => window.cancelIdleCallback(handle)
    }

    const timeout = window.setTimeout(decode, 200)
    return () => window.clearTimeout(timeout)
  }, [])

  useLayoutEffect(() => {
    if (!isOpen || !fanRef.current) return undefined

    const stage = fanRef.current.parentElement
    const cards = [...fanRef.current.querySelectorAll('[data-photo-card]')]
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let timeline
    let revealing = false
    let resizePending = false

    const setFinalPositions = (animate) => {
      const { width, height } = stage.getBoundingClientRect()
      const layout = getLayout(window.innerWidth)
      const positionTweens = cards.map((card, index) => {
        const photo = photos[index]
        const position = photo.position[layout]
        return {
          x: (width * position.x) / 100,
          y: (height * position.y) / 100,
          rotation: photo.rotation[layout],
          xPercent: -50,
          yPercent: -50,
          scale: 1,
          autoAlpha: 1,
        }
      })

      if (!animate || prefersReducedMotion) {
        cards.forEach((card, index) => gsap.set(card, positionTweens[index]))
        return
      }

      // The umbrella opens from behind the camera: the centre prints lead and the
      // ends follow, each settling on a long ease-out with no overshoot. Opacity is
      // a shorter, separate tween so a print is solid well before it lands.
      timeline?.kill()
      revealing = true
      timeline = gsap.timeline({
        onComplete: () => {
          revealing = false
          // A resize during the reveal was deferred; apply it now.
          if (resizePending) {
            resizePending = false
            setFinalPositions(false)
          }
        },
      })
            cards.forEach((card, index) => {
        const { autoAlpha, ...placement } = positionTweens[index]
        const start = ((index * 7) % cards.length) * 0.05
        const { x, y, rotation } = placement
        // Each print slides out from behind the camera, turning as it travels, then settles.
        timeline.fromTo(
          card,
          { x: 0, y: height * 0.37, xPercent: -50, yPercent: -50, rotation: -rotation * 1.6, scale: 0.28, transformOrigin: '50% 50%' },
          { x, y, xPercent: -50, yPercent: -50, duration: 1.25, ease: 'expo.out' },
          start,
        )
        timeline.to(card, { rotation, scale: 1, duration: 1.1, ease: 'back.out(1.25)' }, start)
        timeline.fromTo(card, { autoAlpha: 0 }, { autoAlpha, duration: 0.35, ease: 'power1.out' }, start)
      })
    }

    const context = gsap.context(() => setFinalPositions(true), fanRef)
    const observer = new ResizeObserver(() => {
      // Observers report once on observe(). Placing cards while the reveal is running
      // would flash them at their final spots before their tween starts, so defer.
      if (revealing) {
        resizePending = true
        return
      }
      setFinalPositions(false)
    })
    observer.observe(stage)

    return () => {
      observer.disconnect()
      timeline?.kill()
      context.revert()
    }
  }, [isOpen])

  function selectPhoto(photo, index) {
    if (selectionLockRef.current) return
    const card = cardRefs.current[index]
    if (!card) return
    selectionLockRef.current = true
    if (soundEnabled) soundManager.play('photoSelect')
    setSelection({ photo, index, originElement: card.querySelector('img') })
  }

  const getOriginElement = useCallback((index) => cardRefs.current[index]?.querySelector('img') ?? null, [])

  const updateSelection = useCallback((index) => {
    const card = cardRefs.current[index]
    if (!card) return
    setSelection((current) => current && ({
      ...current,
      photo: photos[index],
      index,
      originElement: card.querySelector('img'),
    }))
  }, [])

  const restoreFan = useCallback((index) => {
    const focusElement = cardRefs.current[index]
    selectionLockRef.current = false
    setSelection(null)
    requestAnimationFrame(() => focusElement?.focus({ preventScroll: true }))
  }, [])

  return (
    <>
      <div
        className={`photo-fan${isOpen ? ' is-open' : ''}${selection ? ' is-viewing' : ''}`}
        ref={fanRef}
        role="group"
        aria-hidden={!isOpen}
        aria-label={`A scattered collection of ${photos.length} photographs`}
      >
        {photos.map((photo, index) => (
          <button
            className={`photo-card${selection?.index === index ? ' is-selected' : ''}`}
            data-photo-card
            key={photo.id}
            type="button"
            style={{ '--photo-order': (index * 7) % photos.length + 1 }}
            ref={(element) => { cardRefs.current[index] = element }}
            onClick={() => selectPhoto(photo, index)}
            onPointerEnter={() => preloadImage(photo.image)}
            onFocus={() => preloadImage(photo.image)}
            aria-label={`View ${photo.title}, ${photo.category}`}
            aria-haspopup="dialog"
            tabIndex={isOpen && !selection ? 0 : -1}
          >
            <img
              src={photo.fanImage}
              alt={photo.alt}
              loading="eager"
              fetchPriority="low"
              decoding="async"
            />
            <span className="photo-card__caption">{photo.title}</span>
            <span className="visually-hidden">Frame {index + 1} of {photos.length}</span>
          </button>
        ))}
      </div>
      {selection && (
        <PhotoViewer
          photo={selection.photo}
          number={selection.index + 1}
          total={photos.length}
          originElement={selection.originElement}
          photos={photos}
          getOriginElement={getOriginElement}
          onActiveChange={updateSelection}
          onClose={restoreFan}
          soundEnabled={soundEnabled}
        />
      )}
    </>
  )
})
