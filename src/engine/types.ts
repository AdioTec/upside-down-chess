export type Color = 'w' | 'b'
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export interface Piece { c: Color; t: PieceType }
/** Square index 0..63: index = rank * 8 + file, rank 0 is rank "1", file 0 is "a". */
export type Square = number
export type Board = (Piece | null)[]

export interface Move {
  from: Square
  to: Square
  piece: PieceType
  captured?: PieceType
  promotion?: PieceType
  castle?: 'k' | 'q'
  enPassant?: boolean
  doubleStep?: boolean
}

export interface CastleRule {
  side: 'k' | 'q'
  kingFrom: Square
  kingTo: Square
  rookFrom: Square
  rookTo: Square
}

/** A rule set. New variants (regular chess, future arcade modes) are new Variant objects. */
export interface Variant {
  id: string
  name: string
  startFen: string
  /** Rank index (0..7) a pawn of this color may double-step from, or null for no double step. */
  pawnDoubleStepRank: Record<Color, number | null>
  enPassant: boolean
  /** Rank index (0..7) where a pawn of this color promotes. */
  promotionRank: Record<Color, number>
  castling: Record<Color, CastleRule[]>
}

export interface Position {
  board: Board
  turn: Color
  /** Castling rights keyed like FEN: K Q k q. */
  castling: { K: boolean; Q: boolean; k: boolean; q: boolean }
  epSquare: Square | null
  halfmove: number
  fullmove: number
}

export type Result = '1-0' | '0-1' | '1/2-1/2'
export type EndReason =
  | 'checkmate' | 'stalemate' | 'insufficient' | 'threefold' | 'fifty'
  | 'resign' | 'timeout' | 'agreement' | 'abort'

export const opp = (c: Color): Color => (c === 'w' ? 'b' : 'w')
export const fileOf = (s: Square) => s & 7
export const rankOf = (s: Square) => s >> 3
export const sq = (file: number, rank: number) => rank * 8 + file
export const sqName = (s: Square) => 'abcdefgh'[fileOf(s)] + (rankOf(s) + 1)
export const parseSq = (n: string): Square => sq(n.charCodeAt(0) - 97, Number(n[1]) - 1)
