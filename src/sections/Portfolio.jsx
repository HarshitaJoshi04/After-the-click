import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { photos } from '../data/photos.js'
import { about, contact, services, site } from '../data/portfolio.js'
import { soundManager } from '../animations/soundManager.js'
import { preloadImage } from '../utils/preloadImage.js'
import { PhotoViewer } from '../components/PhotoViewer.jsx'

const links = [['gallery', 'Gallery'], ['about', 'About'], ['services', 'Services'], ['contact', 'Contact']]
const categories = ['ALL', ...new Set(photos.map((photo) => photo.category))]
const YEAR = new Date().getFullYear()
const titleCase = (text) => text.charAt(0) + text.slice(1).toLowerCase()

// Adds .is-visible once a section scrolls into view (one cheap observer, no scroll handlers).
function useReveal(ref) {
  useEffect(() => {
    const nodes = ref.current?.querySelectorAll('[data-reveal]') ?? []
    if (!('IntersectionObserver' in window)) {
      nodes.forEach((node) => node.classList.add('is-visible'))
      return undefined
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [ref])
}

export const Portfolio = memo(function Portfolio({ soundEnabled }) {
  const rootRef = useRef(null)
  const tileRefs = useRef({})
  const [category, setCategory] = useState('ALL')
  const [selection, setSelection] = useState(null)
  const visible = useMemo(
    () => (category === 'ALL' ? photos : photos.filter((photo) => photo.category === category)),
    [category],
  )
  useReveal(rootRef)

  // The portfolio is mounted below the intro from the start, so keep its full-screen
  // caustic and light-shaft layers paused until the section is actually on screen.
  useEffect(() => {
    const root = rootRef.current
    if (!root || !('IntersectionObserver' in window)) return undefined
    const observer = new IntersectionObserver(
      ([entry]) => root.classList.toggle('is-in-view', entry.isIntersecting),
      { threshold: 0 },
    )
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  const getOrigin = useCallback((index) => tileRefs.current[visible[index]?.id]?.querySelector('img') ?? null, [visible])

  const open = (index) => {
    if (soundEnabled) soundManager.play('photoSelect')
    setSelection({ index, origin: getOrigin(index) })
  }
  const updateSelection = useCallback((index) => {
    setSelection((current) => current && ({ ...current, index, origin: getOrigin(index) }))
  }, [getOrigin])
  const close = useCallback((index) => {
    const tile = tileRefs.current[visible[index]?.id]
    setSelection(null)
    requestAnimationFrame(() => tile?.focus({ preventScroll: true }))
  }, [visible])

  return (
    <div className="portfolio" ref={rootRef}>
      <nav className="site-nav" aria-label="Primary">
        <a className="site-nav__brand" href="#top">{site.name}</a>
        <ul>
          {links.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
        </ul>
      </nav>

      <section className="pf-section" id="gallery" aria-labelledby="gallery-title">
        <header className="pf-heading" data-reveal>
          <p className="eyebrow">THE GALLERY</p>
          <h2 id="gallery-title">Fifteen moments, held</h2>
        </header>
        <div className="pf-filters" role="group" aria-label="Photography categories" data-reveal>
          {categories.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
            >
              {name === 'ALL' ? 'All' : titleCase(name)}
            </button>
          ))}
        </div>
        <ul className="pf-grid">
          {visible.map((photo, index) => (
            <li key={photo.id} style={{ '--i': index % 8 }}>
              <button
                type="button"
                className="pf-tile"
                ref={(element) => { tileRefs.current[photo.id] = element }}
                onClick={() => open(index)}
                onPointerEnter={() => preloadImage(photo.image)}
                onFocus={() => preloadImage(photo.image)}
                aria-haspopup="dialog"
                aria-label={`View ${photo.title}, ${photo.category}`}
              >
                <img
                  src={photo.gridImage}
                  srcSet={`${photo.gridImage} 640w, ${photo.image} ${photo.fullWidth}w`}
                  sizes="(max-width: 520px) 100vw, (max-width: 780px) 50vw, (max-width: 1100px) 33vw, 25vw"
                  alt={photo.alt}
                  loading="lazy"
                  decoding="async"
                />
                <span className="pf-tile__meta">
                  <span>{titleCase(photo.category)}</span>
                  <strong>{photo.title}</strong>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="pf-section pf-about" id="about" aria-labelledby="about-title">
        <div className="pf-about__photo" data-reveal>
          <img
            src="/images/photos/harshita-04-grid.webp"
            srcSet="/images/photos/harshita-04-grid.webp 640w, /images/photos/harshita-04.webp 720w"
            sizes="(max-width: 760px) 100vw, 420px"
            alt=""
            loading="lazy"
            decoding="async"
          />
        </div>
        <div className="pf-about__text" data-reveal>
          <p className="eyebrow">ABOUT</p>
          <h2 id="about-title">{about.heading}</h2>
          {about.paragraphs.map((text) => <p key={text}>{text}</p>)}
        </div>
      </section>

      <section className="pf-section" id="services" aria-labelledby="services-title">
        <header className="pf-heading" data-reveal>
          <p className="eyebrow">SERVICES</p>
          <h2 id="services-title">What I photograph</h2>
        </header>
        <ul className="pf-services">
          {services.map((service, index) => (
            <li key={service.title} data-reveal style={{ '--i': index }}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <h3>{service.title}</h3>
              <p>{service.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="pf-section pf-contact" id="contact" aria-labelledby="contact-title">
        <div data-reveal>
          <p className="eyebrow">CONTACT</p>
          <h2 id="contact-title">{contact.heading}</h2>
          <p>{contact.text}</p>
          <a className="pf-button" href={`mailto:${site.email}`}>{site.email}</a>
          {site.instagram && <a className="pf-button pf-button--ghost" href={site.instagram} target="_blank" rel="noreferrer">Instagram</a>}
        </div>
      </section>

      <footer className="pf-footer">
        <span>{site.title}</span>
        <span>© {YEAR} {site.name}</span>
      </footer>

      {selection && visible[selection.index] && (
        <PhotoViewer
          photo={visible[selection.index]}
          number={selection.index + 1}
          total={visible.length}
          originElement={selection.origin}
          photos={visible}
          getOriginElement={getOrigin}
          onActiveChange={updateSelection}
          onClose={close}
          soundEnabled={soundEnabled}
        />
      )}
    </div>
  )
})
