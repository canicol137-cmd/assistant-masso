// Visionneuse PDF dans l'app (plein écran) : affiche le PDF page par page,
// sans le télécharger. Un bouton permet de le télécharger au besoin (pour Medexa).
// Utilise pdf.js (Mozilla), chargé seulement quand on ouvre la visionneuse.
import { useEffect, useRef, useState } from 'react'

export default function VisionneusePdf({ pdf, surFermer, texteTelecharger = 'Télécharger pour Medexa' }) {
  const conteneur = useRef(null)
  const [etat, setEtat] = useState('chargement') // 'chargement' | 'pret' | 'erreur'
  const [zoom, setZoom] = useState(1) // 1 = largeur de l'écran; jusqu'à 2,5 pour lire les petits détails

  useEffect(() => {
    let annule = false
    async function afficher() {
      try {
        const pdfjs = await import('pdfjs-dist')
        const { default: urlTravailleur } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
        pdfjs.GlobalWorkerOptions.workerSrc = urlTravailleur
        const document_ = await pdfjs.getDocument({ data: await pdf.blob.arrayBuffer() }).promise
        const largeur = conteneur.current.clientWidth
        const ratio = window.devicePixelRatio || 1
        for (let n = 1; n <= document_.numPages; n++) {
          if (annule) return
          const page = await document_.getPage(n)
          const echelle = largeur / page.getViewport({ scale: 1 }).width
          // Rendu assez fin pour rester net quand on agrandit (zoom jusqu'à 2,5)
          // (plafonné à 2400 pixels de large pour ne pas surcharger la mémoire du téléphone)
          const largeurPage = page.getViewport({ scale: 1 }).width
          const vue = page.getViewport({ scale: Math.min(echelle * ratio * 2.5, 2400 / largeurPage) })
          const toile = document.createElement('canvas')
          toile.width = vue.width
          toile.height = vue.height
          toile.dataset.largeur = largeur
          toile.className = 'page-pdf'
          conteneur.current.appendChild(toile)
          await page.render({ canvasContext: toile.getContext('2d'), viewport: vue }).promise
        }
        if (!annule) setEtat('pret')
      } catch (e) {
        console.error('Visionneuse PDF', e?.message)
        if (!annule) setEtat('erreur')
      }
    }
    afficher()
    return () => {
      annule = true
    }
  }, [pdf])

  return (
    <div className="visionneuse" role="dialog" aria-label="Aperçu du PDF">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surFermer}>✕ Fermer</button>
        <span className="titre-page titre-pdf">{pdf.nom}</span>
        <button className="bouton-retour" onClick={pdf.telecharger}>⬇️</button>
      </header>
      {etat === 'chargement' && <p className="info centre">Préparation de l'aperçu…</p>}
      {etat === 'erreur' && <p className="message centre">L'aperçu n'a pas fonctionné. Utilise « Télécharger ».</p>}
      <div className="pages-pdf" ref={conteneur} style={{ '--zoom': zoom }} />
      <div className="zoom-pdf">
        <button aria-label="Rapetisser" disabled={zoom <= 1} onClick={() => setZoom(Math.max(1, zoom - 0.5))}>−</button>
        <span>{Math.round(zoom * 100)} %</span>
        <button aria-label="Agrandir" disabled={zoom >= 2.5} onClick={() => setZoom(Math.min(2.5, zoom + 0.5))}>+</button>
      </div>
      <div className="pied-visionneuse">
        <button className="gros-bouton principal" onClick={pdf.telecharger}>⬇️ {texteTelecharger}</button>
      </div>
    </div>
  )
}
