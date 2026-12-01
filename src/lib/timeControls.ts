/** Time controls offered when creating a game: minutes per side + seconds added per move. */
export interface TimeControl { min: number; inc: number }

export const TIME_CONTROLS: TimeControl[] = [
  { min: 3, inc: 0 }, { min: 3, inc: 2 }, { min: 5, inc: 0 }, { min: 5, inc: 3 },
  { min: 10, inc: 0 }, { min: 10, inc: 5 }, { min: 15, inc: 10 }, { min: 30, inc: 0 },
]
export const DEFAULT_TC: TimeControl = { min: 10, inc: 0 }

export const tcKey = (t: TimeControl) => `${t.min}+${t.inc}`
export const parseTc = (s: string | null): TimeControl => TIME_CONTROLS.find((t) => tcKey(t) === s) ?? DEFAULT_TC

/** Category by estimated game length (minutes + 40 moves of increment), like lichess. */
export function timeCategory(t: TimeControl) {
  const est = t.min * 60 + 40 * t.inc
  return est < 180 ? 'Bullet' : est < 480 ? 'Blitz' : 'Rapid'
}
export const timeLabel = (min: number, incSec = 0) => (incSec ? `${Math.round(min)}+${Math.round(incSec)}` : `${Math.round(min)} min`)
