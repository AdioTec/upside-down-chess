import { useEffect, useState } from 'react'

export function formatMs(ms: number): string {
  const t = Math.max(0, ms)
  const totalS = Math.floor(t / 1000)
  const m = Math.floor(totalS / 60), s = totalS % 60
  if (t < 10_000) return `${s}.${Math.floor((t % 1000) / 100)}`
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Shows remaining time. When `runningSince` is set, counts down from `ms` measured at that moment. */
export default function Clock({ ms, runningSince, now, onFlag }: {
  ms: number; runningSince: number | null; now: () => number; onFlag?: () => void
}) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (runningSince === null) return
    const id = setInterval(() => tick((x) => x + 1), 100)
    return () => clearInterval(id)
  }, [runningSince])
  const left = runningSince === null ? ms : ms - (now() - runningSince)
  useEffect(() => { if (runningSince !== null && left <= 0) onFlag?.() }, [left <= 0, runningSince]) // eslint-disable-line react-hooks/exhaustive-deps
  const cls = ['clock', runningSince !== null ? 'on' : '', left < 60_000 ? 'low' : ''].join(' ')
  return <div className={cls} role="timer">{formatMs(left)}</div>
}
