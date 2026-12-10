// 🎙️ Mes rencontres : tous tes résumés Wispr, du plus récent au plus ancien, avec recherche.
import { useEffect, useState } from 'react'
import { CATEGORIES_RENCONTRE, listerRencontres } from '../donnees/rencontres.js'
import { dateLisible } from '../outils/argent.js'

const ICONES = { Finances: '💰', Clinique: '🏥', Formation: '🎓', Autre: '📌' }
const simple = (t) => (t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export default function MesRencontres({ surImporter, surCorriger, surRetour }) {
  const [rencontres, setRencontres] = useState(null)
  const [recherche, setRecherche] = useState('')
  const [filtre, setFiltre] = useState(null)
  const [ouverte, setOuverte] = useState(null)

  useEffect(() => {
    listerRencontres().then(setRencontres)
  }, [])

  const mots = simple(recherche).split(/\s+/).filter(Boolean)
  const visibles = (rencontres || []).filter((r) =>
    (!filtre || r.categorie === filtre) && mots.every((m) => simple(`${r.titre} ${r.texte}`).includes(m)))

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Accueil</button>
        <span className="titre-page">Mes rencontres</span>
      </header>
      <main className="contenu pile-cartes">
        <button className="gros-bouton principal" onClick={surImporter}>🎙️ Importer un résumé Wispr</button>

        <section className="carte">
          <label className="champ">🔎 Chercher
            <input type="search" value={recherche} placeholder="ex. TPS, acomptes, loyer…" onChange={(e) => setRecherche(e.target.value)} />
          </label>
          <div className="puces">
            {CATEGORIES_RENCONTRE.map((c) => (
              <button key={c} className={'puce petite' + (filtre === c ? ' choisie' : '')} onClick={() => setFiltre(filtre === c ? null : c)}>{ICONES[c]} {c}</button>
            ))}
          </div>
        </section>

        {rencontres === null && <p className="info centre">Chargement…</p>}
        {rencontres?.length === 0 && <p className="info centre">Aucun résumé pour l'instant. Importe ceux de Wispr avant qu'ils disparaissent (30 jours).</p>}
        {rencontres?.length > 0 && visibles.length === 0 && <p className="info centre">Aucun résultat.</p>}

        {visibles.map((r) => (
          <section key={r.id} className="carte">
            <button className="ligne-rencontre" onClick={() => setOuverte(ouverte === r.id ? null : r.id)}>
              <strong>{ICONES[r.categorie]} {r.titre}</strong>
              <small>{dateLisible(r.date)} · {r.categorie}</small>
            </button>
            {ouverte === r.id ? (
              <>
                <p className="texte-dictee">{r.texte}</p>
                <button className="lien" onClick={() => surCorriger(r)}>✏️ Corriger (l'ancienne version est gardée)</button>
              </>
            ) : (
              <p className="info apercu-rencontre">{r.texte.slice(0, 140)}{r.texte.length > 140 ? '…' : ''}</p>
            )}
          </section>
        ))}
      </main>
    </div>
  )
}
