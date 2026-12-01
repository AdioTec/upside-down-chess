import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Shell from '../components/Shell'
import Board from '../components/Board'
import Clock from '../components/Clock'
import MoveList from '../components/MoveList'
import { Captures, PlayerBar } from '../components/GamePanel'
import { ResultBanner } from './LocalGame'
import { Game, VARIANTS, homeView, material, toPgn, type Color } from '../engine'
import { claimTimeout, gameAction, joinGame, measureServerOffset, sendMove, useLiveGame, type GameAction } from '../lib/online'
import { getGuest, setGuestName } from '../lib/identity'
import { useGameSounds } from '../lib/useGameSounds'
import { sfx } from '../lib/sound'
import { useReview } from '../lib/useReview'
import { useSettings } from '../lib/settings'
import { useConfirmMove } from '../lib/useConfirmMove'
import HintsButton from '../components/HintsButton'
import ConfirmBar from '../components/ConfirmBar'
import GameOver from '../components/GameOver'
import PgnButtons from '../components/PgnButtons'
import QrCode from '../components/QrCode'
import HowToPlay, { hasSeenHowTo } from '../components/HowToPlay'
import { timeLabel } from '../lib/timeControls'

export default function OnlineGame() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const { row, setRow, error, loading, online, refresh } = useLiveGame(id)
  const guest = useMemo(() => getGuest(), [])
  const [offset, setOffset] = useState(0)
  const [pending, setPending] = useState<string | null>(null)
  const [flipped, setFlipped] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [confirmResign, setConfirmResign] = useState(false)

  useEffect(() => { measureServerOffset().then(setOffset).catch(() => {}) }, [])
  const now = () => Date.now() + offset

  const seat: Color | null = row ? (row.white_id === guest.id ? 'w' : row.black_id === guest.id ? 'b' : null) : null
  const variant = VARIANTS[row?.variant ?? 'upside-down'] ?? VARIANTS['upside-down']

  // Drop the optimistic move once the server has it (or has moved past it).
  const serverPly = row?.moves.length ?? 0
  const pendingPly = useRef(0)
  useEffect(() => { if (pending && serverPly > pendingPly.current) setPending(null) }, [serverPly, pending])

  const moves = useMemo(() => (row ? (pending ? [...row.moves, pending] : row.moves) : []), [row, pending])
  const game = useMemo(() => {
    try { return new Game(variant, moves) } catch { return new Game(variant, row?.moves ?? []) }
  }, [variant, moves, row])
  useGameSounds(game)
  const review = useReview(game)
  const settings = useSettings()
  const sendRef = useRef<(uci: string) => void>(() => {})
  const cm = useConfirmMove(game, settings.confirm, (uci) => sendRef.current(uci))
  // Game-over card: confetti only if the game ended while you were watching it.
  const [hideOver, setHideOver] = useState(false)
  const sawLive = useRef(false)
  useEffect(() => { if (row && row.status !== 'finished') { sawLive.current = true; setHideOver(false) } }, [row?.status, row])
  useEffect(() => { sawLive.current = false; setHideOver(false) }, [id])
  const mat = useMemo(() => material(review.view), [review.view])
  const [howto, setHowto] = useState(() => !hasSeenHowTo())

  // Sounds and tab title for game state changes.
  const prevStatus = useRef(row?.status)
  const prevDraw = useRef(row?.draw_offer)
  useEffect(() => {
    if (!row) return
    if (prevStatus.current === 'waiting' && row.status === 'active') sfx.start()
    if (prevStatus.current === 'active' && row.status === 'finished' && !game.end()) sfx.end()
    if (row.draw_offer && row.draw_offer !== seat && prevDraw.current !== row.draw_offer) sfx.notify()
    prevStatus.current = row.status; prevDraw.current = row.draw_offer
  }, [row, seat, game])
  useEffect(() => {
    const yourMove = row?.status === 'active' && seat && game.turn === seat
    document.title = yourMove ? '● Your move · Upside Down Chess' : 'Upside Down Chess'
    return () => { document.title = 'Upside Down Chess' }
  }, [row?.status, seat, game])

  // Both players asked for a rematch: everyone moves to the new game.
  useEffect(() => { if (row?.rematch_id && seat) nav(`/g/${row.rematch_id}`) }, [row?.rematch_id, seat, nav])
  useEffect(() => { setConfirmResign(false); setFlipped(false); setPending(null) }, [id])

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 3500) }

  if (loading) return <Shell><div className="panel center">Loading game…</div></Shell>
  if (error || !row) return (
    <Shell><div className="panel center"><h2>Hmm.</h2><p className="sub">{error ?? 'Game not found.'}</p><Link className="btn" to="/">Back home</Link></div></Shell>
  )

  if (row.status === 'waiting') {
    return seat ? <WaitingRoom id={id} seat={seat} game={game} onCancel={() => act('abort')} />
      : <JoinCard row={row} onJoin={async (name) => {
          setGuestName(name)
          try { setRow(await joinGame(id, name)) } catch (e) { flash((e as Error).message); void refresh() }
        }} />
  }

  async function act(a: GameAction) {
    try { setRow(await gameAction(id, a)) } catch (e) { flash((e as Error).message); void refresh() }
  }

  const active = row.status === 'active'
  // Your own color sits at the bottom (spectators see White at the bottom). Flip swaps that.
  const mine: Color = seat ?? 'w'
  const bottom: Color = flipped ? (mine === 'w' ? 'b' : 'w') : mine
  const orientation = homeView(variant, bottom)
  const turn = game.turn
  const clocksRun = active && !pending && row.moves.length >= 2 && row.turn_started_at
  const runningSince = clocksRun ? Date.parse(row.turn_started_at!) : null

  const onMove = (uci: string) => {
    // A pending move only blocks if the server hasn't caught up with it yet (premoves fire right as it does).
    if (!active || !seat || (pending && row.moves.length <= pendingPly.current)) return
    const ply = row.moves.length
    const next = new Game(variant, [...row.moves, uci])
    const end = next.end()
    pendingPly.current = ply
    setPending(uci)
    sendMove(id, uci, ply, end ? { result: end.result, reason: end.reason } : null)
      .then((r) => { setRow(r); if (r.moves.length === ply) setPending(null) })
      .catch((e) => { setPending(null); flash((e as Error).message); void refresh() })
  }
  sendRef.current = onMove

  const onFlag = () => { setTimeout(() => { claimTimeout(id).then(setRow).catch(() => void refresh()) }, 250) }

  const nameOf = (c: Color) => (c === 'w' ? row.white_name : row.black_name) || 'Guest'
  const idOf = (c: Color) => (c === 'w' ? row.white_id : row.black_id)
  const bar = (c: Color) => {
    const isOnline = idOf(c) ? online.has(idOf(c)!) : false
    return (
      <PlayerBar name={nameOf(c) + (c === seat ? ' (you)' : '')} color={c} active={active && turn === c}
        status={<span className={`presence ${isOnline ? 'on' : ''}`} title={isOnline ? 'Online' : 'Offline'} />}
        clock={<Clock ms={c === 'w' ? row.white_ms : row.black_ms} runningSince={runningSince !== null && turn === c ? runningSince : null}
          now={now} onFlag={onFlag} mine={c === seat} />}
        captures={<Captures pieces={mat.captured[c]} color={c} lead={mat.lead[c]} />} />
    )
  }
  const topColor: Color = bottom === 'w' ? 'b' : 'w'
  const opp: Color | null = seat ? (seat === 'w' ? 'b' : 'w') : null
  const end = row.status === 'finished' && row.end_reason
    ? { result: row.result, reason: row.end_reason } : null
  const tcText = timeLabel(row.initial_ms / 60000, row.increment_ms / 1000)
  const pgn = toPgn(game, { white: nameOf('w'), black: nameOf('b'), result: end?.result ?? null,
    timeControl: `${row.initial_ms / 1000}+${row.increment_ms / 1000}`, date: new Date(row.updated_at), site: location.href })
  const rematchBtn = seat && row.white_id && row.black_id && (
    <button className="btn primary" disabled={row.rematch_offer === seat} onClick={() => act('rematch')}>
      {row.rematch_offer === seat ? 'Rematch sent…' : row.rematch_offer === opp ? 'Accept rematch' : 'Rematch'}
    </button>
  )

  return (
    <Shell>
      <div className="stage">
        <div className="board-col">
          {bar(topColor)}
          <div className="board-wrap">
            <Board game={cm.preview ?? review.view} orientation={orientation}
              canMove={active && seat && review.live && !cm.proposed ? seat : null}
              onMove={cm.onMove} hints={settings.hints} premoves={settings.premoves} />
            {end && !hideOver && review.live && (
              <GameOver result={end.result} reason={end.reason} you={seat} onClose={() => setHideOver(true)} celebrate={sawLive.current}>
                {rematchBtn}
                <Link className="btn ghost-btn" to="/">New game</Link>
                <PgnButtons pgn={pgn} name={`upside-down-chess-${id}`} />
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
            <h2>{variant.name}</h2>
            <span className="tag">{tcText}{seat ? '' : ' · spectating'}</span>
          </div>
          {active && !seat && <p className="sub">You're watching this game live.</p>}
          {active && seat && row.moves.length < 2 && (
            <p className="sub">{turn === seat ? 'Your first move. Clocks start after both sides have moved.' : `Waiting for ${nameOf(turn)}'s first move…`}</p>
          )}
          {end && <ResultBanner result={end.result} reason={end.reason} you={seat} />}
          {active && seat && row.draw_offer === opp && (
            <div className="offer">
              <span>{nameOf(opp!)} offers a draw</span>
              <div className="row">
                <button className="btn small" onClick={() => act('offer_draw')}>Accept</button>
                <button className="btn ghost-btn small" onClick={() => act('decline_draw')}>Decline</button>
              </div>
            </div>
          )}
          <MoveList game={game} at={review.at} onGo={review.go} />
          {active && seat && (
            <div className="row">
              {row.moves.length < 2 ? (
                <button className="btn ghost-btn" onClick={() => act('abort')}>Abort</button>
              ) : (
                <>
                  <button className="btn ghost-btn" disabled={row.draw_offer === seat} onClick={() => act('offer_draw')}>
                    {row.draw_offer === seat ? 'Draw offered' : '½ Offer draw'}
                  </button>
                  {confirmResign ? (
                    <>
                      <button className="btn danger" onClick={() => { setConfirmResign(false); void act('resign') }}>Yes, resign</button>
                      <button className="btn ghost-btn" onClick={() => setConfirmResign(false)}>Keep playing</button>
                    </>
                  ) : <button className="btn ghost-btn" onClick={() => setConfirmResign(true)}>⚑ Resign</button>}
                </>
              )}
            </div>
          )}
          {!active && seat && row.white_id && row.black_id && (
            <div className="row">
              {rematchBtn}
              <Link className="btn ghost-btn" to="/">New game</Link>
            </div>
          )}
          <div className="row">
            <button className="btn ghost-btn small" onClick={() => setFlipped(!flipped)}>Flip board</button>
            <ShareButton label="Copy game link" />
            <HintsButton />
          </div>
          <div className="row"><PgnButtons pgn={pgn} name={`upside-down-chess-${id}`} /></div>
          {toast && <div className="toast">{toast}</div>}
        </aside>
      </div>
      {howto && variant.id === 'upside-down' && <HowToPlay onClose={() => setHowto(false)} />}
    </Shell>
  )
}

function ShareButton({ label }: { label: string }) {
  const [done, setDone] = useState(false)
  return (
    <button className="btn ghost-btn small" onClick={async () => {
      try { await navigator.clipboard.writeText(location.href); setDone(true); setTimeout(() => setDone(false), 2000) } catch { /* ignore */ }
    }}>{done ? 'Copied!' : label}</button>
  )
}

function WaitingRoom({ id, seat, game, onCancel }: { id: string; seat: Color; game: Game; onCancel: () => void }) {
  const link = location.href
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* ignore */ }
  }
  const share = async () => {
    const me = getGuest().name || 'A friend'
    try { await navigator.share({ title: 'Upside Down Chess', text: `${me} challenges you to Upside Down Chess!`, url: link }) } catch { /* cancelled */ }
  }
  return (
    <Shell>
      <div className="stage">
        <div className="board-col">
          <Board game={game} orientation={homeView(game.variant, seat)} canMove={null} onMove={() => {}} />
        </div>
        <aside className="panel invite">
          <h2>Send this link to your friend</h2>
          <p className="sub">The game starts the moment they open it. You play <b>{seat === 'w' ? 'White' : 'Black'}</b>.</p>
          <div className="linkbox"><code>{link}</code></div>
          <div className="qr-row">
            <QrCode text={link} />
            <p className="sub">Friend sitting next to you? They can scan this with their phone camera.</p>
          </div>
          <div className="row">
            <button className="btn primary" onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</button>
            {'share' in navigator && <button className="btn" onClick={share}>Share…</button>}
          </div>
          <div className="waiting"><span className="pulse" /> Waiting for your opponent to join…</div>
          <button className="btn ghost-btn small" onClick={onCancel}>Cancel game</button>
          <p className="sub tiny">Game code: {id}</p>
        </aside>
      </div>
    </Shell>
  )
}

