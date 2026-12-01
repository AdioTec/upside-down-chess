import { useEffect, useMemo, useState } from 'react'
import Modal from './Modal'
import Board from './Board'
import { Game, UPSIDE_DOWN, homeView } from '../engine'
import { store } from '../lib/storage'

const SEEN = 'udc.howto.seen'
const DEMO: { moves: string[]; caption: string }[] = [
  { moves: [], caption: 'Your army starts at the bottom, like always. But your pawns face you.' },
  { moves: ['b8c6'], caption: 'Move 1: only knights can move. Everything else is boxed in.' },
  { moves: ['b8c6', 'b1c3'], caption: 'Black does the same.' },
  { moves: ['b8c6', 'b1c3', 'b7b8q'], caption: 'The knight left a hole on your back row. The pawn steps into it and becomes a queen!' },
]

export const hasSeenHowTo = () => store.get(SEEN) === '1'

export default function HowToPlay({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0)
  const [auto, setAuto] = useState(true)
  useEffect(() => {
    if (!auto) return
    const id = setInterval(() => setStep((s) => (s + 1) % DEMO.length), step === DEMO.length - 1 ? 3200 : 2200)
    return () => clearInterval(id)
  }, [auto, step])
  const game = useMemo(() => new Game(UPSIDE_DOWN, DEMO[step].moves), [step])
  const close = () => { store.set(SEEN, '1'); onClose() }
  const pick = (i: number) => { setAuto(false); setStep(i) }

  return (
    <Modal title="How Upside Down works" onClose={close} wide>
      <div className="howto">
        <div className="howto-demo">
          <div className="mini-board"><Board game={game} orientation={homeView(UPSIDE_DOWN, 'w')} canMove={null} onMove={() => {}} /></div>
          <p className="howto-cap" aria-live="polite">{DEMO[step].caption}</p>
          <div className="dots">
            {DEMO.map((_, i) => <button key={i} className={i === step ? 'on' : ''} onClick={() => pick(i)} aria-label={`Step ${i + 1}`} />)}
          </div>
        </div>
        <ul className="howto-rules">
          <li><b>Pawns move toward you.</b> They promote on your own back row, so every pawn starts one step from a queen.</li>
          <li><b>A pawn is stuck until the piece behind it moves.</b> Move a piece off your back row and the pawn in front of it can promote.</li>
          <li><b>Knights move first.</b> On move one they're the only pieces that can.</li>
          <li><b>Pawns capture diagonally</b>, also toward your back row.</li>
          <li><b>No pawn double step, no en passant.</b> Castling works along your back row as usual.</li>
          <li><b>Checkmate wins.</b> Everything else is regular chess.</li>
        </ul>
      </div>
      <button className="btn primary big" onClick={close}>Got it, let's play</button>
    </Modal>
  )
}
