import { store } from './storage'

export interface Guest { id: string; secret: string; name: string }

const randomHex = (bytes: number) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('')

/** A guest identity kept in this browser. Accounts will replace it later. */
export function getGuest(): Guest {
  let id = store.get('udc.playerId')
  let secret = store.get('udc.playerSecret')
  if (!id || !secret) {
    id = crypto.randomUUID()
    secret = randomHex(24)
    store.set('udc.playerId', id)
    store.set('udc.playerSecret', secret)
  }
  return { id, secret, name: store.get('udc.name') ?? '' }
}

export function setGuestName(name: string) {
  store.set('udc.name', name.trim().slice(0, 24))
}
