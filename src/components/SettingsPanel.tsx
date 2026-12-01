import Modal from './Modal'
import Toggle from './Toggle'
import { THEMES, setSetting, useSettings } from '../lib/settings'

export default function SettingsPanel({ onClose }: { onClose: () => void }) {
  const s = useSettings()
  return (
    <Modal title="Settings" onClose={onClose}>
      <div className="field">
        <span>Board</span>
        <div className="themes">
          {THEMES.map((t) => (
            <button key={t.id} className={`theme-pick ${s.theme === t.id ? 'on' : ''}`} data-board={t.id} onClick={() => setSetting('theme', t.id)}>
              <span className="swatches"><i className="l" /><i className="d" /><i className="d" /><i className="l" /></span>
              {t.name}
            </button>
          ))}
        </div>
      </div>
      <div className="switches">
        <Toggle label="Confirm moves" hint="Every move waits for ✓ or ✗ before it's played." on={s.confirm} onChange={(v) => setSetting('confirm', v)} />
        <Toggle label="Move hints" hint="Show the squares a piece can move to." on={s.hints} onChange={(v) => setSetting('hints', v)} />
        <Toggle label="Premoves" hint="Queue your next move while your opponent is thinking." on={s.premoves} onChange={(v) => setSetting('premoves', v)} />
      </div>
      <button className="btn primary" onClick={onClose}>Done</button>
    </Modal>
  )
}
