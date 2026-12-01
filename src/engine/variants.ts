import type { Variant, CastleRule } from './types'
import { parseSq } from './types'

const castle = (side: 'k' | 'q', k: string, kt: string, r: string, rt: string): CastleRule =>
  ({ side, kingFrom: parseSq(k), kingTo: parseSq(kt), rookFrom: parseSq(r), rookTo: parseSq(rt) })

/**
 * Upside Down Chess: the normal setup with the board flipped.
 * White's pieces on rank 8 with pawns on rank 7; Black's pieces on rank 1 with pawns on rank 2.
 * Pawns still move in their normal direction, so every pawn starts one step from promotion.
 * No double step, no en passant. Castling on each side's own back rank.
 */
export const UPSIDE_DOWN: Variant = {
  id: 'upside-down',
  name: 'Upside Down',
  startFen: 'RNBQKBNR/PPPPPPPP/8/8/8/8/pppppppp/rnbqkbnr w KQkq - 0 1',
  pawnDoubleStepRank: { w: null, b: null },
  enPassant: false,
  promotionRank: { w: 7, b: 0 },
  castling: {
    w: [castle('k', 'e8', 'g8', 'h8', 'f8'), castle('q', 'e8', 'c8', 'a8', 'd8')],
    b: [castle('k', 'e1', 'g1', 'h1', 'f1'), castle('q', 'e1', 'c1', 'a1', 'd1')],
  },
}

export const STANDARD: Variant = {
  id: 'standard',
  name: 'Regular',
  startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  pawnDoubleStepRank: { w: 1, b: 6 },
  enPassant: true,
  promotionRank: { w: 7, b: 0 },
  castling: {
    w: [castle('k', 'e1', 'g1', 'h1', 'f1'), castle('q', 'e1', 'c1', 'a1', 'd1')],
    b: [castle('k', 'e8', 'g8', 'h8', 'f8'), castle('q', 'e8', 'c8', 'a8', 'd8')],
  },
}

export const VARIANTS: Record<string, Variant> = {
  [UPSIDE_DOWN.id]: UPSIDE_DOWN,
  [STANDARD.id]: STANDARD,
}
