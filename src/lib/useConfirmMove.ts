import { useCallback, useEffect, useMemo, useState } from 'react'
import { Game } from '../engine'
import { sfx } from './sound'

/**
 * "Confirm moves" setting: a move is shown on the board but only sent after ✓.
 * Premoves skip confirmation (they have to be instant to be useful).
 */
export function useConfirmMove(game: Game, enabled: boolean, send: (uci: string) => void) {
  const [proposed, setProposed] = useState<string | null>(null)
  useEffect(() => { setProposed(null) }, [game.ply, enabled])
  const preview = useMemo(() => {
    if (!proposed) return null
    try { return new Game(game.variant, [...game.history.map((h) => h.uci), proposed]) } catch { return null }
  }, [game, proposed])
  const onMove = (uci: string, meta?: { premove?: boolean }) => {
    if (enabled && !meta?.premove) { setProposed(uci); sfx.confirm() } else send(uci)
  }
  const confirm = useCallback(() => { if (proposed) { setProposed(null); send(proposed) } }, [proposed, send])
  const cancel = useCallback(() => setProposed(null), [])
  return { proposed: preview ? proposed : null, preview, san: preview?.history.at(-1)?.san ?? '', onMove, confirm, cancel }
}
