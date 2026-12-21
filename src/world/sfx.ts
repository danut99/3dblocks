/** Tiny synthesized sounds — no audio files to download. */
let context: AudioContext | null = null
let muted = localStorage.getItem('sprout.muted') === '1'

export const isMuted = () => muted
export function setMuted(value: boolean) {
  muted = value
  localStorage.setItem('sprout.muted', value ? '1' : '0')
}

function tone(frequency: number, start: number, duration: number, type: OscillatorType = 'sine', volume = 0.12) {
  if (!context) return
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, context.currentTime + start)
  gain.gain.setValueAtTime(0.0001, context.currentTime + start)
  gain.gain.exponentialRampToValueAtTime(volume, context.currentTime + start + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + start + duration)
  oscillator.connect(gain).connect(context.destination)
  oscillator.start(context.currentTime + start)
  oscillator.stop(context.currentTime + start + duration + 0.05)
}

function play(notes: [number, number, number, OscillatorType?][]) {
  if (muted) return
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  for (const [frequency, start, duration, type] of notes) tone(frequency, start, duration, type)
}

export const sfx = {
  click: () => play([[660, 0, 0.06, 'triangle']]),
  open: () => play([[520, 0, 0.08, 'triangle'], [780, 0.06, 0.1, 'triangle']]),
  build: () => play([[220, 0, 0.12, 'square'], [330, 0.08, 0.12, 'triangle'], [494, 0.16, 0.18, 'triangle']]),
  achievement: () => play([[523, 0, 0.14], [659, 0.1, 0.14], [784, 0.2, 0.14], [1047, 0.3, 0.3]]),
  portal: () => play([[392, 0, 0.3], [523, 0.1, 0.3], [784, 0.2, 0.5]]),
  step: () => play([[300, 0, 0.05, 'triangle']]),
  turn: () => play([[440, 0, 0.05, 'sine']]),
  jump: () => play([[330, 0, 0.12, 'triangle'], [660, 0.08, 0.12, 'triangle']]),
  collect: () => play([[880, 0, 0.08], [1320, 0.06, 0.12]]),
  bump: () => play([[140, 0, 0.18, 'square'], [110, 0.08, 0.2, 'square']]),
  fail: () => play([[392, 0, 0.18, 'triangle'], [330, 0.15, 0.18, 'triangle'], [262, 0.3, 0.3, 'triangle']]),
}
