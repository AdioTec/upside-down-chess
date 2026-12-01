import { useEffect, useRef } from 'react'
import type { Game } from '../engine'

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={d} fill="currentColor" /></svg>
const FIRST = 'M6 5h2.5v14H6zM19 5v14L9 12z'
const PREV = 'M17 5v14L7 12z'
const NEXT = 'M7 5v14l10-7z'
const LAST = 'M15.5 5H18v14h-2.5zM5 5v14l10-7z'

/** Move list you can click to jump to any position, with ⏮ ◀ ▶ ⏭ controls underneath. */
export default function MoveList({ game, at, onGo }: { game: Game; at: number; onGo: (ply: number) => void }) {
  const ref = useRef<HTMLOListElement>(null)
  const total = game.ply
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('.mv.cur')
    if (el && ref.current) {
      const box = ref.current
      if (el.offsetTop < box.scrollTop || el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight)
        box.scrollTo({ top: el.offsetTop - box.clientHeight / 2 })
    } else ref.current?.scrollTo({ top: ref.current.scrollHeight })
  }, [at, total])
  const cell = (i: number) => {
    const h = game.history[i]
    if (!h) return <span className="mv" />
    return <button className={i + 1 === at ? 'mv cur' : 'mv'} onClick={() => onGo(i + 1)}>{h.san}</button>
  }
  const rows = []
  for (let i = 0; i < total; i += 2) {
    rows.push(<li key={i}><span className="n">{i / 2 + 1}.</span>{cell(i)}{cell(i + 1)}</li>)
  }
  const live = at >= total
  return (
    <div className="movebox">
      <ol className="moves" ref={ref}>
        {rows.length ? rows : <li className="empty">No moves yet. White moves first.</li>}
      </ol>
      <div className="nav" role="group" aria-label="Step through the game">
        <button onClick={() => onGo(0)} disabled={at === 0} aria-label="First move" title="First move (Home)"><Icon d={FIRST} /></button>
        <button onClick={() => onGo(at - 1)} disabled={at === 0} aria-label="Previous move" title="Previous move (←)"><Icon d={PREV} /></button>
        <button onClick={() => onGo(at + 1)} disabled={live} aria-label="Next move" title="Next move (→)"><Icon d={NEXT} /></button>
        <button className={live ? '' : 'go-live'} onClick={() => onGo(total)} disabled={live} aria-label="Back to the current position" title="Current position (End)"><Icon d={LAST} /></button>
      </div>
      {!live && <p className="reviewing">Viewing move {Math.ceil(at / 2) || 'start'}{at ? (at % 2 ? ' (White)' : ' (Black)') : ''}. <button onClick={() => onGo(total)}>Back to game</button></p>}
    </div>
  )
}
