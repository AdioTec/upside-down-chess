import { useEffect, useRef } from 'react'
import type { Game } from '../engine'
import { sfx } from './sound'

/** Plays the right sound when a new move lands. */
export function useGameSounds(game: Game) {
  const seen = useRef(game.ply)
  useEffect(() => {
    if (game.ply <= seen.current) { seen.current = game.ply; return }
    seen.current = game.ply
    const pm = game.history.at(-1)!
    if (pm.san.includes('#')) sfx.end()
    else if (pm.san.includes('+')) sfx.check()
    else if (pm.move.promotion) sfx.promote()
    else if (pm.move.captured) sfx.capture()
    else if (pm.move.castle) sfx.castle()
    else sfx.move()
  }, [game])
}
