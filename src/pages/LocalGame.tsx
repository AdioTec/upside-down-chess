import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Shell from '../components/Shell'
import Board from '../components/Board'
import Clock from '../components/Clock'
import MoveList from '../components/MoveList'
import { Captures, PlayerBar } from '../components/GamePanel'
import { Game, REASON_TEXT, VARIANTS, homeView, material, toPgn, type Color, type EndReason, type Result } from '../engine'
import { useGameSounds } from '../lib/useGameSounds'
import { sfx } from '../lib/sound'
import { useReview } from '../lib/useReview'
import { useSettings } from '../lib/settings'
import HintsButton from '../components/HintsButton'
import { useConfirmMove } from '../lib/useConfirmMove'
import ConfirmBar from '../components/ConfirmBar'
import GameOver from '../components/GameOver'
import PgnButtons from '../components/PgnButtons'
import HowToPlay, { hasSeenHowTo } from '../components/HowToPlay'
import { parseTc, timeLabel } from '../lib/timeControls'

export default function LocalGame() {
  const { variant = 'upside-down' } = useParams()
  const v = VARIANTS[variant] ?? VARIANTS['upside-down']
  const [params] = useSearchParams()
  const tc = parseTc(params.get('tc'))
  const INITIAL = tc.min * 60 * 1000
  const [howto, setHowto] = useState(() => v.id === 'upside-down' && !hasSeenHowTo())
  const [moves, setMoves] = useState<string[]>([])
  const [clocks, setClocks] = useState({ w: INITIAL, b: INITIAL })
  const [turnStart, setTurnStart] = useState<number | null>(null)
  // The player shown at the bottom. Their own pieces start nearest them.
  const [bottom, setBottom] = useState<Color>('w')
  const [over, setOver] = useState<{ result: Result; reason: EndReason } | null>(null)
  const game = useMemo(() => new Game(v, moves), [v, moves])
  const review = useReview(game)
  const settings = useSettings()
  const mat = useMemo(() => material(review.view), [review.view])
  useGameSounds(game)

  const end = over ?? game.end()
  const running = !end && moves.length >= 2 ? turnStart : null

  const play = useCallback((uci: string) => {
    if (end) return
    const now = Date.now()
    if (moves.length >= 2 && turnStart !== null) {
      const c = game.turn
      setClocks((cl) => ({ ...cl, [c]: cl[c] - (now - turnStart) + tc.inc * 1000 }))
    }
    setTurnStart(now)
    setMoves([...moves, uci])
  }, [end, moves, turnStart, game, tc.inc])
  const cm = useConfirmMove(game, settings.confirm, play)

  // Game-over card: shown when the game ends, confetti only if it ended while you watched.
  const [hideOver, setHideOver] = useState(false)
  const sawLive = useRef(!end)
  useEffect(() => { if (!end) { setHideOver(false); sawLive.current = true } }, [end])
  const pgn = toPgn(game, { white: 'White', black: 'Black', result: end?.result ?? null, timeControl: `${tc.min * 60}+${tc.inc}` })
  const flag = (c: Color) => { setOver({ result: c === 'w' ? '0-1' : '1-0', reason: 'timeout' }); sfx.end() }
  const reset = () => { setMoves([]); setClocks({ w: INITIAL, b: INITIAL }); setTurnStart(null); setOver(null); review.go(0) }

  const bar = (c: Color) => (
    <PlayerBar name={c === 'w' ? 'White' : 'Black'} color={c} active={!end && game.turn === c}
      clock={<Clock ms={clocks[c]} runningSince={running !== null && game.turn === c ? running : null} now={Date.now} onFlag={() => flag(c)} mine />}
      captures={<Captures pieces={mat.captured[c]} color={c} lead={mat.lead[c]} />} />
  )

  return (
    <Shell>
      <div className="stage">
        <div className="board-col">
          {bar(bottom === 'w' ? 'b' : 'w')}
          <div className="board-wrap">
            <Board game={cm.preview ?? review.view} orientation={homeView(v, bottom)}
              canMove={end || !review.live || cm.proposed ? null : game.turn} onMove={cm.onMove} hints={settings.hints} />
            {end && !hideOver && review.live && (
              <GameOver result={end.result} reason={end.reason} onClose={() => setHideOver(true)} celebrate={sawLive.current}>
                <button className="btn primary" onClick={reset}>Play again</button>
                <PgnButtons pgn={pgn} name={`upside-down-chess-${v.id}`} />
              </GameOver>
            )}
          </div>
          <div className="bar-wrap">
            {bar(bottom)}
            {cm.proposed && <ConfirmBar san={cm.san} onConfirm={cm.confirm} onCancel={cm.cancel} />}
          </div>
        </div>
        <aside className="panel">
          <div className="panel-head">
            <h2>{v.name} · Pass & play</h2>
            <span className="tag">{timeLabel(tc.min, tc.inc)}</span>
          </div>
          {end && <ResultBanner result={end.result} reason={end.reason} />}
          <MoveList game={game} at={review.at} onGo={review.go} />
          <div className="row">
            <button className="btn ghost-btn" onClick={() => setBottom(bottom === 'w' ? 'b' : 'w')}>Flip board</button>
            <button className="btn ghost-btn" disabled={!moves.length} onClick={() => { setMoves(moves.slice(0, -1)); setOver(null) }}>Take back</button>
            <button className="btn" onClick={reset}>New game</button>
          </div>
          <div className="row">
            <HintsButton />
            <PgnButtons pgn={pgn} name={`upside-down-chess-${v.id}`} />
          </div>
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
