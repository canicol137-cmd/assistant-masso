// ⚙️ Réglages : pour l'instant, un seul — le délai avant le verrouillage automatique.
import { useState } from 'react'
import { CHOIX_VERROUILLAGE, choisirDelaiVerrouillage, delaiVerrouillageMinutes } from '../parametres.js'
import { demarrerSession } from '../securite/session.js'

export default function Reglages({ surRetour }) {
  const [delai, setDelai] = useState(delaiVerrouillageMinutes())

  async function choisir(minutes) {
    choisirDelaiVerrouillage(minutes)
    setDelai(minutes)
    await demarrerSession() // applique le nouveau délai tout de suite
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Accueil</button>
        <span className="titre-page">Réglages</span>
      </header>
      <main className="contenu">
        <section className="carte">
          <h2>Verrouiller l'app après…</h2>
          <p className="info">… ce temps sans y toucher. Même si tu fermes l'app, tu pourras la rouvrir sans NIP pendant ce délai.</p>
          <div className="liste-choix">
            {CHOIX_VERROUILLAGE.map((c) => (
              <button key={c.minutes} className={'gros-bouton ' + (c.minutes === delai ? 'principal' : 'secondaire')} onClick={() => choisir(c.minutes)}>
                {c.minutes === delai && '✓ '}{c.texte}
              </button>
            ))}
          </div>
          <p className="info">🔒 Le bouton cadenas de l'accueil verrouille toujours tout de suite. Garde aussi un verrouillage sur ton téléphone et ton PC.</p>
        </section>
      </main>
    </div>
  )
}
