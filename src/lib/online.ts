import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { getGuest } from './identity'
import type { Color, EndReason, Result } from '../engine'

export interface GameRow {
  id: string
  variant: string
  status: 'waiting' | 'active' | 'finished'
  white_id: string | null
  black_id: string | null
  white_name: string | null
  black_name: string | null
  initial_ms: number
  increment_ms: number
  white_ms: number
  black_ms: number
  moves: string[]
  turn_started_at: string | null
  result: Result | null
  end_reason: EndReason | null
  draw_offer: Color | null
  rematch_offer: Color | null
  rematch_id: string | null
  updated_at: string
}

function db() {
  if (!supabase) throw new Error('Online play is not set up yet.')
  return supabase
}

function friendly(e: { message?: string } | null): Error {
  const m = e?.message ?? 'Something went wrong'
  if (m.includes('game not found')) return new Error('That game link does not exist.')
  if (m.includes('already started')) return new Error('This game already has two players.')
  return new Error(m)
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw friendly(error)
  return data as T
}

const me = () => getGuest()

export async function createGame(opts: { name: string; color: 'w' | 'b' | 'random'; variant: string; initialMs: number; incrementMs?: number }) {
  const g = me()
  const args: Record<string, unknown> = {
    p_player: g.id, p_secret: g.secret, p_name: opts.name || 'Guest', p_color: opts.color, p_variant: opts.variant, p_initial_ms: opts.initialMs,
  }
  if (!opts.incrementMs) return rpc<string>('create_game', args)
  try {
    return await rpc<string>('create_game', { ...args, p_increment_ms: opts.incrementMs })
  } catch (e) {
    // The increment update (0003_increments.sql) hasn't been applied to the database yet.
    if (/Could not find the function|schema cache/i.test((e as Error).message))
      throw new Error('Games with increments are almost ready. Pick a time without "+" for now.')
    throw e
  }
}

export async function fetchGame(id: string): Promise<GameRow | null> {
  const { data, error } = await db().from('games').select('*').eq('id', id).maybeSingle()
  if (error) throw friendly(error)
  return data as GameRow | null
}

export const joinGame = (id: string, name: string) => {
  const g = me()
  return rpc<GameRow>('join_game', { p_game: id, p_player: g.id, p_secret: g.secret, p_name: name || 'Guest' })
}

export const sendMove = (id: string, uci: string, ply: number, end?: { result: Result; reason: EndReason } | null) => {
  const g = me()
  return rpc<GameRow>('make_move', {
    p_game: id, p_player: g.id, p_secret: g.secret, p_uci: uci, p_ply: ply,
    p_end_result: end?.result ?? null, p_end_reason: end?.reason ?? null,
  })
}

export type GameAction = 'resign' | 'offer_draw' | 'decline_draw' | 'abort' | 'rematch'
export const gameAction = (id: string, action: GameAction) => {
  const g = me()
  return rpc<GameRow>('game_action', { p_game: id, p_player: g.id, p_secret: g.secret, p_action: action })
}

export const claimTimeout = (id: string) => rpc<GameRow>('claim_timeout', { p_game: id })

/** Milliseconds to add to Date.now() to get the server's clock. */
export async function measureServerOffset(): Promise<number> {
  const t0 = Date.now()
  const iso = await rpc<string>('server_time', {})
  const t1 = Date.now()
  return new Date(iso).getTime() - (t0 + t1) / 2
}

const STATUS_RANK = { waiting: 0, active: 1, finished: 2 } as const

/** Live game row plus who is connected, kept in sync through Supabase Realtime. */
export function useLiveGame(id: string) {
  const [row, setRow] = useState<GameRow | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [online, setOnline] = useState<Set<string>>(new Set())
  const channelRef = useRef<RealtimeChannel | null>(null)
  const idRef = useRef(id)
  idRef.current = id

  // Only accept rows for this game that are at least as new as what we have.
  // (The page stays mounted when the URL moves to a rematch, so a row from the
  // previous game must never win over the new one.)
  const accept = (next: GameRow) => {
    if (next.id !== idRef.current) return
    setRow((cur) => {
      if (!cur || cur.id !== next.id) return next
      if (next.moves.length !== cur.moves.length) return next.moves.length > cur.moves.length ? next : cur
      return STATUS_RANK[next.status] >= STATUS_RANK[cur.status] ? next : cur
    })
  }

  const refresh = async () => {
    try { const r = await fetchGame(id); if (r) accept(r); else setError('That game link does not exist.') }
    catch (e) { setError((e as Error).message) }
  }

  useEffect(() => {
    if (!supabase) { setError('Online play is not set up yet.'); setLoading(false); return }
    let alive = true
    // New game id (e.g. a rematch): start clean instead of showing the old game.
    setRow(null); setError(null); setLoading(true); setOnline(new Set())
    const guest = getGuest()
    fetchGame(id)
      .then((r) => { if (!alive) return; if (r) accept(r); else setError('That game link does not exist.') })
      .catch((e) => alive && setError((e as Error).message))
      .finally(() => alive && setLoading(false))

    const ch = supabase.channel(`game:${id}`, { config: { presence: { key: guest.id } } })
    ch.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${id}` },
      (payload) => accept(payload.new as GameRow))
      .on('presence', { event: 'sync' }, () => setOnline(new Set(Object.keys(ch.presenceState()))))
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') { void ch.track({ at: Date.now() }); void refresh() }
      })
    channelRef.current = ch
    // Re-sync when the tab comes back (phones suspend sockets in the background).
    const onVis = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVis)
      void supabase?.removeChannel(ch)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  return { row, setRow: accept, error, loading, online, refresh }
}

/** Bug reports land in the `feedback` table (readable only from the Supabase dashboard). */
export async function sendFeedback(message: string, contact: string) {
  const g = me()
  try {
    await rpc<null>('submit_feedback', {
      p_message: message, p_contact: contact, p_page: location.href.slice(0, 500),
      p_user_agent: navigator.userAgent.slice(0, 400), p_player: g.id,
    })
  } catch (e) {
    const m = (e as Error).message
    if (/too many/.test(m)) throw e
    throw new Error("Couldn't send that right now. Please try again in a minute.")
  }
}
