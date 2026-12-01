import type { ReactNode } from 'react'
import type { Color } from '../engine'

export function PlayerBar({ name, color, active, clock, status }: {
  name: string; color: Color; active: boolean; clock: ReactNode; status?: ReactNode
}) {
  return (
    <div className="board-bar">
      <div className={`player-chip ${active ? 'turn' : ''} ${color === 'b' ? 'bside' : ''}`}>
        <span className={`swatch ${color}`} />
        <span className="nm">{name}</span>
        {status}
      </div>
      {clock}
    </div>
  )
}
