// Liste de toutes tes dépenses, avec le total du mois.
import { useEffect, useState } from 'react'
import { listerDepenses } from '../donnees/depenses.js'
import { categorie } from '../donnees/categories.js'
import { aujourdhui, dateLisible, enDollars } from '../outils/argent.js'

export default function ListeDepenses({ surOuvrir, surRetour }) {
  const [depenses, setDepenses] = useState(null)

  useEffect(() => {
    listerDepenses().then(setDepenses)
  }, [])

  const moisCourant = aujourdhui().slice(0, 7) // « 2026-12 »
  const totalMois = (depenses || [])
    .filter((d) => d.statut === 'active' && d.date.startsWith(moisCourant))
    .reduce((somme, d) => somme + d.montantCents, 0)

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Accueil</button>
        <span className="titre-page">Mes dépenses</span>
      </header>

      <main className="contenu">
        <section className="carte total">
          <p className="etiquette">— Ce mois-ci —</p>
          <p className="gros-chiffre">{enDollars(totalMois)}</p>
        </section>

        {depenses === null && <p className="info centre">Chargement…</p>}
        {depenses?.length === 0 && <p className="info centre">Aucune dépense pour l'instant.</p>}

        <ul className="liste">
          {depenses?.map((d) => {
            const cat = categorie(d.categorieId)
            const annulee = d.statut === 'annulee'
            return (
              <li key={d.id}>
                <button className={'ligne-depense' + (annulee ? ' annulee' : '')} onClick={() => surOuvrir(d.id)}>
                  <span className="icone-cat">{cat?.icone}</span>
                  <span className="texte-ligne">
                    <strong>{d.fournisseur || cat?.nom}</strong>
                    <small>
                      {dateLisible(d.date)} · {cat?.nom}
                      {d.recuManquant && !annulee && <span className="badge alerte">Reçu manquant</span>}
                      {annulee && <span className="badge">Annulée</span>}
                    </small>
                  </span>
                  <span className="montant">{enDollars(d.montantCents)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </main>
    </div>
  )
}
