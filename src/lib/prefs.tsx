import { useState } from 'react'
import { store } from './storage'

/** "Move hints" (dots/rings on legal squares). Off unless the player turns them on; remembered per browser. */
export function useMoveHints() {
  const [on, setOn] = useState(() => store.get('udc.hints') === '1')
  const toggle = () => setOn((v) => { store.set('udc.hints', v ? '0' : '1'); return !v })
  return { hints: on, toggleHints: toggle }
}

export function HintsButton({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button className={`btn ghost-btn small toggle ${on ? 'on' : ''}`} aria-pressed={on} onClick={onToggle}>
      Move hints: {on ? 'On' : 'Off'}
    </button>
  )
}
