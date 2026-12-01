import type { Color, Piece, PieceType, Variant } from './types'
import { rankOf } from './types'
import type { Game } from './game'
import { parseFen } from './position'

/** Standard piece values. Kings have no value. */
export const PIECE_VALUE: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

export interface Material {
  /** Opponent pieces each color has captured, in the order they were taken. */
  captured: Record<Color, PieceType[]>
  /** Material lead for each color (0 for the side that is even or behind). */
  lead: Record<Color, number>
}

const sum = (board: (Piece | null)[], c: Color) =>
  board.reduce((n, p) => n + (p && p.c === c ? PIECE_VALUE[p.t] : 0), 0)

/**
 * Captured pieces come from the move history. The score comes from the pieces on the board,
 * so promotions count too (a pawn that becomes a queen is worth +8 more).
 */
export function material(game: Game): Material {
  const captured: Record<Color, PieceType[]> = { w: [], b: [] }
  game.history.forEach((pm, i) => {
    if (pm.move.captured) captured[game.positions[i].turn].push(pm.move.captured)
  })
  const diff = sum(game.position.board, 'w') - sum(game.position.board, 'b')
  return { captured, lead: { w: Math.max(0, diff), b: Math.max(0, -diff) } }
}

/**
 * Board orientation that puts this color's own pieces at the bottom.
 * Returns the Board `orientation` value: 'w' shows rank 1 at the bottom, 'b' shows rank 8.
 * In Upside Down chess White starts on rank 8, so White's view is the 'b' orientation.
 */
export function homeView(variant: Variant, c: Color): Color {
  const start = parseFen(variant.startFen)
  const king = start.board.findIndex((p) => p?.t === 'k' && p.c === c)
  return rankOf(king) < 4 ? 'w' : 'b'
}
