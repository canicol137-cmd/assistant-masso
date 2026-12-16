// 📋 Tableau de répartition : pour 1 à 24 rendez-vous payés par la clinique,
// combien virer à chaque étape :
//   virement reçu (compte d'entreprise) → ① vers le compte perso → ② vers « Taxes et impôts masso ».
// Basé sur tes réglages (tarif, % clinique, % impôt, % réserve). Même calcul que « + Revenu ».
import { useEffect, useMemo, useState } from 'react'
import { lireReglages } from '../donnees/reglages.js'
import { tableauRepartition } from '../outils/calculs.js'
import { enDollars } from '../outils/argent.js'

const MAX_RDV = 24

export default function TableauRepartition({ surRetour }) {
  const [reglages, setReglages] = useState(null)
  const [nombre, setNombre] = useState(10)

  useEffect(() => {
    lireReglages().then((r) => {
      setReglages(r)
      // Par défaut : ton objectif sur deux semaines (ex. 5 clients/semaine → 10)
      setNombre(Math.min(MAX_RDV, Math.max(1, (r.objectifClientsSemaine || 5) * 2)))
    })
  }, [])

  const lignes = useMemo(() => (reglages && reglages.pctImpot != null ? tableauRepartition(reglages, MAX_RDV) : null), [reglages])

  const entete = (
    <header className="barre-haut">
      <button className="bouton-retour" onClick={surRetour}>← Retour</button>
      <span className="titre-page">Répartition</span>
    </header>
  )

  if (!reglages) return <div className="page">{entete}<p className="info centre">Chargement…</p></div>
  if (!lignes)
    return (
      <div className="page">
        {entete}
        <main className="contenu">
          <section className="carte">
            <p className="info">Choisis d'abord ton % pour l'impôt dans ⚙️ Réglages (ou à ton premier revenu).</p>
          </section>
        </main>
      </div>
    )

  const l = lignes[nombre - 1]

  return (
    <div className="page">
      {entete}
      <main className="contenu pile-cartes">
        <section className="carte">
          <p className="etiquette">— Combien de rendez-vous dans ce virement? —</p>
          <div className="compteur" style={{ justifyContent: 'center' }}>
            <button aria-label="Un de moins" onClick={() => setNombre(Math.max(1, nombre - 1))}>−</button>
            <span className="nombre">{nombre}</span>
            <button aria-label="Un de plus" onClick={() => setNombre(Math.min(MAX_RDV, nombre + 1))}>+</button>
          </div>
          <dl className="resume">
            <dt>Virement reçu (compte d'entreprise)</dt><dd>{enDollars(l.recuCents)}</dd>
            <dt>① Entreprise → perso</dt><dd>{enDollars(l.versPersoCents)}</dd>
            <dt>② Perso → « Taxes et impôts masso »</dt><dd>{enDollars(l.versTaxesCents)}</dd>
            <dt>Reste dans le compte d'entreprise</dt><dd>{enDollars(l.reserveCents)}</dd>
            <dt>Ton salaire (reste dans le compte perso)</dt><dd>{enDollars(l.salaireCents)}</dd>
          </dl>
        </section>

        <section className="carte">
          <p className="etiquette">— De 1 à {MAX_RDV} rendez-vous —</p>
          <div className="defile-horizontal">
            <table className="tableau-repartition">
              <thead>
                <tr>
                  <th>RDV</th>
                  <th>Reçu</th>
                  <th>① Vers perso</th>
                  <th>② Vers taxes et impôts</th>
                  <th>Salaire</th>
                  <th>Reste entreprise</th>
                </tr>
              </thead>
              <tbody>
                {lignes.map((x) => (
                  <tr key={x.nbRdv} className={x.nbRdv === nombre ? 'choisie' : ''} onClick={() => setNombre(x.nbRdv)}>
                    <td>{x.nbRdv}</td>
                    <td>{enDollars(x.recuCents)}</td>
                    <td>{enDollars(x.versPersoCents)}</td>
                    <td>{enDollars(x.versTaxesCents)}</td>
                    <td>{enDollars(x.salaireCents)}</td>
                    <td>{enDollars(x.reserveCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="info">
            Tarif {enDollars(reglages.tarifCents)} · clinique {reglages.pctFraisClinique} % · impôt {reglages.pctImpot} % · réserve {reglages.pctReserveEntreprise} %.
            Modifiable dans ⚙️ Réglages. À chaque virement, « + Revenu » te donne les montants exacts.
          </p>
        </section>
      </main>
    </div>
  )
}
