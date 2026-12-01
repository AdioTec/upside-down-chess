import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Color, Game, Move, PieceType, Square } from '../engine'
import { fileOf, premoveTargets, rankOf, toUci } from '../engine'

const GLYPH: Record<PieceType, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const VS = '︎' // text presentation, so glyphs never render as emoji

export function PieceGlyph({ c, t, className = '', style }: { c: Color; t: PieceType; className?: string; style?: CSSProperties }) {
  return <span className={`pc ${c} ${className}`} style={style}>{GLYPH[t]}{VS}</span>
}

type MarkColor = 'amber' | 'cyan' | 'magenta'
interface Arrow { from: Square; to: Square; color: MarkColor }
interface Circle { sq: Square; color: MarkColor }
interface Slide { ply: number; moves: { from: Square; to: Square }[] }
const markColor = (e: { shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean }): MarkColor =>
  e.shiftKey ? 'cyan' : e.ctrlKey || e.altKey || e.metaKey ? 'magenta' : 'amber'

interface Props {
  game: Game
  orientation: Color
  /** Which color the viewer may move right now (null = no moves allowed). */
  canMove: Color | null
  onMove: (uci: string, meta?: { premove?: boolean }) => void
  /** Show dots/rings on the squares the selected piece can move to. */
  hints?: boolean
  /** Let the viewer queue a move while it is the opponent's turn. */
  premoves?: boolean
}

interface Drag { from: Square; x: number; y: number; size: number; started: boolean; sx: number; sy: number }

