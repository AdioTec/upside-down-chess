import { useEffect, useRef, useState } from 'react'
import { sfx } from '../lib/sound'

const LOW = 20_000

export function formatMs(ms: number): string {
  const t = Math.max(0, ms)
  const totalS = Math.floor(t / 1000)
  const m = Math.floor(totalS / 60), s = totalS % 60
  if (t < 10_000) return `${s}.${Math.floor((t % 1000) / 100)}`
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Shows remaining time. When `runningSince` is set, counts down from `ms` measured at that moment. */
export default function Clock({ ms, runningSince, now, onFlag, mine = false }: {
  ms: number; runningSince: number | null; now: () => number; onFlag?: () => void
  /** The viewer's own clock: low-time pulse and tick sounds only play for it. */
  mine?: boolean
}) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (runningSince === null) return
    const id = setInterval(() => tick((x) => x + 1), 100)
    return () => clearInterval(id)
  }, [runningSince])
  const left = runningSince === null ? ms : ms - (now() - runningSince)
  useEffect(() => { if (runningSince !== null && left <= 0) onFlag?.() }, [left <= 0, runningSince]) // eslint-disable-line react-hooks/exhaustive-deps
  // Under 20 seconds on your own running clock: a warning beep once, then a tick every second.
  const sec = Math.ceil(left / 1000)
  const warned = useRef(false)
  useEffect(() => {
    if (!mine || runningSince === null || left <= 0) return
    if (left < LOW) {
      if (!warned.current) { warned.current = true; sfx.lowTime() } else sfx.tick()
    } else warned.current = false
  }, [sec, mine, runningSince !== null]) // eslint-disable-line react-hooks/exhaustive-deps
  const running = runningSince !== null
  const cls = ['clock', running ? 'on' : '', left < 60_000 ? 'low' : '', running && left < LOW ? 'critical' : ''].join(' ')
  return <div className={cls} role="timer">{formatMs(left)}</div>
}
