import { useEffect, useRef } from 'react'
import gsap from 'gsap'

export function useCameraMotion() {
  const cameraRef = useRef(null)
  const motionRef = useRef(null)

  useEffect(() => {
    if (
      !cameraRef.current ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    ) {
      return undefined
    }

    const context = gsap.context(() => {
      const rotateX = gsap.quickTo(cameraRef.current, 'rotationX', {
        duration: 0.7,
        ease: 'power3.out',
      })
      const rotateY = gsap.quickTo(cameraRef.current, 'rotationY', {
        duration: 0.7,
        ease: 'power3.out',
      })
      const moveX = gsap.quickTo(cameraRef.current, 'x', { duration: 0.7, ease: 'power3.out' })
      const moveY = gsap.quickTo(cameraRef.current, 'y', { duration: 0.7, ease: 'power3.out' })

      motionRef.current = { rotateX, rotateY, moveX, moveY }
    }, cameraRef)

    return () => {
      motionRef.current = null
      context.revert()
    }
  }, [])

  function handlePointerMove(event) {
    if (event.pointerType === 'touch' || !motionRef.current) return

    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width - 0.5
    const y = (event.clientY - bounds.top) / bounds.height - 0.5
    const { rotateX, rotateY, moveX, moveY } = motionRef.current

    rotateX(y * -3)
    rotateY(x * 4)
    moveX(x * 8)
    moveY(y * 6)
  }

  function resetPointer() {
    if (!motionRef.current) return
    motionRef.current.rotateX(0)
    motionRef.current.rotateY(0)
    motionRef.current.moveX(0)
    motionRef.current.moveY(0)
  }

  return { cameraRef, handlePointerMove, resetPointer }
}
