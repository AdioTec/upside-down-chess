import { store } from './storage'

// Synthesized sounds: no audio files to load. Arcade sound packs can replace these later.
let ctx: AudioContext | null = null
let muted = store.get('udc.muted') === '1'

export const isMuted = () => muted
export function setMuted(m: boolean) { muted = m; store.set('udc.muted', m ? '1' : '0') }

function ac(): AudioContext | null {
  if (muted) return null
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch { return null }
}

function tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0, slideTo?: number) {
  const a = ac(); if (!a) return
  const t = a.currentTime + delay
  const o = a.createOscillator(), g = a.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t)
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02)
}

function noise(dur: number, gain: number) {
  const a = ac(); if (!a) return
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2
  const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter()
  f.type = 'lowpass'; f.frequency.value = 1800
  g.gain.value = gain; s.buffer = buf
  s.connect(f).connect(g).connect(a.destination); s.start()
}

export const sfx = {
  move: () => { tone(520, 0.06, 'triangle', 0.25); tone(260, 0.08, 'sine', 0.2, 0.01) },
  capture: () => { noise(0.22, 0.5); tone(140, 0.25, 'sawtooth', 0.25, 0, 50) },
  check: () => { tone(880, 0.12, 'square', 0.12); tone(1320, 0.18, 'square', 0.1, 0.08) },
  promote: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'triangle', 0.18, i * 0.06)) },
  castle: () => { tone(420, 0.06, 'triangle', 0.22); tone(420, 0.06, 'triangle', 0.22, 0.09) },
  start: () => { [392, 523, 659].forEach((f, i) => tone(f, 0.16, 'triangle', 0.18, i * 0.08)) },
  end: () => { [659, 523, 392, 262].forEach((f, i) => tone(f, 0.22, 'triangle', 0.2, i * 0.1)) },
  tick: () => { tone(1500, 0.03, 'square', 0.06) },
  lowTime: () => { tone(880, 0.09, 'square', 0.12); tone(880, 0.09, 'square', 0.12, 0.14) },
  confirm: () => { tone(660, 0.05, 'sine', 0.12) },
  notify: () => { tone(988, 0.1, 'sine', 0.18); tone(1319, 0.14, 'sine', 0.15, 0.1) },
}
