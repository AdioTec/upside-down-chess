import type { ReactNode } from 'react'
import type { Color, PieceType } from '../engine'
import { PIECE_VALUE } from '../engine'
import { PieceGlyph } from './Board'

const ORDER: PieceType[] = ['p', 'n', 'b', 'r', 'q']

/** Pieces this player has taken, grouped and sorted by value, plus their +N material lead. */
export function Captures({ pieces, color, lead }: { pieces: PieceType[]; color: Color; lead: number }) {
  const taken: Color = color === 'w' ? 'b' : 'w'
  const groups = ORDER.map((t) => pieces.filter((p) => p === t)).filter((g) => g.length)
  if (!groups.length && !lead) return null
  const total = pieces.reduce((n, t) => n + PIECE_VALUE[t], 0)
  return (
    <div className="captures" aria-label={`Captured ${total} points of material${lead ? `, up ${lead}` : ''}`}>
      {groups.map((g) => (
        <span key={g[0]} className="cap-group">
          {g.map((t, i) => <span key={i} className="cap"><PieceGlyph c={taken} t={t} /></span>)}
        </span>
      ))}
      {lead > 0 && <span className={`lead ${color}`}>+{lead}</span>}
    </div>
  )
}

export function PlayerBar({ name, color, active, clock, status, captures }: {
  name: string; color: Color; active: boolean; clock: ReactNode; status?: ReactNode; captures?: ReactNode
}) {
  return (
    <div className="board-bar">
      <div className="who">
        <div className={`player-chip ${active ? 'turn' : ''} ${color === 'b' ? 'bside' : ''}`}>
          <span className={`swatch ${color}`} />
          <span className="nm">{name}</span>
          {status}
        </div>
        {captures}
      </div>
      {clock}
    </div>
  )
}
