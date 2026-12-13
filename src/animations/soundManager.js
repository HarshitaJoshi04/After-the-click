import ambientUrl from '../assets/audio/ambient-loop.mp3'
import galleryRevealUrl from '../assets/audio/gallery-reveal.wav'
import mechanicalUrl from '../assets/audio/mechanical.wav'
import photoCloseUrl from '../assets/audio/photo-close.wav'
import photoSelectUrl from '../assets/audio/photo-select.wav'
import shutterUrl from '../assets/audio/shutter.wav'

const soundAssets = {
  ambient: ambientUrl,
  galleryReveal: galleryRevealUrl,
  mechanical: mechanicalUrl,
  photoClose: photoCloseUrl,
  photoSelect: photoSelectUrl,
  shutter: shutterUrl,
}

const effectVolumes = {
  galleryReveal: 0.34,
  mechanical: 0.42,
  photoClose: 0.3,
  photoSelect: 0.3,
  shutter: 0.48,
}

const decodedBuffers = new Map()
const effectQueue = []
let audioContext
let masterGain
let soundEnabled = false
let activeEffect
let effectPumpBusy = false
let effectGeneration = 0
let ambientGeneration = 0
let ambientSource
let ambientGain
const masterVolume = 0.68

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const AudioContextClass = window.AudioContext || window.webkitAudioContext
  if (!AudioContextClass) return null

  if (!audioContext) {
    audioContext = new AudioContextClass()
    masterGain = audioContext.createGain()
    masterGain.gain.value = soundEnabled ? masterVolume : 0
    masterGain.connect(audioContext.destination)
  }

  return audioContext
}

function setMasterLevel() {
  if (!audioContext || !masterGain) return
  const now = audioContext.currentTime
  masterGain.gain.cancelScheduledValues(now)
  masterGain.gain.setTargetAtTime(soundEnabled ? masterVolume : 0, now, 0.035)
}

function prepareSounds() {
  const context = getAudioContext()
  if (!context) return
  Object.keys(soundAssets).forEach((name) => { void loadBuffer(name, context) })
}

function loadBuffer(name, context) {
  if (decodedBuffers.has(name)) return decodedBuffers.get(name)

  const request = fetch(soundAssets[name])
    .then((response) => {
      if (!response.ok) throw new Error(`Audio asset unavailable: ${name}`)
      return response.arrayBuffer()
    })
    .then((data) => context.decodeAudioData(data))
    .catch(() => {
      decodedBuffers.delete(name)
      return null
    })

  decodedBuffers.set(name, request)
  return request
}

function pumpEffects() {
  if (effectPumpBusy || activeEffect || !soundEnabled || effectQueue.length === 0) return
  const context = getAudioContext()
  if (!context) return

  effectPumpBusy = true
  const generation = effectGeneration
  const name = effectQueue.shift()
  let source

  const playNext = async () => {
    try {
      if (context.state === 'suspended') await context.resume()
      const buffer = await loadBuffer(name, context)
      if (!buffer || !soundEnabled || generation !== effectGeneration) return

      source = context.createBufferSource()
      const gain = context.createGain()
      source.buffer = buffer
      gain.gain.value = effectVolumes[name] ?? 0.32
      source.connect(gain).connect(masterGain)
      activeEffect = source
      source.onended = () => {
        if (activeEffect === source) activeEffect = undefined
        source.disconnect()
        gain.disconnect()
        pumpEffects()
      }
      source.start()
    } catch {
      // A sound failure never blocks the photograph experience.
      if (activeEffect === source) activeEffect = undefined
      try {
        source?.disconnect()
      } catch {
        // The source may not have started.
      }
    } finally {
      effectPumpBusy = false
      if (!activeEffect) pumpEffects()
    }
  }

  void playNext()
}

function stopEffects() {
  effectGeneration += 1
  effectQueue.length = 0
  const source = activeEffect
  activeEffect = undefined
  if (source) {
    try {
      source.stop()
      source.disconnect()
    } catch {
      // The source may have already ended.
    }
  }
}

function stopAmbient() {
  ambientGeneration += 1
  if (!ambientSource) return

  const source = ambientSource
  const gain = ambientGain
  ambientSource = undefined
  ambientGain = undefined

  try {
    const now = audioContext.currentTime
    gain.gain.cancelScheduledValues(now)
    gain.gain.setTargetAtTime(0, now, 0.06)
    source.stop(now + 0.24)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
    }
  } catch {
    source.disconnect()
  }
}

async function startAmbient(context) {
  if (!context || ambientSource || !soundEnabled) return
  const generation = ++ambientGeneration
  const buffer = await loadBuffer('ambient', context)
  if (!buffer || !soundEnabled || generation !== ambientGeneration || ambientSource) return

  try {
    const source = context.createBufferSource()
    const gain = context.createGain()
    source.buffer = buffer
    source.loop = true
    gain.gain.value = 0.16
    source.connect(gain).connect(masterGain)
    ambientSource = source
    ambientGain = gain
    source.start()
  } catch {
    ambientSource = undefined
    ambientGain = undefined
  }
}

export const soundManager = {
  setPreference(enabled) {
    soundEnabled = Boolean(enabled)
    setMasterLevel()
    if (soundEnabled) {
      // Decode the bank while the intro plays; the context stays suspended until a
      // gesture, but the buffers are ready by the first shutter.
      prepareSounds()
    } else {
      stopEffects()
      stopAmbient()
    }
  },

  enableFromUserGesture() {
    soundEnabled = true
    setMasterLevel()
    const context = getAudioContext()
    if (!context) return

    if (context.state === 'suspended') void context.resume().catch(() => {})
    prepareSounds()
    void startAmbient(context)
  },

  mute() {
    soundEnabled = false
    setMasterLevel()
    stopEffects()
    stopAmbient()
  },

  play(name) {
    if (!soundEnabled || !Object.hasOwn(soundAssets, name) || name === 'ambient') return
    if (effectQueue.length >= 6) effectQueue.splice(0, effectQueue.length - 5)
    effectQueue.push(name)
    pumpEffects()
  },

  stopAll() {
    stopEffects()
    stopAmbient()
  },
}
