import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'

// Opening sequence: the room fades up first (header), then the title block settles in
// line by line, the camera arrives last, and the footer simply fades in.
//
// Only opacity and small transforms are animated, and never on a container whose
// transform is owned by CSS (.intro-copy and .camera-stage move when the gallery
// opens). That keeps a shutter press during the entrance from fighting this tween.
export function useIntroAnimation() {
  const root = useRef(null)

  // Layout effect: the hidden start state is applied before first paint, so the
  // finished layout never flashes before the entrance begins.
  useLayoutEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion || !root.current) return undefined

    const context = gsap.context(() => {
      const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } })

      timeline
        .from('.intro-header', { autoAlpha: 0, y: -8, duration: 1.1, clearProps: 'opacity,visibility,transform' }, 0)
        .from('.intro-copy > *', {
          autoAlpha: 0,
          y: 22,
          duration: 1.25,
          stagger: 0.11,
          clearProps: 'opacity,visibility,transform',
        }, 0.18)
        .from('.camera-stage', { autoAlpha: 0, duration: 1.2, ease: 'power2.out', clearProps: 'opacity,visibility' }, 0.5)
        .from('.camera-image', { y: 26, scale: 0.975, duration: 1.7, clearProps: 'transform' }, 0.5)
        .from('.intro-footer', { autoAlpha: 0, duration: 1, ease: 'power1.out', clearProps: 'opacity,visibility' }, 0.9)
    }, root)

    return () => context.revert()
  }, [])

  return root
}
