import { useSyncExternalStore } from 'react'
import { store } from './storage'

/** Player preferences, remembered in this browser. Accounts will sync these later. */
export interface Settings {
  hints: boolean      // dots on legal squares
  confirm: boolean    // confirm each move with ✓ / ✗
  premoves: boolean   // queue a move during the opponent's turn
  theme: ThemeId
}
export type ThemeId = 'neon' | 'ice' | 'ember' | 'classic'
export const THEMES: { id: ThemeId; name: string }[] = [
  { id: 'neon', name: 'Neon Wood' }, { id: 'ice', name: 'Ice' }, { id: 'ember', name: 'Ember' }, { id: 'classic', name: 'Classic' },
]

const KEY = 'udc.settings'
const DEFAULTS: Settings = { hints: false, confirm: false, premoves: true, theme: 'neon' }

function load(): Settings {
  let s = { ...DEFAULTS }
  try { s = { ...s, ...JSON.parse(store.get(KEY) ?? '{}') } } catch { /* ignore */ }
  if (store.get('udc.hints') === '1') s.hints = true // from the first version of the hints toggle
  if (!THEMES.some((t) => t.id === s.theme)) s.theme = 'neon'
  return s
}

let current = load()
const listeners = new Set<() => void>()
const apply = () => { document.documentElement.dataset.board = current.theme }
apply()

export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  current = { ...current, [k]: v }
  store.set(KEY, JSON.stringify(current))
  store.set('udc.hints', current.hints ? '1' : '0')
  apply()
  listeners.forEach((f) => f())
}

export function useSettings(): Settings {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f) } }, () => current)
}
