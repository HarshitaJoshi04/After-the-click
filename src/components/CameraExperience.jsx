import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { soundManager } from '../animations/soundManager.js'
import { useCameraMotion } from '../animations/useCameraMotion.js'

export function CameraExperience({ soundEnabled, onShutter }) {
  const [capturing, setCapturing] = useState(false)
  const capturingRef = useRef(false)
  const resetTimer = useRef(null)
  const { cameraRef, handlePointerMove, resetPointer } = useCameraMotion()

  useEffect(() => () => window.clearTimeout(resetTimer.current), [])

  function handleShutter() {
    if (capturingRef.current) return
    capturingRef.current = true
    setCapturing(true)
    window.clearTimeout(resetTimer.current)
    if (soundEnabled) {
      soundManager.play('mechanical')
      soundManager.play('shutter')
    }
    if (cameraRef.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      && !window.matchMedia('(max-width: 760px), (pointer: coarse)').matches) {
      // The body dips as the button goes down, then springs back. On touch screens the
      // CSS recoil alone carries the effect, so skip the extra GSAP transform.
      gsap.fromTo(cameraRef.current, { scale: 1 }, { scale: 0.972, duration: 0.08, ease: 'power2.out', yoyo: true, repeat: 1, overwrite: 'auto' })
    }
    onShutter()
    resetTimer.current = window.setTimeout(() => {
      capturingRef.current = false
      setCapturing(false)
    }, 520)
  }

  return (
    <div
      className={`camera-experience${capturing ? ' is-capturing' : ''}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
    >
      <div className="camera-visual" ref={cameraRef}>
        <img
          className="camera-image"
          src="/images/camera-studio-1280.webp"
          srcSet="/images/camera-studio-900.webp 900w, /images/camera-studio-1280.webp 1280w"
          sizes="(max-width: 760px) 72vw, (max-width: 1200px) 51vw, 870px"
          width="1280"
          height="853"
          alt="A professional black DSLR camera with a large glass lens"
          draggable="false"
          fetchPriority="high"
        />
        <button
          className="shutter-button"
          type="button"
          aria-label="Take a photograph"
          disabled={capturing}
          onClick={handleShutter}
        >
          <span className="shutter-button__surface" aria-hidden="true" />
        </button>
      </div>
      <span className="visually-hidden" aria-live="polite">
        {capturing ? 'Photograph captured' : ''}
      </span>
    </div>
  )
}
