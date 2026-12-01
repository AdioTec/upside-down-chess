import { useEffect, useMemo, useRef, useState } from 'react'
import type { Color, Game, Move, PieceType, Square } from '../engine'
import { fileOf, rankOf, toUci } from '../engine'

const GLYPH: Record<PieceType, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const VS = '︎' // text presentation, so glyphs never render as emoji

export function PieceGlyph({ c, t }: { c: Color; t: PieceType }) {
  return <span className={`pc ${c}`}>{GLYPH[t]}{VS}</span>
}

interface Props {
  game: Game
  orientation: Color
  /** Which color the viewer may move right now (null = no moves allowed). */
  canMove: Color | null
  onMove: (uci: string) => void
}

interface Drag { from: Square; x: number; y: number; size: number; started: boolean; sx: number; sy: number }

export default function Board({ game, orientation, canMove, onMove }: Props) {
  const [selected, setSelected] = useState<Square | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [hover, setHover] = useState<Square | null>(null)
  const [promo, setPromo] = useState<Move[] | null>(null)
  const [burst, setBurst] = useState<{ sq: Square; key: number } | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)

  const pos = game.position
  const legal = useMemo(() => (canMove && pos.turn === canMove ? game.legalMoves() : []), [game, pos, canMove])
  const last = game.lastMove
  const checkSq = useMemo(() => {
    if (!game.inCheck()) return null
    return pos.board.findIndex((p) => p?.t === 'k' && p.c === pos.turn)
  }, [game, pos])

  // Capture burst on the target square whenever a capture lands.
  useEffect(() => {
    if (last?.captured) setBurst({ sq: last.to, key: game.ply })
    setSelected(null); setPromo(null)
  }, [game.ply]) // eslint-disable-line react-hooks/exhaustive-deps

  const targets = selected === null ? [] : legal.filter((m) => m.from === selected)

  const squareAt = (clientX: number, clientY: number): Square | null => {
    const el = boardRef.current; if (!el) return null
    const r = el.getBoundingClientRect()
    const col = Math.floor(((clientX - r.left) / r.width) * 8), row = Math.floor(((clientY - r.top) / r.height) * 8)
    if (col < 0 || col > 7 || row < 0 || row > 7) return null
    return orientation === 'w' ? (7 - row) * 8 + col : row * 8 + (7 - col)
  }

  const tryMove = (from: Square, to: Square): boolean => {
    const ms = legal.filter((m) => m.from === from && m.to === to)
    if (!ms.length) return false
    if (ms.length > 1 && ms[0].promotion) { setPromo(ms); return true }
    setSelected(null)
    onMove(toUci(ms[0]))
    return true
  }

  const ownPiece = (s: Square) => { const p = pos.board[s]; return !!p && p.c === canMove && pos.turn === canMove }

  const onPointerDown = (e: React.PointerEvent) => {
    if (promo) return
    const s = squareAt(e.clientX, e.clientY); if (s === null) return
    if (selected !== null && selected !== s && tryMove(selected, s)) return
    if (ownPiece(s)) {
      setSelected(s)
      const size = boardRef.current!.getBoundingClientRect().width / 8
      setDrag({ from: s, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, size, started: false })
      ;(e.target as Element).setPointerCapture?.(e.pointerId)
    } else setSelected(null)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) return
    const started = drag.started || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 4
    setDrag({ ...drag, x: e.clientX, y: e.clientY, started })
    setHover(started ? squareAt(e.clientX, e.clientY) : null)
  }
  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag) return
    const s = squareAt(e.clientX, e.clientY)
    if (drag.started && s !== null && s !== drag.from) tryMove(drag.from, s)
    setDrag(null); setHover(null)
  }

  const cells = []
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const s = orientation === 'w' ? (7 - row) * 8 + col : row * 8 + (7 - col)
    const f = fileOf(s), r = rankOf(s)
    const p = pos.board[s]
    const target = targets.find((m) => m.to === s)
    const cls = ['sq', (r + f) % 2 ? 'light' : 'dark']
    if (last && (last.from === s || last.to === s)) cls.push('last')
    if (selected === s) cls.push('sel')
    if (checkSq === s) cls.push('check')
    if (hover === s && hover !== drag?.from) cls.push('hover')
    if (drag?.started && drag.from === s) cls.push('lift')
    const ga = 80 + ((s * 37) % 11), gb = 140 + ((s * 53) % 50)
    cells.push(
      <div key={s} className={cls.join(' ')} style={{ ['--ga' as string]: `${ga}deg`, ['--gb' as string]: `${gb}deg` }}>
        {col === 0 && <span className="coord r">{r + 1}</span>}
        {row === 7 && <span className="coord f">{'abcdefgh'[f]}</span>}
        {p && <PieceGlyph c={p.c} t={p.t} />}
        {target && (p || target.enPassant ? <span className="ring" /> : <span className="dot" />)}
        {burst && burst.sq === s && <span key={burst.key} className="burst" onAnimationEnd={() => setBurst(null)} />}
      </div>,
    )
  }

  const dragPiece = drag?.started ? pos.board[drag.from] : null

  return (
    <div className="frame">
      <div ref={boardRef} className="board" onPointerDown={onPointerDown} onPointerMove={onPointerMove}
        onPointerUp={onPointerUp} onPointerCancel={() => { setDrag(null); setHover(null) }}>
        {cells}
        {promo && (
          <div className="promo" onPointerDown={(e) => e.stopPropagation()}>
            <div className="promo-box">
              <p>Promote to</p>
              <div className="promo-row">
                {(['q', 'r', 'b', 'n'] as PieceType[]).map((t) => (
                  <button key={t} aria-label={`Promote to ${t}`} onClick={() => {
                    const m = promo.find((x) => x.promotion === t)!
                    setPromo(null); setSelected(null); onMove(toUci(m))
                  }}><PieceGlyph c={pos.turn} t={t} /></button>
                ))}
              </div>
              <button className="btn ghost-btn small" onClick={() => setPromo(null)}>Cancel</button>
            </div>
          </div>
        )}
      </div>
      {dragPiece && drag && (
        <div className="ghost" style={{ left: drag.x, top: drag.y, width: drag.size, height: drag.size }}>
          <PieceGlyph c={dragPiece.c} t={dragPiece.t} />
        </div>
      )}
    </div>
  )
}
