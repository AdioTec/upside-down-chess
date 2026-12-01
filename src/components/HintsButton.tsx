import { setSetting, useSettings } from '../lib/settings'

export default function HintsButton() {
  const { hints } = useSettings()
  return (
    <button className={`btn ghost-btn small toggle ${hints ? 'on' : ''}`} aria-pressed={hints} onClick={() => setSetting('hints', !hints)}>
      Move hints: {hints ? 'On' : 'Off'}
    </button>
  )
}
