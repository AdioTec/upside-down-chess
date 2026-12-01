import { useState } from 'react'

export default function PgnButtons({ pgn, name }: { pgn: string; name: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(pgn); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* ignore */ }
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([pgn], { type: 'application/x-chess-pgn' }))
    const a = document.createElement('a')
    a.href = url; a.download = `${name}.pgn`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <>
      <button className="btn ghost-btn small" onClick={copy}>{copied ? 'Copied!' : 'Copy PGN'}</button>
      <button className="btn ghost-btn small" onClick={download}>Download PGN</button>
    </>
  )
}
