// Détail d'une dépense : photo du reçu, infos, corriger, annuler, historique.
import { useEffect, useState } from 'react'
import { changerStatut, historiqueDepense } from '../donnees/depenses.js'
import { lirePhoto } from '../donnees/base.js'
import { categorie } from '../donnees/categories.js'
import { dateLisible, enDollars } from '../outils/argent.js'

export default function DetailDepense({ id, surCorriger, surRetour }) {
  const [versions, setVersions] = useState(null)
  const [photo, setPhoto] = useState(null)

  async function charger() {
    const h = await historiqueDepense(id)
    setVersions(h)
    const photoId = h.at(-1)?.contenu.photoId
    setPhoto(photoId ? await lirePhoto(photoId) : null)
  }
  useEffect(() => {
    charger()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (!versions) return <p className="info centre">Chargement…</p>
  const d = versions.at(-1).contenu
  const cat = categorie(d.categorieId)
  const annulee = d.statut === 'annulee'

  async function basculerStatut() {
    if (!annulee) {
      const raison = window.prompt("Pourquoi annuler cette dépense? (elle restera dans l'historique)")
      if (raison === null) return
      await changerStatut(id, d, 'annulee', raison)
    } else {
      await changerStatut(id, d, 'active', 'Rétablie')
    }
    charger()
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Retour</button>
        <span className="titre-page">Dépense</span>
      </header>

      <main className="contenu">
        <section className={'carte' + (annulee ? ' annulee' : '')}>
          {annulee && <p className="badge">Annulée</p>}
          <p className="gros-chiffre">{enDollars(d.montantCents)}</p>
          <dl className="resume">
            <dt>Où</dt><dd>{d.fournisseur || '—'}</dd>
            <dt>Date</dt><dd>{dateLisible(d.date)}</dd>
            <dt>Catégorie</dt><dd>{cat?.icone} {cat?.nom}</dd>
            <dt>TP-80</dt><dd>{d.ligneTP80 ? `Ligne ${d.ligneTP80}` : 'Pas une dépense courante'}</dd>
            <dt>Taxes</dt><dd>TPS {enDollars(d.tpsCents)} · TVQ {enDollars(d.tvqCents)}</dd>
            {d.telecom?.pctAffaires != null && <><dt>Usage masso</dt><dd>{d.telecom.pctAffaires} %</dd></>}
            {d.formation?.remboursementRmpqCents > 0 && <><dt>Remb. RMPQ</dt><dd>{enDollars(d.formation.remboursementRmpqCents)}</dd></>}
            {d.note && <><dt>Note</dt><dd>{d.note}</dd></>}
          </dl>

          {photo && (photo.type === 'application/pdf'
            ? <a className="gros-bouton secondaire" href={photo.url} target="_blank" rel="noreferrer">📄 Ouvrir le reçu PDF</a>
            : <img className="apercu-recu" src={photo.url} alt="Reçu" />)}
          {!photo && !annulee && (
            <button className="gros-bouton principal" onClick={() => surCorriger(d, 1)}>📷 Ajouter la photo du reçu</button>
          )}
        </section>

        <div className="navigation">
          {!annulee && <button className="gros-bouton secondaire" onClick={() => surCorriger(d, 2)}>✏️ Corriger</button>}
          <button className="gros-bouton secondaire" onClick={basculerStatut}>{annulee ? '↩️ Rétablir' : '🚫 Annuler la dépense'}</button>
        </div>

        {versions.length > 1 && (
          <section className="carte historique">
            <p className="etiquette">— Historique des versions —</p>
            <ol>
              {versions.map((v) => (
                <li key={v.version}>
                  <strong>Version {v.version}</strong> · {new Date(v.enregistreLe).toLocaleString('fr-CA')}
                  <br />
                  {enDollars(v.contenu.montantCents)} · {categorie(v.contenu.categorieId)?.nom}
                  {v.contenu.statut === 'annulee' && ' · annulée'}
                  {v.contenu.raisonCorrection && <em> — « {v.contenu.raisonCorrection} »</em>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>
    </div>
  )
}
