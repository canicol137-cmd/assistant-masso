// Zone de signature au doigt (ou à la souris). Retourne une image PNG (texte « data: »).
import { useEffect, useRef, useState } from 'react'

export default function Signature({ valeur, surChangement }) {
  const toile = useRef(null)
  const dessine = useRef(false)
  const [vide, setVide] = useState(!valeur)

  // Prépare la toile (nette sur les écrans haute résolution) et réaffiche une signature existante
  useEffect(() => {
    const c = toile.current
    const ratio = window.devicePixelRatio || 1
    c.width = c.offsetWidth * ratio
    c.height = c.offsetHeight * ratio
    const g = c.getContext('2d')
    g.scale(ratio, ratio)
    g.lineWidth = 2.5
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.strokeStyle = '#06205b'
    if (valeur) {
      const img = new Image()
      img.onload = () => g.drawImage(img, 0, 0, c.offsetWidth, c.offsetHeight)
      img.src = valeur
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const point = (e) => {
    const r = toile.current.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  function debut(e) {
    e.preventDefault()
    toile.current.setPointerCapture(e.pointerId)
    dessine.current = true
    const g = toile.current.getContext('2d')
    g.beginPath()
    g.moveTo(...point(e))
  }
  function trait(e) {
    if (!dessine.current) return
    const g = toile.current.getContext('2d')
    g.lineTo(...point(e))
    g.stroke()
  }
  function fin() {
    if (!dessine.current) return
    dessine.current = false
    setVide(false)
    surChangement(toile.current.toDataURL('image/png'))
  }
  function effacer() {
    const c = toile.current
    c.getContext('2d').clearRect(0, 0, c.width, c.height)
    setVide(true)
    surChangement(null)
  }

  return (
    <div className="signature">
      <canvas ref={toile} onPointerDown={debut} onPointerMove={trait} onPointerUp={fin} onPointerCancel={fin} />
      {vide && <span className="signature-indice">Signer ici avec le doigt</span>}
      <button className="lien" onClick={effacer}>Effacer la signature</button>
    </div>
  )
}
