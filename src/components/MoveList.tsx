import { useEffect, useRef } from 'react'
import type { Game } from '../engine'

export default function MoveList({ game }: { game: Game }) {
  const ref = useRef<HTMLOListElement>(null)
  useEffect(() => { ref.current?.scrollTo({ top: ref.current.scrollHeight }) }, [game.ply])
  const rows = []
  for (let i = 0; i < game.history.length; i += 2) {
    rows.push(
      <li key={i}>
        <span className="n">{i / 2 + 1}.</span>
        <span className={i === game.ply - 1 ? 'mv cur' : 'mv'}>{game.history[i].san}</span>
        <span className={i + 1 === game.ply - 1 ? 'mv cur' : 'mv'}>{game.history[i + 1]?.san ?? ''}</span>
      </li>,
    )
  }
  return (
    <ol className="moves" ref={ref}>
      {rows.length ? rows : <li className="empty">No moves yet. White moves first.</li>}
    </ol>
  )
}
