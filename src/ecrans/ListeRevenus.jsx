// Liste de tes revenus, avec le total du mois.
import { useEffect, useState } from 'react'
import { listerRevenus } from '../donnees/revenus.js'
import { aujourdhui, dateLisible, enDollars } from '../outils/argent.js'

export default function ListeRevenus({ surOuvrir, surTableau, surRetour }) {
  const [revenus, setRevenus] = useState(null)

  useEffect(() => {
    listerRevenus().then(setRevenus)
  }, [])

  const mois = aujourdhui().slice(0, 7)
  const duMois = (revenus || []).filter((r) => r.statut === 'actif' && r.date.startsWith(mois))
  const honorairesMois = duMois.reduce((s, r) => s + r.honorairesCents, 0)
  const clientsMois = duMois.reduce((s, r) => s + r.nbClients, 0)

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Accueil</button>
        <span className="titre-page">Mes revenus</span>
      </header>

      <main className="contenu">
        <section className="carte total">
          <p className="etiquette">— Ce mois-ci —</p>
          <p className="gros-chiffre">{enDollars(honorairesMois)}</p>
          <p className="info centre">d'honoraires · {clientsMois} client{clientsMois > 1 ? 's' : ''}</p>
        </section>

        <button className="gros-bouton secondaire bouton-tableau" onClick={surTableau}>📋 Tableau de répartition (1 à 24 rendez-vous)</button>

        {revenus === null && <p className="info centre">Chargement…</p>}
        {revenus?.length === 0 && <p className="info centre">Aucun revenu pour l'instant.</p>}

        <ul className="liste">
          {revenus?.map((r) => {
            const annule = r.statut === 'annule'
            return (
              <li key={r.id}>
                <button className={'ligne-depense' + (annule ? ' annulee' : '')} onClick={() => surOuvrir(r.id)}>
                  <span className="icone-cat">{r.source === 'clinique' ? '🏥' : '📍'}</span>
                  <span className="texte-ligne">
                    <strong>{r.lieu || 'Clinique'}</strong>
                    <small>
                      {dateLisible(r.date)} · {r.nbClients} client{r.nbClients > 1 ? 's' : ''}
                      {!r.miseDeCoteFaite && !annule && <span className="badge alerte">À mettre de côté</span>}
                      {annule && <span className="badge">Annulé</span>}
                    </small>
                  </span>
                  <span className="montant">{enDollars(r.montantRecuCents)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </main>
    </div>
  )
}
