import { useEffect, useMemo, useRef, useState } from 'react'
import { Game } from '../engine'

/**
 * Step back through a game. `view` is the position being looked at; it is the live game unless
 * the player has stepped back. Arrow keys: ← → one move, Home / End (or ↑ ↓) to the start / back to live.
 */
export function useReview(game: Game) {
  const [ply, setPly] = useState<number | null>(null) // null = following the live game
  const total = game.ply
  const live = ply === null || ply >= total
  const at = live ? total : ply!
  const view = useMemo(
    () => (live ? game : new Game(game.variant, game.history.slice(0, at).map((h) => h.uci))),
    [game, live, at],
  )
  const go = (p: number) => setPly(p >= total ? null : Math.max(0, p))

  const ref = useRef({ at, total })
  useEffect(() => { ref.current = { at, total } })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.altKey || e.ctrlKey || e.metaKey) return
      const { at: a, total: n } = ref.current
      const to = e.key === 'ArrowLeft' ? a - 1 : e.key === 'ArrowRight' ? a + 1
        : e.key === 'Home' || e.key === 'ArrowUp' ? 0 : e.key === 'End' || e.key === 'ArrowDown' ? n : null
      if (to === null) return
      e.preventDefault()
      setPly(to >= n ? null : Math.max(0, to))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return { view, at, total, live, go }
}
