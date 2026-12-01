import { describe, expect, it } from 'vitest'
import { Game, STANDARD, UPSIDE_DOWN, applyMove, legalMoves, parseFen, toUci, type Position, type Variant } from './index'

function perft(p: Position, v: Variant, depth: number): number {
  if (depth === 0) return 1
  const ms = legalMoves(p, v)
  if (depth === 1) return ms.length
  let n = 0
  for (const m of ms) n += perft(applyMove(p, m, v), v, depth - 1)
  return n
}

describe('standard chess move generation (perft)', () => {
  it('start position', () => {
    const p = parseFen(STANDARD.startFen)
    expect([1, 2, 3, 4].map((d) => perft(p, STANDARD, d))).toEqual([20, 400, 8902, 197281])
  })
  it('kiwipete (castling, en passant, promotions)', () => {
    const p = parseFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1')
    expect([1, 2, 3].map((d) => perft(p, STANDARD, d))).toEqual([48, 2039, 97862])
  })
  it('position 3 (en passant pins)', () => {
    const p = parseFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1')
    expect([1, 2, 3, 4].map((d) => perft(p, STANDARD, d))).toEqual([14, 191, 2812, 43238])
  })
  it('position 4 (promotions, castling)', () => {
    const p = parseFen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1')
    expect([1, 2, 3].map((d) => perft(p, STANDARD, d))).toEqual([6, 264, 9467])
  })
})

describe('upside down chess rules', () => {
  it('sets up White on ranks 8/7 and Black on ranks 1/2', () => {
    const g = new Game(UPSIDE_DOWN)
    const b = g.position.board
    expect(b[60]).toEqual({ c: 'w', t: 'k' }) // e8
    expect(b[59]).toEqual({ c: 'w', t: 'q' }) // d8
    expect(b[52]).toEqual({ c: 'w', t: 'p' }) // e7
    expect(b[4]).toEqual({ c: 'b', t: 'k' }) // e1
    expect(b[12]).toEqual({ c: 'b', t: 'p' }) // e2
  })
  it('opening moves are only knight jumps (pawns are blocked by their own back rank)', () => {
    const g = new Game(UPSIDE_DOWN)
    const ucis = g.legalMoves().map(toUci).sort()
    expect(ucis).toEqual(['b8a6', 'b8c6', 'g8f6', 'g8h6'])
  })
  it('pawns promote one step forward once the back rank square is free, with no double step', () => {
    const g = new Game(UPSIDE_DOWN, ['b8c6', 'b1c3'])
    const ucis = g.legalMoves().map(toUci)
    expect(ucis).toContain('b7b8q')
    expect(ucis).toContain('b7b8n')
    expect(ucis.some((u) => u.startsWith('b7b6'))).toBe(false)
    g.play('b7b8q')
    expect(g.position.board[57]).toEqual({ c: 'w', t: 'q' })
    expect(g.history[2].san).toBe('b8=Q')
  })
  it('detects checkmate, stalemate and insufficient material', () => {
    const mate = new Game({ ...UPSIDE_DOWN, startFen: '7k/8/6QK/8/8/8/8/8 w - - 0 1' }, ['g6g7'])
    expect(mate.end()?.reason).toBe('checkmate')
    expect(mate.history[0].san).toBe('Qg7#')
    const stale = new Game({ ...UPSIDE_DOWN, startFen: '7k/8/5Q1K/8/8/8/8/8 w - - 0 1' }, ['f6g6'])
    expect(stale.end()?.reason).toBe('stalemate')
    const bare = new Game({ ...UPSIDE_DOWN, startFen: '7k/8/7K/8/8/8/8/8 w - - 0 1' })
    expect(bare.end()?.reason).toBe('insufficient')
  })
  it('castling works when the path is clear', () => {
    const v = { ...UPSIDE_DOWN, startFen: 'R3K2R/8/8/8/8/8/8/r3k2r w KQkq - 0 1' }
    const g = new Game(v)
    const ucis = g.legalMoves().map(toUci)
    expect(ucis).toContain('e8g8')
    expect(ucis).toContain('e8c8')
    g.play('e8g8')
    expect(g.position.board[62]).toEqual({ c: 'w', t: 'k' })
    expect(g.position.board[61]).toEqual({ c: 'w', t: 'r' })
    expect(g.history[0].san).toBe('O-O')
    expect(g.legalMoves().map(toUci)).toContain('e1c1')
  })
  it('detects threefold repetition', () => {
    const g = new Game(UPSIDE_DOWN, ['b8c6', 'b1c3', 'c6b8', 'c3b1', 'b8c6', 'b1c3', 'c6b8', 'c3b1'])
    expect(g.end()?.reason).toBe('threefold')
  })
})

describe('material and orientation', () => {
  it('counts captures and promotions', async () => {
    const { material } = await import('./material')
    // Regular chess: 1.e4 d5 2.exd5 Qxd5 — one pawn each, even.
    let m = material(new Game(STANDARD, ['e2e4', 'd7d5', 'e4d5', 'd8d5']))
    expect(m.captured).toEqual({ w: ['p'], b: ['p'] })
    expect(m.lead).toEqual({ w: 0, b: 0 })
    // 3.Nc3 Qxg2 — Black is up a pawn.
    m = material(new Game(STANDARD, ['e2e4', 'd7d5', 'e4d5', 'd8d5', 'b1c3', 'd5g2']))
    expect(m.lead).toEqual({ w: 0, b: 1 })
  })
  it('promotion swaps the pawn for the new piece', async () => {
    const { material } = await import('./material')
    // Synthetic position: White pawn about to promote.
    const v = { ...STANDARD, startFen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1' }
    const before = material(new Game(v, []))
    const after = material(new Game(v, ['a7a8q']))
    expect(before.lead.w).toBe(1)
    expect(after.lead.w).toBe(9)
  })
  it('puts your own pieces at the bottom', async () => {
    const { homeView } = await import('./material')
    expect(homeView(STANDARD, 'w')).toBe('w')
    expect(homeView(STANDARD, 'b')).toBe('b')
    expect(homeView(UPSIDE_DOWN, 'w')).toBe('b')
    expect(homeView(UPSIDE_DOWN, 'b')).toBe('w')
  })
})

describe('premoves and PGN', () => {
  it('premove targets ignore blockers', async () => {
    const { premoveTargets } = await import('./premove')
    const p = parseFen(STANDARD.startFen)
    // Rook a1 is boxed in but can still premove along its file and rank.
    expect(premoveTargets(p.board, STANDARD, 0).length).toBe(14)
    // e2 pawn: e3, e4, d3, f3
    expect(premoveTargets(p.board, STANDARD, 12).sort((a, b) => a - b)).toEqual([19, 20, 21, 28])
  })
  it('writes PGN', async () => {
    const { toPgn } = await import('./pgn')
    const pgn = toPgn(new Game(STANDARD, ['e2e4', 'e7e5', 'g1f3']), { white: 'A', black: 'B', result: null, date: new Date(2026, 11, 1) })
    expect(pgn).toContain('[Date "2026.12.01"]')
    expect(pgn.trim().endsWith('1. e4 e5 2. Nf3 *')).toBe(true)
    expect(toPgn(new Game(UPSIDE_DOWN, ['b8c6']), { white: 'A', black: 'B' })).toContain('[FEN "' + UPSIDE_DOWN.startFen + '"]')
  })
})
