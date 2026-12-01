import { useState, type ReactNode } from 'react'
import Logo from './Logo'
import { isMuted, setMuted } from '../lib/sound'

export default function Shell({ children }: { children: ReactNode }) {
  const [muted, setM] = useState(isMuted())
  return (
    <div className="wrap">
      <header className="top">
        <Logo />
        <button className="icon-btn" onClick={() => { setMuted(!muted); setM(!muted) }} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}>
          {muted ? '🔇' : '🔊'}
        </button>
      </header>
      {children}
    </div>
  )
}
