import type { AmbientSound } from '../types'

const SOUND_STORAGE_KEY = 'habit-island:sound-enabled'

let sharedAudioCtx: AudioContext | null = null
let activeAmbientNodes: {
  source: AudioBufferSourceNode
  gain: GainNode
  lfo?: OscillatorNode
} | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor()
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume()
  }
  return sharedAudioCtx
}

export function loadSoundPreference(): boolean {
  try {
    const saved = localStorage.getItem(SOUND_STORAGE_KEY)
    return saved === null ? true : saved === 'true'
  } catch {
    return true
  }
}

export function saveSoundPreference(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, String(enabled))
  } catch {
    // ignore storage errors
  }
}

function playTone(freq: number, startOffset: number, duration: number, peakGain = 0.08) {
  const ctx = getAudioContext()
  if (!ctx) return

  const now = ctx.currentTime + startOffset
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, now)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + duration + 0.02)
}

export function playStepTick(enabled: boolean) {
  if (!enabled) return
  playTone(440, 0, 0.1, 0.04)
}

export function playCheckChime(enabled: boolean) {
  if (!enabled) return
  playTone(523.25, 0, 0.16, 0.06) // C5
  playTone(659.25, 0.06, 0.22, 0.055) // E5
}

export function playPerfectDayChord(enabled: boolean) {
  if (!enabled) return
  playTone(523.25, 0, 0.42, 0.05) // C5
  playTone(659.25, 0.07, 0.44, 0.05) // E5
  playTone(783.99, 0.14, 0.48, 0.055) // G5
  playTone(1046.5, 0.22, 0.56, 0.045) // C6
}

export function playTimerCompleteBell(enabled: boolean) {
  if (!enabled) return
  playTone(587.33, 0, 0.55, 0.06) // D5
  playTone(880, 0.18, 0.7, 0.055) // A5
}

export function stopAmbientSound(): void {
  if (!activeAmbientNodes) return
  const { source, gain, lfo } = activeAmbientNodes
  activeAmbientNodes = null
  try {
    const ctx = sharedAudioCtx
    if (ctx) {
      gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12)
      window.setTimeout(() => {
        try {
          source.stop()
          lfo?.stop()
        } catch {
          // already stopped
        }
      }, 320)
    } else {
      source.stop()
      lfo?.stop()
    }
  } catch {
    // ignore cleanup errors
  }
}

export function startAmbientSound(mode: AmbientSound): void {
  stopAmbientSound()
  if (mode === 'off') return

  const ctx = getAudioContext()
  if (!ctx) return

  // Create 4-second looping pink-ish noise buffer
  const sampleRate = ctx.sampleRate
  const length = sampleRate * 4
  const buffer = ctx.createBuffer(1, length, sampleRate)
  const data = buffer.getChannelData(0)

  let b0 = 0
  let b1 = 0
  let b2 = 0
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1
    b0 = 0.997 * b0 + white * 0.029
    b1 = 0.985 * b1 + white * 0.032
    b2 = 0.95 * b2 + white * 0.048
    data[i] = (b0 + b1 + b2 + white * 0.02) * 0.7
  }

  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true

  const filter = ctx.createBiquadFilter()
  const masterGain = ctx.createGain()
  masterGain.gain.setValueAtTime(0.0001, ctx.currentTime)

  let lfo: OscillatorNode | undefined

  if (mode === 'ocean') {
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(360, ctx.currentTime)
    filter.Q.setValueAtTime(0.7, ctx.currentTime)

    // Slow gentle tide swell via LFO on filter frequency & gain
    lfo = ctx.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.setValueAtTime(0.14, ctx.currentTime)
    const lfoFilterGain = ctx.createGain()
    lfoFilterGain.gain.setValueAtTime(210, ctx.currentTime)
    lfo.connect(lfoFilterGain)
    lfoFilterGain.connect(filter.frequency)
    lfo.start()

    masterGain.gain.setTargetAtTime(0.16, ctx.currentTime, 0.35)
  } else if (mode === 'rain') {
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1150, ctx.currentTime)
    filter.Q.setValueAtTime(0.55, ctx.currentTime)
    masterGain.gain.setTargetAtTime(0.1, ctx.currentTime, 0.35)
  } else {
    // breeze
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(520, ctx.currentTime)
    filter.Q.setValueAtTime(1.1, ctx.currentTime)

    lfo = ctx.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.setValueAtTime(0.09, ctx.currentTime)
    const lfoGain = ctx.createGain()
    lfoGain.gain.setValueAtTime(180, ctx.currentTime)
    lfo.connect(lfoGain)
    lfoGain.connect(filter.frequency)
    lfo.start()

    masterGain.gain.setTargetAtTime(0.09, ctx.currentTime, 0.35)
  }

  source.connect(filter)
  filter.connect(masterGain)
  masterGain.connect(ctx.destination)
  source.start()

  activeAmbientNodes = { source, gain: masterGain, lfo }
}
