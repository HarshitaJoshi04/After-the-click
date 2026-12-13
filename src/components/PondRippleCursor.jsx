import { useEffect, useRef } from 'react'
import { createPondRipple } from '../effects/pondRipple.js'
import '../styles/pondRipple.css'

// Decorative water-ripple overlay. It holds no React state: pointer movement is
// handled entirely inside the drawing module, so it never causes a re-render.
// Ripples are skipped while the fullscreen viewer is open, where the scrim hides them.
const viewerIsOpen = () => document.querySelector('.photo-viewer') !== null

export function PondRippleCursor() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const ripple = createPondRipple(canvasRef.current, { isPaused: viewerIsOpen })
    return () => ripple.destroy()
  }, [])

  return <canvas ref={canvasRef} className="pond-ripple" aria-hidden="true" />
}
