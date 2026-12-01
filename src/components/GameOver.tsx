import { useState, type ReactNode } from 'react'
import { REASON_TEXT, type Color, type EndReason, type Result } from '../engine'

/** Big result card over the board when a game ends, with confetti for a win. */
export default function GameOver({ result, reason, you, onClose, celebrate, children }: {
  result: Result | null; reason: EndReason; you?: Color | null; onClose: () => void; celebrate: boolean; children: ReactNode
}) {
  let title: string
  let tone: 'win' | 'loss' | 'draw'
  if (reason === 'abort' || !result) { title = 'Game aborted'; tone = 'draw' }
  else if (result === '1/2-1/2') { title = 'Draw'; tone = 'draw' }
  else {
    const winner: Color = result === '1-0' ? 'w' : 'b'
    if (you) { title = you === winner ? 'You win!' : 'You lost'; tone = you === winner ? 'win' : 'loss' }
    else { title = `${winner === 'w' ? 'White' : 'Black'} wins!`; tone = 'win' }
  }
  return (
    <div className="gameover" role="dialog" aria-label={title}>
      {celebrate && tone === 'win' && <Confetti />}
      <div className={`gameover-card ${tone}`}>
        <button className="icon-btn small close" onClick={onClose} aria-label="Look at the board">✕</button>
        <strong>{title}</strong>
        {reason !== 'abort' && <span className="why">{result} · {REASON_TEXT[reason]}</span>}
        <div className="gameover-actions">{children}</div>
      </div>
    </div>
  )
}

const COLORS = ['#3ef2e6', '#ff3db8', '#ffb547', '#ece6f5', '#47f59a']

function Confetti() {
  const [bits] = useState(() => Array.from({ length: 90 }, (_, i) => ({
    left: Math.random() * 100, delay: Math.random() * 0.5, dur: 1.6 + Math.random() * 1.4,
    rot: Math.random() * 720 - 360, drift: Math.random() * 30 - 15, color: COLORS[i % COLORS.length],
    w: 5 + Math.random() * 6, round: Math.random() < 0.3,
  })))
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <i key={i} style={{
          left: `${b.left}%`, background: b.color, width: b.w, height: b.round ? b.w : b.w * 1.8, borderRadius: b.round ? '50%' : 2,
          animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`,
          ['--rot' as string]: `${b.rot}deg`, ['--drift' as string]: `${b.drift}vw`,
        }} />
      ))}
    </div>
  )
}
