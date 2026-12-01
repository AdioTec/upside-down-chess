import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Shell from '../components/Shell'
import { createGame } from '../lib/online'
import { onlineEnabled } from '../lib/supabase'
import { getGuest, setGuestName } from '../lib/identity'
import { sfx } from '../lib/sound'
import { store } from '../lib/storage'
import { TIME_CONTROLS, parseTc, tcKey, timeCategory, timeLabel, type TimeControl } from '../lib/timeControls'

export default function Home() {
  const nav = useNavigate()
  const [name, setName] = useState(getGuest().name)
  const [variant, setVariant] = useState<'upside-down' | 'standard'>('upside-down')
  const [color, setColor] = useState<'w' | 'random' | 'b'>('random')
  const [tc, setTcState] = useState<TimeControl>(() => parseTc(store.get('udc.tc')))
  const setTc = (t: TimeControl) => { setTcState(t); store.set('udc.tc', tcKey(t)) }
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const create = async () => {
    setBusy(true); setErr(null)
    try {
      setGuestName(name)
      const id = await createGame({ name: name.trim() || 'Guest', color, variant, initialMs: tc.min * 60 * 1000, incrementMs: tc.inc * 1000 })
      sfx.start()
      nav(`/g/${id}`)
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <Shell>
      <section className="hero">
        <p className="kicker">Same pieces. Flipped board. Total chaos.</p>
        <h2 className="hero-line">Every pawn starts <em>one step</em> from a queen.</h2>
      </section>

      <div className="home-grid">
        <section className="panel play-card">
          <h2>Play a friend</h2>
          <p className="sub">Create a game, send the link, play live. No sign-up needed.</p>
          <label className="field">
            <span>Your name</span>
            <input value={name} maxLength={24} placeholder="Guest" onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="field">
            <span>Mode</span>
            <div className="seg">
              <button className={variant === 'upside-down' ? 'on' : ''} onClick={() => setVariant('upside-down')}>Upside Down</button>
              <button className={variant === 'standard' ? 'on' : ''} onClick={() => setVariant('standard')}>Regular</button>
            </div>
          </div>
          <div className="field">
            <span>Play as</span>
            <div className="seg">
              <button className={color === 'w' ? 'on' : ''} onClick={() => setColor('w')}>White</button>
              <button className={color === 'random' ? 'on' : ''} onClick={() => setColor('random')}>Random</button>
              <button className={color === 'b' ? 'on' : ''} onClick={() => setColor('b')}>Black</button>
            </div>
          </div>
          <div className="field">
            <span>Time · {timeCategory(tc)}{tc.inc ? ` · +${tc.inc}s per move` : ''}</span>
            <div className="seg time">
              {TIME_CONTROLS.map((t) => (
                <button key={tcKey(t)} className={tcKey(tc) === tcKey(t) ? 'on' : ''} onClick={() => setTc(t)}
                  aria-label={t.inc ? `${t.min} minutes plus ${t.inc} seconds per move` : `${t.min} minutes`}>
                  {t.inc ? <>{t.min}<small>+{t.inc}</small></> : <>{t.min}<small> min</small></>}
                </button>
              ))}
            </div>
          </div>
          {onlineEnabled ? (
            <button className="btn primary big" disabled={busy} onClick={create}>{busy ? 'Creating…' : 'Create game link'}</button>
          ) : (
            <p className="note">Online play switches on as soon as the game server is connected. Try pass & play below meanwhile.</p>
          )}
          {err && <p className="error">{err}</p>}
        </section>

        <div className="side-stack">
          <section className="panel">
            <h2>Pass & play</h2>
            <p className="sub">Two players, one device. Great for learning the flipped openings. Uses the {timeLabel(tc.min, tc.inc)} clock you picked.</p>
            <div className="row">
              <Link className="btn" to={`/local/upside-down?tc=${tcKey(tc)}`}>Upside Down</Link>
              <Link className="btn ghost-btn" to={`/local/standard?tc=${tcKey(tc)}`}>Regular</Link>
            </div>
          </section>
          <section className="panel rules">
            <h3>How it plays</h3>
            <ul>
              <li>White's pieces start on rank 8 and pawns on rank 7. Black is mirrored on ranks 1 and 2.</li>
              <li>Pawns still move forward, toward <b>their own</b> back rank, so a pawn promotes the moment the square in front of it opens up.</li>
              <li>No pawn double step and no en passant. Castle along your own back rank.</li>
              <li>Checkmate wins, like always.</li>
            </ul>
          </section>
          <section className="panel soon">
            <h3>Coming next</h3>
            <div className="chips"><span>Accounts & ratings</span><span>Friends & chat</span><span>Bots</span><span>Arcade captures</span></div>
          </section>
        </div>
      </div>
    </Shell>
  )
}