function JoinCard({ row, onJoin }: { row: { white_name: string | null; black_name: string | null; white_id: string | null; variant: string; initial_ms: number; increment_ms: number }; onJoin: (name: string) => Promise<void> }) {
  const [name, setName] = useState(getGuest().name)
  const [busy, setBusy] = useState(false)
  const host = row.white_name || row.black_name || 'A friend'
  const youPlay = row.white_id ? 'Black' : 'White'
  return (
    <Shell>
      <div className="panel center join">
        <p className="kicker">You've been challenged</p>
        <h2>{host} wants to play {VARIANTS[row.variant]?.name ?? 'Upside Down'} Chess</h2>
        <p className="sub">{timeLabel(row.initial_ms / 60000, row.increment_ms / 1000)}{row.increment_ms ? '' : ' each'} · You play <b>{youPlay}</b></p>
        <label className="field">
          <span>Your name</span>
          <input value={name} maxLength={24} placeholder="Guest" onChange={(e) => setName(e.target.value)} autoFocus />
        </label>
        <button className="btn primary big" disabled={busy} onClick={async () => { setBusy(true); await onJoin(name.trim() || 'Guest'); setBusy(false) }}>
          {busy ? 'Joining…' : 'Accept & play'}
        </button>
      </div>
    </Shell>
  )
}
