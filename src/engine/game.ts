import type { Color, EndReason, Move, Position, Result, Square, Variant } from './types'
import { fileOf, opp, rankOf, sqName } from './types'
import { applyMove, inCheck, insufficientMaterial, legalMoves, parseFen, repetitionKey, toUci } from './position'

export interface GameEnd { result: Result; reason: EndReason; winner: Color | null }

export interface PlayedMove { move: Move; uci: string; san: string }

/** Immutable-ish game record built from a variant and a list of UCI moves. */
export class Game {
  readonly variant: Variant
  readonly positions: Position[]
  readonly history: PlayedMove[] = []
  private repCounts = new Map<string, number>()

  constructor(variant: Variant, uciMoves: string[] = []) {
    this.variant = variant
    const start = parseFen(variant.startFen)
    this.positions = [start]
    this.bump(start)
    for (const u of uciMoves) if (!this.play(u)) throw new Error(`Illegal move in record: ${u}`)
  }

  get position(): Position { return this.positions[this.positions.length - 1] }
  get turn(): Color { return this.position.turn }
  get ply(): number { return this.history.length }
  get lastMove(): Move | null { return this.history.at(-1)?.move ?? null }

  private bump(p: Position) {
    const k = repetitionKey(p)
    this.repCounts.set(k, (this.repCounts.get(k) ?? 0) + 1)
  }

  legalMoves(): Move[] { return legalMoves(this.position, this.variant) }
  movesFrom(s: Square): Move[] { return this.legalMoves().filter((m) => m.from === s) }
  inCheck(): boolean { return inCheck(this.position) }

  /** Plays a UCI move (e.g. "e7e8q"). Returns the played move, or null if illegal. */
  play(uci: string): PlayedMove | null {
    const legal = this.legalMoves()
    const m = legal.find((x) => toUci(x) === uci)
    if (!m) return null
    const san = this.san(m, legal)
    const next = applyMove(this.position, m, this.variant)
    const nextLegal = legalMoves(next, this.variant)
    const check = inCheck(next)
    const suffix = check ? (nextLegal.length === 0 ? '#' : '+') : ''
    this.positions.push(next)
    this.bump(next)
    const pm: PlayedMove = { move: m, uci, san: san + suffix }
    this.history.push(pm)
    return pm
  }

  private san(m: Move, legal: Move[]): string {
    if (m.castle) return m.castle === 'k' ? 'O-O' : 'O-O-O'
    const to = sqName(m.to)
    if (m.piece === 'p') {
      const base = m.captured ? `${'abcdefgh'[fileOf(m.from)]}x${to}` : to
      return base + (m.promotion ? `=${m.promotion.toUpperCase()}` : '')
    }
    const rivals = legal.filter((x) => x.piece === m.piece && x.to === m.to && x.from !== m.from)
    let dis = ''
    if (rivals.length) {
      const sameFile = rivals.some((x) => fileOf(x.from) === fileOf(m.from))
      const sameRank = rivals.some((x) => rankOf(x.from) === rankOf(m.from))
      if (!sameFile) dis = 'abcdefgh'[fileOf(m.from)]
      else if (!sameRank) dis = String(rankOf(m.from) + 1)
      else dis = sqName(m.from)
    }
    return m.piece.toUpperCase() + dis + (m.captured ? 'x' : '') + to
  }

  /** Game end by the rules of the board (not clocks or resignations). */
  end(): GameEnd | null {
    const p = this.position
    if (this.legalMoves().length === 0) {
      if (inCheck(p)) {
        const winner = opp(p.turn)
        return { result: winner === 'w' ? '1-0' : '0-1', reason: 'checkmate', winner }
      }
      return { result: '1/2-1/2', reason: 'stalemate', winner: null }
    }
    if (insufficientMaterial(p.board)) return { result: '1/2-1/2', reason: 'insufficient', winner: null }
    if ((this.repCounts.get(repetitionKey(p)) ?? 0) >= 3) return { result: '1/2-1/2', reason: 'threefold', winner: null }
    if (p.halfmove >= 100) return { result: '1/2-1/2', reason: 'fifty', winner: null }
    return null
  }
}

export const REASON_TEXT: Record<EndReason, string> = {
  checkmate: 'by checkmate', stalemate: 'by stalemate', insufficient: 'by insufficient material',
  threefold: 'by threefold repetition', fifty: 'by the 50-move rule', resign: 'by resignation',
  timeout: 'on time', agreement: 'by agreement', abort: 'game aborted',
}
