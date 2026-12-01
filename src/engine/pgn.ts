import type { Game } from './game'
import type { Result } from './types'

export interface PgnInfo { white: string; black: string; result?: Result | null; timeControl?: string; date?: Date; site?: string }

/** Standard PGN text for a game. Upside Down games include the starting FEN. */
export function toPgn(game: Game, info: PgnInfo): string {
  const d = info.date ?? new Date()
  const date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
  const result = info.result ?? '*'
  const tags: [string, string][] = [
    ['Event', `${game.variant.name} game`], ['Site', info.site ?? 'Upside Down Chess'], ['Date', date],
    ['White', info.white], ['Black', info.black], ['Result', result],
  ]
  if (info.timeControl) tags.push(['TimeControl', info.timeControl])
  if (game.variant.id !== 'standard') tags.push(['Variant', game.variant.name], ['SetUp', '1'], ['FEN', game.variant.startFen])
  const head = tags.map(([k, v]) => `[${k} "${v.replace(/["\\]/g, '')}"]`).join('\n')
  const parts: string[] = []
  game.history.forEach((h, i) => parts.push(i % 2 === 0 ? `${i / 2 + 1}. ${h.san}` : h.san))
  parts.push(result)
  // Wrap movetext at ~80 columns.
  const lines: string[] = []; let line = ''
  for (const t of parts) { if ((line + ' ' + t).trim().length > 80) { lines.push(line.trim()); line = '' } line += ' ' + t }
  if (line.trim()) lines.push(line.trim())
  return `${head}\n\n${lines.join('\n')}\n`
}
