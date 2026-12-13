// Warm a full-size photograph on intent (hover/focus) so the viewer's flight
// animation never reveals an empty frame. Each source is requested only once.
const preloaded = new Set()

export function preloadImage(src) {
  if (!src || preloaded.has(src)) return
  preloaded.add(src)
  const image = new Image()
  image.decoding = 'async'
  image.src = src
}