export default function Board({ game, orientation, canMove, onMove, hints = false, premoves = false }: Props) {
  const [selected, setSelected] = useState<Square | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [hover, setHover] = useState<Square | null>(null)
  const [promo, setPromo] = useState<Move[] | null>(null)
  const [burst, setBurst] = useState<{ sq: Square; key: number } | null>(null)
  const [slide, setSlide] = useState<Slide | null>(null)
  const [arrows, setArrows] = useState<Arrow[]>([])
  const [circles, setCircles] = useState<Circle[]>([])
  const [rightFrom, setRightFrom] = useState<{ sq: Square; color: MarkColor } | null>(null)
  const [premove, setPremove] = useState<{ from: Square; to: Square } | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const prevPly = useRef(game.ply)
  const dropped = useRef<string | null>(null)

  const pos = game.position
  const legal = useMemo(() => (canMove && pos.turn === canMove ? game.legalMoves() : []), [game, pos, canMove])
  const last = game.lastMove
  const checkSq = useMemo(() => {
    if (!game.inCheck()) return null
    return pos.board.findIndex((p) => p?.t === 'k' && p.c === pos.turn)
  }, [game, pos])

  // Slide the piece (and the rook when castling) whenever exactly one new move lands.
  // Runs before paint so the piece never flashes on its new square. Dropped pieces don't slide.
  useLayoutEffect(() => {
    const forward = game.ply === prevPly.current + 1
    prevPly.current = game.ply
    if (forward && last && dropped.current !== toUci(last)) {
      const moves = [{ from: last.from, to: last.to }]
      if (last.castle) {
        const mover = pos.turn === 'w' ? 'b' : 'w'
        const rule = game.variant.castling[mover].find((r) => r.side === last.castle)
        if (rule) moves.push({ from: rule.rookFrom, to: rule.rookTo })
      }
      setSlide({ ply: game.ply, moves })
    } else setSlide(null)
    dropped.current = null
  }, [game.ply]) // eslint-disable-line react-hooks/exhaustive-deps

  // Capture burst on the target square whenever a capture lands.
  useEffect(() => {
    if (last?.captured) setBurst({ sq: last.to, key: game.ply })
    setSelected(null); setPromo(null); setArrows([]); setCircles([])
  }, [game.ply]) // eslint-disable-line react-hooks/exhaustive-deps

  const colOf = (s: Square) => (orientation === 'w' ? fileOf(s) : 7 - fileOf(s))
  const rowOf = (s: Square) => (orientation === 'w' ? 7 - rankOf(s) : rankOf(s))

  // Premove mode: it's the opponent's turn and the viewer may queue a move.
  const preMode = premoves && canMove !== null && pos.turn !== canMove
  const preTargets = useMemo(
    () => (preMode && selected !== null ? premoveTargets(pos.board, game.variant, selected) : []),
    [preMode, selected, pos, game.variant],
  )
  const targets = selected === null || preMode ? [] : legal.filter((m) => m.from === selected)

  // Play the queued premove the moment it's our turn, if it is legal then. Otherwise drop it.
  useEffect(() => {
    if (!premove) return
    if (canMove === null) { setPremove(null); return }
    if (pos.turn !== canMove) return
    const ms = legal.filter((m) => m.from === premove.from && m.to === premove.to)
    setPremove(null)
    if (ms.length) onMove(toUci(ms.find((m) => m.promotion === 'q') ?? ms[0]), { premove: true })
  }, [game.ply, canMove, legal]) // eslint-disable-line react-hooks/exhaustive-deps

  const squareAt = (clientX: number, clientY: number): Square | null => {
    const el = boardRef.current; if (!el) return null
    const r = el.getBoundingClientRect()
    const col = Math.floor(((clientX - r.left) / r.width) * 8), row = Math.floor(((clientY - r.top) / r.height) * 8)
    if (col < 0 || col > 7 || row < 0 || row > 7) return null
    return orientation === 'w' ? (7 - row) * 8 + col : row * 8 + (7 - col)
  }

  const tryMove = (from: Square, to: Square, dragging = false): boolean => {
    const ms = legal.filter((m) => m.from === from && m.to === to)
    if (!ms.length) return false
    if (ms.length > 1 && ms[0].promotion) { setPromo(ms); return true }
    setSelected(null)
    if (dragging) dropped.current = toUci(ms[0])
    onMove(toUci(ms[0]))
    return true
  }

  const ownPiece = (s: Square) => { const p = pos.board[s]; return !!p && p.c === canMove && pos.turn === canMove }

  const onPointerDown = (e: React.PointerEvent) => {
    if (promo) return
    const s = squareAt(e.clientX, e.clientY); if (s === null) return
    if (e.button === 2) { setRightFrom({ sq: s, color: markColor(e) }); return }
    if (e.button !== 0) return
    if (arrows.length || circles.length) { setArrows([]); setCircles([]) }
    if (preMode) {
      if (selected !== null && selected !== s && preTargets.includes(s)) { setPremove({ from: selected, to: s }); setSelected(null); return }
      const own = pos.board[s]?.c === canMove
      setPremove(null)
      if (own) {
        setSelected(s)
        const size = boardRef.current!.getBoundingClientRect().width / 8
        setDrag({ from: s, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, size, started: false })
        ;(e.target as Element).setPointerCapture?.(e.pointerId)
      } else setSelected(null)
      return
    }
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
    if (e.button === 2) {
      const s = squareAt(e.clientX, e.clientY)
      if (rightFrom && s !== null) {
        const { sq: from, color } = rightFrom
        if (s === from) {
          setCircles((cs) => cs.some((c) => c.sq === s && c.color === color) ? cs.filter((c) => c.sq !== s) : [...cs.filter((c) => c.sq !== s), { sq: s, color }])
        } else {
          setArrows((as) => as.some((a) => a.from === from && a.to === s && a.color === color)
            ? as.filter((a) => !(a.from === from && a.to === s))
            : [...as.filter((a) => !(a.from === from && a.to === s)), { from, to: s, color }])
        }
      }
      setRightFrom(null)
      return
    }
    if (!drag) return
    const s = squareAt(e.clientX, e.clientY)
    if (drag.started && s !== null && s !== drag.from) {
      if (preMode) { if (premoveTargets(pos.board, game.variant, drag.from).includes(s)) { setPremove({ from: drag.from, to: s }); setSelected(null) } }
      else tryMove(drag.from, s, true)
    }
    setDrag(null); setHover(null)
  }

  const pieceAt = (s: Square, c: Color, t: PieceType) => {
    const m = slide?.moves.find((x) => x.to === s)
    if (!m) return <PieceGlyph c={c} t={t} />
    const style = { ['--dx' as string]: colOf(m.from) - colOf(m.to), ['--dy' as string]: rowOf(m.from) - rowOf(m.to) }
    return <PieceGlyph key={`slide-${slide!.ply}`} c={c} t={t} className="slide" style={style} />
  }
  const sliding = new Set(slide?.moves.map((m) => m.to) ?? [])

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
    if (sliding.has(s)) cls.push('moving')
    if (premove && (premove.from === s || premove.to === s)) cls.push('pre')
    const ga = 80 + ((s * 37) % 11), gb = 140 + ((s * 53) % 50)
    cells.push(
      <div key={s} className={cls.join(' ')} style={{ ['--ga' as string]: `${ga}deg`, ['--gb' as string]: `${gb}deg` }}>
        {col === 0 && <span className="coord r">{r + 1}</span>}
        {row === 7 && <span className="coord f">{'abcdefgh'[f]}</span>}
        {p && pieceAt(s, p.c, p.t)}
        {hints && target && (p || target.enPassant ? <span className="ring" /> : <span className="dot" />)}
        {hints && preTargets.includes(s) && <span className="dot pre" />}
        {burst && burst.sq === s && <span key={burst.key} className="burst" onAnimationEnd={() => setBurst(null)} />}
      </div>,
    )
  }

  const dragPiece = drag?.started ? pos.board[drag.from] : null

  return (
    <div className="frame">
      <div ref={boardRef} className="board" onContextMenu={(e) => e.preventDefault()} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
        onPointerUp={onPointerUp} onPointerCancel={() => { setDrag(null); setHover(null) }}>
        {cells}
        {(arrows.length > 0 || circles.length > 0) && (
          <svg className="marks" viewBox="0 0 8 8" aria-hidden="true">
            {circles.map((c) => (
              <circle key={`c${c.sq}`} className={c.color} cx={colOf(c.sq) + .5} cy={rowOf(c.sq) + .5} r={.45} />
            ))}
            {arrows.map((a) => <ArrowMark key={`a${a.from}-${a.to}`} x1={colOf(a.from)} y1={rowOf(a.from)} x2={colOf(a.to)} y2={rowOf(a.to)} color={a.color} />)}
          </svg>
        )}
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

/** An arrow between two board cells (in screen columns/rows). Knight jumps get an L-shaped arrow. */
function ArrowMark({ x1, y1, x2, y2, color }: { x1: number; y1: number; x2: number; y2: number; color: MarkColor }) {
  const dx = x2 - x1, dy = y2 - y1
  const knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1)
  const pts: [number, number][] = [[x1 + .5, y1 + .5]]
  if (knight) pts.push(Math.abs(dy) > Math.abs(dx) ? [x1 + .5, y2 + .5] : [x2 + .5, y1 + .5])
  const tip: [number, number] = [x2 + .5, y2 + .5]
  const [px, py] = pts[pts.length - 1]
  const len = Math.hypot(tip[0] - px, tip[1] - py), ux = (tip[0] - px) / len, uy = (tip[1] - py) / len
  const head = .4, half = .22
  const base: [number, number] = [tip[0] - ux * head, tip[1] - uy * head]
  const d = [...pts, base].map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(3)} ${y.toFixed(3)}`).join(' ')
  const poly = [tip, [base[0] - uy * half, base[1] + ux * half], [base[0] + uy * half, base[1] - ux * half]]
    .map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' ')
  return (
    <g className={`arrow ${color}`}>
      <path d={d} />
      <polygon points={poly} />
    </g>
  )
}
