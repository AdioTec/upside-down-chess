import { useState } from 'react'
import Modal from './Modal'
import { sendFeedback } from '../lib/online'

export default function ReportBug({ onClose }: { onClose: () => void }) {
  const [msg, setMsg] = useState('')
  const [contact, setContact] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [err, setErr] = useState<string | null>(null)
  const send = async () => {
    setState('sending'); setErr(null)
    try { await sendFeedback(msg, contact); setState('sent') } catch (e) { setErr((e as Error).message); setState('idle') }
  }
  return (
    <Modal title="Report a bug" onClose={onClose}>
      {state === 'sent' ? (
        <>
          <p className="sub">Thanks! It's on its way. We read every report.</p>
          <button className="btn primary" onClick={onClose}>Close</button>
        </>
      ) : (
        <>
          <p className="sub">Tell us what happened and what you expected. We'll attach the page you're on automatically.</p>
          <label className="field">
            <span>What went wrong?</span>
            <textarea value={msg} maxLength={4000} rows={5} autoFocus placeholder="e.g. My clock kept running after I moved…" onChange={(e) => setMsg(e.target.value)} />
          </label>
          <label className="field">
            <span>How can we reach you? (optional)</span>
            <input value={contact} maxLength={200} placeholder="Name, email, or Discord" onChange={(e) => setContact(e.target.value)} />
          </label>
          {err && <p className="error">{err}</p>}
          <button className="btn primary" disabled={state === 'sending' || msg.trim().length < 3} onClick={send}>
            {state === 'sending' ? 'Sending…' : 'Send report'}
          </button>
        </>
      )}
    </Modal>
  )
}
