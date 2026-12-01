import { useEffect } from 'react'

/** ✓ / ✗ shown under the board while a move waits for confirmation. Enter confirms, Esc cancels. */
export default function ConfirmBar({ san, onConfirm, onCancel }: { san: string; onConfirm: () => void; onCancel: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') { e.preventDefault(); onConfirm() }
      if (e.key === 'Escape') { e.preventDefault(); onCancel() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onConfirm, onCancel])
  return (
    <div className="confirm-bar" role="group" aria-label={`Confirm ${san}`}>
      <button className="confirm-no" onClick={onCancel} aria-label="Cancel move">✕</button>
      <span className="confirm-move">{san}</span>
      <button className="confirm-yes" onClick={onConfirm} aria-label="Confirm move">✓</button>
    </div>
  )
}
