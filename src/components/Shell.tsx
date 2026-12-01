import { useState, type ReactNode } from 'react'
import Logo from './Logo'
import HowToPlay from './HowToPlay'
import ReportBug from './ReportBug'
import Modal from './Modal'
import SettingsPanel from './SettingsPanel'
import { isMuted, setMuted } from '../lib/sound'
import { useInstall } from '../lib/install'

export default function Shell({ children }: { children: ReactNode }) {
  const [muted, setM] = useState(isMuted())
  const [open, setOpen] = useState<null | 'howto' | 'bug' | 'ios' | 'settings'>(null)
  const { mode, install } = useInstall()
  return (
    <div className="wrap">
      <header className="top">
        <Logo />
        <div className="row">
          {mode && (
            <button className="btn ghost-btn small install" onClick={() => (mode === 'prompt' ? void install() : setOpen('ios'))}>
              ⤓ <span className="long">Get the </span>app
            </button>
          )}
          <button className="icon-btn" onClick={() => setOpen('settings')} aria-label="Settings" title="Settings">
            <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="currentColor" d="M19.4 13a7.5 7.5 0 000-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 00-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 00-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 000 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1l.4 2.6h4l.4-2.6c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 110-7 3.5 3.5 0 010 7z" transform="translate(-1 0)"/></svg>
          </button>
          <button className="icon-btn help" onClick={() => setOpen('howto')} aria-label="How to play" title="How to play">?</button>
          <button className="icon-btn" onClick={() => { setMuted(!muted); setM(!muted) }} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}>
            {muted ? '🔇' : '🔊'}
          </button>
        </div>
      </header>
      {children}
      <footer className="foot">
        <button onClick={() => setOpen('howto')}>How to play</button>
        <span aria-hidden="true">·</span>
        <button onClick={() => setOpen('settings')}>Settings</button>
        <span aria-hidden="true">·</span>
        <button onClick={() => setOpen('bug')}>Report a bug</button>
      </footer>
      {open === 'howto' && <HowToPlay onClose={() => setOpen(null)} />}
      {open === 'bug' && <ReportBug onClose={() => setOpen(null)} />}
      {open === 'settings' && <SettingsPanel onClose={() => setOpen(null)} />}
      {open === 'ios' && (
        <Modal title="Get the app" onClose={() => setOpen(null)}>
          <ol className="steps">
            <li>Tap the <b>Share</b> button <svg className="glyph" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3l4 4-1.4 1.4L13 6.8V15h-2V6.8L9.4 8.4 8 7zM5 10h3v2H6v8h12v-8h-2v-2h3a1 1 0 011 1v10a1 1 0 01-1 1H5a1 1 0 01-1-1V11a1 1 0 011-1z" fill="currentColor"/></svg> at the bottom of Safari (the square with an arrow pointing up).</li>
            <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
            <li>Tap <b>Add</b>. Upside Down Chess now opens full-screen from your home screen.</li>
          </ol>
          <button className="btn primary" onClick={() => setOpen(null)}>Got it</button>
        </Modal>
      )}
    </div>
  )
}
