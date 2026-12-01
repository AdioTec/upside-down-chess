import type { Board, Color, Move, Piece, PieceType, Position, Square, Variant } from './types'
import { fileOf, opp, parseSq, rankOf, sq, sqName } from './types'

export function parseFen(fen: string): Position {
  const [placement, turn, castling, ep, half, full] = fen.trim().split(/\s+/)
  const board: Board = Array(64).fill(null)
  const rows = placement.split('/')
  rows.forEach((row, i) => {
    const rank = 7 - i
    let file = 0
    for (const ch of row) {
      if (/\d/.test(ch)) file += Number(ch)
      else {
        const c: Color = ch === ch.toUpperCase() ? 'w' : 'b'
        board[sq(file, rank)] = { c, t: ch.toLowerCase() as PieceType }
        file++
      }
    }
  })
  return {
    board,
    turn: (turn as Color) || 'w',
    castling: { K: castling.includes('K'), Q: castling.includes('Q'), k: castling.includes('k'), q: castling.includes('q') },
    epSquare: ep && ep !== '-' ? parseSq(ep) : null,
    halfmove: Number(half ?? 0),
    fullmove: Number(full ?? 1),
  }
}

export function toFen(p: Position): string {
  return `${placementKey(p.board)} ${p.turn} ${castleStr(p)} ${p.epSquare === null ? '-' : sqName(p.epSquare)} ${p.halfmove} ${p.fullmove}`
}

function placementKey(board: Board): string {
  const rows: string[] = []
  for (let rank = 7; rank >= 0; rank--) {
    let row = '', empty = 0
    for (let file = 0; file < 8; file++) {
      const pc = board[sq(file, rank)]
      if (!pc) { empty++; continue }
      if (empty) { row += empty; empty = 0 }
      row += pc.c === 'w' ? pc.t.toUpperCase() : pc.t
    }
    if (empty) row += empty
    rows.push(row)
  }
  return rows.join('/')
}

function castleStr(p: Position) {
  const s = (p.castling.K ? 'K' : '') + (p.castling.Q ? 'Q' : '') + (p.castling.k ? 'k' : '') + (p.castling.q ? 'q' : '')
  return s || '-'
}

/** Key used for threefold repetition: placement, side to move, castling, en passant. */
export const repetitionKey = (p: Position) => `${placementKey(p.board)} ${p.turn} ${castleStr(p)} ${p.epSquare ?? '-'}`

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]]

const step = (s: Square, df: number, dr: number): Square | null => {
  const f = fileOf(s) + df, r = rankOf(s) + dr
  return f < 0 || f > 7 || r < 0 || r > 7 ? null : sq(f, r)
}
const pawnDir = (c: Color) => (c === 'w' ? 1 : -1)

export function isAttacked(board: Board, target: Square, by: Color): boolean {
  // Pawns: a pawn of color `by` attacks diagonally forward in its own direction.
  for (const df of [-1, 1]) {
    const s = step(target, df, -pawnDir(by))
    const pc = s !== null ? board[s] : null
    if (pc && pc.c === by && pc.t === 'p') return true
  }
  for (const [df, dr] of KNIGHT) {
    const s = step(target, df, dr); const pc = s !== null ? board[s] : null
    if (pc && pc.c === by && pc.t === 'n') return true
  }
  for (const [df, dr] of KING) {
    const s = step(target, df, dr); const pc = s !== null ? board[s] : null
    if (pc && pc.c === by && pc.t === 'k') return true
  }
  const slide = (dirs: number[][], types: PieceType[]) => {
    for (const [df, dr] of dirs) {
      let s = step(target, df, dr)
      while (s !== null) {
        const pc = board[s]
        if (pc) { if (pc.c === by && types.includes(pc.t)) return true; break }
        s = step(s, df, dr)
      }
    }
    return false
  }
  return slide(ROOK_DIRS, ['r', 'q']) || slide(BISHOP_DIRS, ['b', 'q'])
}

export const kingSquare = (board: Board, c: Color): Square | null => {
  for (let s = 0; s < 64; s++) { const pc = board[s]; if (pc && pc.c === c && pc.t === 'k') return s }
  return null
}

export function inCheck(p: Position, c: Color = p.turn): boolean {
  const k = kingSquare(p.board, c)
  return k !== null && isAttacked(p.board, k, opp(c))
}

const PROMOS: PieceType[] = ['q', 'r', 'b', 'n']

