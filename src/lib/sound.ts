const SOUND_STORAGE_KEY = 'habit-island:sound-enabled'

let sharedAudioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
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
