import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Shell from '../components/Shell'
import Board from '../components/Board'
import Clock from '../components/Clock'
import MoveList from '../components/MoveList'
import { Captures, PlayerBar } from '../components/GamePanel'
import { Game, REASON_TEXT, VARIANTS, homeView, material, type Color, type EndReason, type Result } from '../engine'
import { useGameSounds } from '../lib/useGameSounds'
import { sfx } from '../lib/sound'
import { useReview } from '../lib/useReview'
import { HintsButton, useMoveHints } from '../lib/prefs'
import HowToPlay, { hasSeenHowTo } from '../components/HowToPlay'
import { TIME_CONTROLS, timeLabel } from '../lib/timeControls'

export default function LocalGame() {
  const { variant = 'upside-down' } = useParams()
  const v = VARIANTS[variant] ?? VARIANTS['upside-down']
  const [params] = useSearchParams()
  const minutes = TIME_CONTROLS.includes(Number(params.get('min'))) ? Number(params.get('min')) : 10
  const INITIAL = minutes * 60 * 1000
  const [howto, setHowto] = useState(() => v.id === 'upside-down' && !hasSeenHowTo())
  const [moves, setMoves] = useState<string[]>([])
  const [clocks, setClocks] = useState({ w: INITIAL, b: INITIAL })
  const [turnStart, setTurnStart] = useState<number | null>(null)
  // The player shown at the bottom. Their own pieces start nearest them.
  const [bottom, setBottom] = useState<Color>('w')
  const [over, setOver] = useState<{ result: Result; reason: EndReason } | null>(null)
  const game = useMemo(() => new Game(v, moves), [v, moves])
  const review = useReview(game)
  const { hints, toggleHints } = useMoveHints()
  const mat = useMemo(() => material(review.view), [review.view])
  useGameSounds(game)

  const end = over ?? game.end()
  const running = !end && moves.length >= 2 ? turnStart : null

  const onMove = (uci: string) => {
    if (end) return
    const now = Date.now()
    if (moves.length >= 2 && turnStart !== null) {
      const c = game.turn
      setClocks((cl) => ({ ...cl, [c]: cl[c] - (now - turnStart) }))
    }
    setTurnStart(now)
    setMoves([...moves, uci])
  }
  const flag = (c: Color) => { setOver({ result: c === 'w' ? '0-1' : '1-0', reason: 'timeout' }); sfx.end() }
  const reset = () => { setMoves([]); setClocks({ w: INITIAL, b: INITIAL }); setTurnStart(null); setOver(null) }

  const bar = (c: Color) => (
    <PlayerBar name={c === 'w' ? 'White' : 'Black'} color={c} active={!end && game.turn === c}
      clock={<Clock ms={clocks[c]} runningSince={running !== null && game.turn === c ? running : null} now={Date.now} onFlag={() => flag(c)} />}
      captures={<Captures pieces={mat.captured[c]} color={c} lead={mat.lead[c]} />} />
  )

  return (
    <Shell>
      <div className="stage">
        <div className="board-col">
          {bar(bottom === 'w' ? 'b' : 'w')}
          <Board game={review.view} orientation={homeView(v, bottom)} canMove={end || !review.live ? null : game.turn} onMove={onMove} hints={hints} />
          {bar(bottom)}
        </div>
        <aside className="panel">
          <div className="panel-head">
            <h2>{v.name} · Pass & play</h2>
            <span className="tag">{timeLabel(minutes)}</span>
          </div>
          {end && <ResultBanner result={end.result} reason={end.reason} />}
          <MoveList game={game} at={review.at} onGo={review.go} />
          <div className="row">
            <button className="btn ghost-btn" onClick={() => setBottom(bottom === 'w' ? 'b' : 'w')}>Flip board</button>
            <button className="btn ghost-btn" disabled={!moves.length} onClick={() => { setMoves(moves.slice(0, -1)); setOver(null) }}>Take back</button>
            <button className="btn" onClick={reset}>New game</button>
          </div>
          <div className="row"><HintsButton on={hints} onToggle={toggleHints} /></div>
          <Link className="sub" to="/">← Back home</Link>
        </aside>
      </div>
      {howto && <HowToPlay onClose={() => setHowto(false)} />}
    </Shell>
  )
}

export function ResultBanner({ result, reason, you }: { result: Result | null; reason: EndReason; you?: Color | null }) {
  let title: string
  if (reason === 'abort' || !result) title = 'Game aborted'
  else if (result === '1/2-1/2') title = 'Draw'
  else {
    const winner: Color = result === '1-0' ? 'w' : 'b'
    title = you ? (you === winner ? 'You win!' : 'You lost') : `${winner === 'w' ? 'White' : 'Black'} wins`
  }
  const tone = !result || reason === 'abort' || result === '1/2-1/2' ? 'draw' : you && ((result === '1-0') !== (you === 'w')) ? 'loss' : 'win'
  return (
    <div className={`result ${tone}`}>
      <strong>{title}</strong>
      {reason !== 'abort' && <span>{result} · {REASON_TEXT[reason]}</span>}
    </div>
  )
}