export function pseudoMoves(p: Position, v: Variant): Move[] {
  const out: Move[] = []
  const { board, turn } = p
  for (let from = 0; from < 64; from++) {
    const pc = board[from]
    if (!pc || pc.c !== turn) continue
    const add = (to: Square, extra: Partial<Move> = {}) => {
      const cap = board[to]
      out.push({ from, to, piece: pc.t, ...(cap ? { captured: cap.t } : {}), ...extra })
    }
    if (pc.t === 'p') {
      const dir = pawnDir(turn)
      const promoRank = v.promotionRank[turn]
      const pushPawn = (to: Square, extra: Partial<Move> = {}) => {
        if (rankOf(to) === promoRank) for (const pr of PROMOS) add(to, { ...extra, promotion: pr })
        else add(to, extra)
      }
      const one = step(from, 0, dir)
      if (one !== null && !board[one]) {
        pushPawn(one)
        const dsr = v.pawnDoubleStepRank[turn]
        if (dsr !== null && rankOf(from) === dsr) {
          const two = step(from, 0, 2 * dir)
          if (two !== null && !board[two]) add(two, { doubleStep: true })
        }
      }
      for (const df of [-1, 1]) {
        const to = step(from, df, dir)
        if (to === null) continue
        const t = board[to]
        if (t && t.c !== turn) pushPawn(to)
        else if (!t && v.enPassant && p.epSquare === to) add(to, { enPassant: true, captured: 'p' })
      }
      continue
    }
    if (pc.t === 'n' || pc.t === 'k') {
      for (const [df, dr] of pc.t === 'n' ? KNIGHT : KING) {
        const to = step(from, df, dr)
        if (to === null) continue
        const t = board[to]
        if (!t || t.c !== turn) add(to)
      }
      if (pc.t === 'k') {
        for (const rule of v.castling[turn]) {
          const key = (turn === 'w' ? rule.side.toUpperCase() : rule.side) as 'K' | 'Q' | 'k' | 'q'
          if (!p.castling[key] || from !== rule.kingFrom) continue
          const rook = board[rule.rookFrom]
          if (!rook || rook.c !== turn || rook.t !== 'r') continue
          // Every square between king/rook and their destinations must be empty (other than king and rook themselves).
          const lo = Math.min(rule.kingFrom, rule.kingTo, rule.rookFrom, rule.rookTo)
          const hi = Math.max(rule.kingFrom, rule.kingTo, rule.rookFrom, rule.rookTo)
          let clear = true
          for (let s = lo; s <= hi; s++) if (s !== rule.kingFrom && s !== rule.rookFrom && board[s]) clear = false
          if (!clear) continue
          // King may not castle out of, through, or into check.
          const a = Math.min(rule.kingFrom, rule.kingTo), b = Math.max(rule.kingFrom, rule.kingTo)
          let safe = true
          for (let s = a; s <= b; s++) if (isAttacked(board, s, opp(turn))) safe = false
          if (safe) out.push({ from, to: rule.kingTo, piece: 'k', castle: rule.side })
        }
      }
      continue
    }
    const dirs = pc.t === 'r' ? ROOK_DIRS : pc.t === 'b' ? BISHOP_DIRS : [...ROOK_DIRS, ...BISHOP_DIRS]
    for (const [df, dr] of dirs) {
      let to = step(from, df, dr)
      while (to !== null) {
        const t = board[to]
        if (!t) add(to)
        else { if (t.c !== turn) add(to); break }
        to = step(to, df, dr)
      }
    }
  }
  return out
}

export function applyMove(p: Position, m: Move, v: Variant): Position {
  const board = p.board.slice()
  const pc = board[m.from] as Piece
  board[m.from] = null
  if (m.enPassant) board[sq(fileOf(m.to), rankOf(m.from))] = null
  if (m.castle) {
    const rule = v.castling[p.turn].find((r) => r.side === m.castle)!
    board[rule.rookFrom] = null
    board[rule.kingTo] = pc
    board[rule.rookTo] = { c: p.turn, t: 'r' }
  } else {
    board[m.to] = m.promotion ? { c: p.turn, t: m.promotion } : pc
  }
  const castling = { ...p.castling }
  for (const c of ['w', 'b'] as Color[]) {
    for (const rule of v.castling[c]) {
      const key = (c === 'w' ? rule.side.toUpperCase() : rule.side) as 'K' | 'Q' | 'k' | 'q'
      if (m.from === rule.kingFrom && pc.t === 'k' && pc.c === c) castling[key] = false
      if (m.from === rule.rookFrom || m.to === rule.rookFrom) castling[key] = false
    }
  }
  return {
    board,
    turn: opp(p.turn),
    castling,
    epSquare: m.doubleStep ? (m.from + m.to) / 2 : null,
    halfmove: pc.t === 'p' || m.captured ? 0 : p.halfmove + 1,
    fullmove: p.turn === 'b' ? p.fullmove + 1 : p.fullmove,
  }
}

export function legalMoves(p: Position, v: Variant): Move[] {
  return pseudoMoves(p, v).filter((m) => !inCheck(applyMove(p, m, v), p.turn))
}

export function insufficientMaterial(board: Board): boolean {
  const minors: { t: PieceType; color: number }[] = []
  for (let s = 0; s < 64; s++) {
    const pc = board[s]
    if (!pc || pc.t === 'k') continue
    if (pc.t === 'n' || pc.t === 'b') minors.push({ t: pc.t, color: (fileOf(s) + rankOf(s)) % 2 })
    else return false
  }
  if (minors.length <= 1) return true
  // Only bishops, all on the same square color.
  return minors.every((m) => m.t === 'b') && minors.every((m) => m.color === minors[0].color)
}

export const toUci = (m: Move) => sqName(m.from) + sqName(m.to) + (m.promotion ?? '')
