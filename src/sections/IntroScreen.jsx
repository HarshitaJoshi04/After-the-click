import { useEffect, useRef, useState } from 'react'
import { SoundToggle } from '../components/SoundToggle.jsx'
import { CameraExperience } from '../components/CameraExperience.jsx'
import { PhotoFan } from '../components/PhotoFan.jsx'
import { Portfolio } from './Portfolio.jsx'
import { PondRippleCursor } from '../components/PondRippleCursor.jsx'
import { introCopy } from '../data/introCopy.js'
import { photos } from '../data/photos.js'
import { useIntroAnimation } from '../animations/useIntroAnimation.js'
import { soundManager } from '../animations/soundManager.js'

function readSoundPreference() {
  try {
    return window.localStorage.getItem('after-the-click:sound-enabled') === 'true'
  } catch {
    return false
  }
}

export function IntroScreen() {
  const [soundEnabled, setSoundEnabled] = useState(readSoundPreference)
  const [flashVisible, setFlashVisible] = useState(false)
  const [galleryOpen, setGalleryOpen] = useState(false)
  const flashTimer = useRef(null)
  const galleryTimer = useRef(null)
  const introRef = useIntroAnimation()

  useEffect(() => () => {
    window.clearTimeout(flashTimer.current)
    window.clearTimeout(galleryTimer.current)
  }, [])

  // Stop the water layers once the intro is scrolled away; they would otherwise keep
  // compositing full-screen gradients behind the portfolio for the whole visit.
  useEffect(() => {
    const shell = introRef.current
    if (!shell || !('IntersectionObserver' in window)) return undefined
    const observer = new IntersectionObserver(
      ([entry]) => shell.classList.toggle('is-offscreen', !entry.isIntersecting),
      { threshold: 0 },
    )
    observer.observe(shell)
    return () => observer.disconnect()
  }, [introRef])

  useEffect(() => {
    soundManager.setPreference(soundEnabled)
  }, [soundEnabled])

  useEffect(() => () => soundManager.stopAll(), [])

  function toggleSound() {
    const enabled = !soundEnabled
    setSoundEnabled(enabled)
    try {
      window.localStorage.setItem('after-the-click:sound-enabled', String(enabled))
    } catch {
      // Audio remains available for this visit when storage is unavailable.
    }
    if (enabled) soundManager.enableFromUserGesture()
    else soundManager.mute()
  }

  function showFlash() {
    setFlashVisible(false)
    window.clearTimeout(flashTimer.current)
    window.requestAnimationFrame(() => setFlashVisible(true))
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    flashTimer.current = window.setTimeout(() => setFlashVisible(false), reducedMotion ? 90 : 470)
    window.clearTimeout(galleryTimer.current)
    const compact = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches
    galleryTimer.current = window.setTimeout(() => {
      setGalleryOpen(true)
      if (soundEnabled) soundManager.play('galleryReveal')
    }, reducedMotion ? 0 : compact ? 120 : 190)
  }

  return (
    <>
    <main className={`intro-shell min-h-svh bg-ink${galleryOpen ? ' is-gallery-open' : ''}`} ref={introRef}>
      <header className="intro-header" data-intro-reveal>
        <a className="wordmark" href="#top" aria-label="After the Click home">
          <span className="wordmark__initial">H</span>
          <span>HARSHITA JOSHI<br />PHOTOGRAPHY</span>
        </a>
        <nav className="edition-label header-links" aria-label="Sections">
          <a href="#gallery">Gallery</a><a href="#about">About</a><a href="#services">Services</a><a href="#contact">Contact</a>
        </nav>
        <SoundToggle
          enabled={soundEnabled}
          onToggle={toggleSound}
        />
      </header>

      <div className="atmosphere" aria-hidden="true" />
      <div className="caustics" aria-hidden="true" />
      <div className={`capture-flash${flashVisible ? ' is-active' : ''}`} aria-hidden="true" />

      <section className="intro-stage" id="top" aria-labelledby="intro-title">
        <div className="intro-copy" data-intro-reveal aria-hidden={galleryOpen}>
          <p className="eyebrow">AN INTERACTIVE PHOTOGRAPHY EXPERIENCE <span>— 01</span></p>
          <h1 className="intro-title" id="intro-title" aria-label={introCopy.title}>
            AFTER THE<br />CLICK<span className="title-period">.</span>
          </h1>
          <p className="intro-statement">{introCopy.statement}</p>
          <p className="experience-label">{introCopy.experience}</p>
          <p className="byline">{introCopy.byline}</p>
        </div>

        {galleryOpen && (
          <p className="gallery-caption" aria-live="polite">
            AFTER THE CLICK <span>— {String(photos.length).padStart(2, '0')} MOMENTS, HELD</span>
          </p>
        )}

        <PhotoFan isOpen={galleryOpen} soundEnabled={soundEnabled} />

        <figure className="camera-stage" data-intro-reveal>
          <CameraExperience soundEnabled={soundEnabled} onShutter={showFlash} />
          <figcaption>THE MOMENT AFTER THE SHUTTER</figcaption>
        </figure>
      </section>

      <footer className="intro-footer" data-intro-reveal>
        <span>MEMORY / LIGHT / TIME</span>
        <a className="footer-coordinate footer-link" href="#gallery">VIEW THE PORTFOLIO ↓</a>
        <span>© H. JOSHI</span>
      </footer>

    </main>
    <Portfolio soundEnabled={soundEnabled} />
    <PondRippleCursor />
    </>
  )
}
