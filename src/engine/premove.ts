import type { Square, Variant, Board } from './types'
import { fileOf, rankOf, sq } from './types'

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]]

/**
 * Squares a piece could premove to: where it could go if the board changed in its favour.
 * Like lichess, this ignores blockers and checks; the premove is only played if it is legal when the turn comes.
 */
export function premoveTargets(board: Board, variant: Variant, from: Square): Square[] {
  const p = board[from]
  if (!p) return []
  const f0 = fileOf(from), r0 = rankOf(from)
  const out = new Set<Square>()
  const add = (f: number, r: number) => { if (f >= 0 && f < 8 && r >= 0 && r < 8) out.add(sq(f, r)) }
  if (p.t === 'n') KNIGHT.forEach(([df, dr]) => add(f0 + df, r0 + dr))
  if (p.t === 'k') {
    KING.forEach(([df, dr]) => add(f0 + df, r0 + dr))
    for (const rule of variant.castling[p.c]) if (rule.kingFrom === from) { out.add(rule.kingTo); out.add(rule.rookFrom) }
  }
  const rays = p.t === 'r' ? ROOK : p.t === 'b' ? BISHOP : p.t === 'q' ? [...ROOK, ...BISHOP] : []
  for (const [df, dr] of rays) for (let i = 1; i < 8; i++) add(f0 + df * i, r0 + dr * i)
  if (p.t === 'p') {
    const dir = p.c === 'w' ? 1 : -1
    add(f0, r0 + dir); add(f0 - 1, r0 + dir); add(f0 + 1, r0 + dir)
    const ds = variant.pawnDoubleStepRank[p.c]
    if (ds !== null && r0 === ds) add(f0, r0 + 2 * dir)
  }
  out.delete(from)
  return [...out]
}
