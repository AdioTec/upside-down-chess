import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/** QR code for a link, drawn as SVG in the site's colors. */
export default function QrCode({ text }: { text: string }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    let alive = true
    QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b0a10', light: '#ece6f5' } })
      .then((s) => { if (alive) setSvg(s) }).catch(() => {})
    return () => { alive = false }
  }, [text])
  return <div className="qr" role="img" aria-label="QR code for the game link" dangerouslySetInnerHTML={{ __html: svg }} />
}
