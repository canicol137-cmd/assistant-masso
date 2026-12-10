// 🎙️ Importer un résumé Wispr Flow : tu colles le texte, puis titre, date et catégorie.
// Sert aussi à corriger un résumé déjà importé (une nouvelle version est ajoutée, l'ancienne reste).
import { useState } from 'react'
import { CATEGORIES_RENCONTRE, ajouterRencontre, clientsMentionnes, modifierRencontre } from '../donnees/rencontres.js'
import { aujourdhui } from '../outils/argent.js'

export default function ImporterRencontre({ initial, surTermine, surRetour }) {
  const [texte, setTexte] = useState(initial?.texte ?? '')
  const [titre, setTitre] = useState(initial?.titre ?? '')
  const [date, setDate] = useState(initial?.date ?? aujourdhui())
  const [categorie, setCategorie] = useState(initial?.categorie ?? null)
  const [noms, setNoms] = useState(null) // clients trouvés dans le texte (avertissement)
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)

  async function coller() {
    try {
      const t = await navigator.clipboard.readText()
      if (t) setTexte(t)
    } catch {
      setErreur('Touche longtemps dans la zone de texte, puis « Coller ».')
    }
  }

  async function enregistrer(malgreNoms = false) {
    setErreur('')
    if (texte.trim().length < 10) return setErreur('Colle d\'abord ton résumé.')
    if (!titre.trim()) return setErreur('Donne un titre (ex. Rencontre Revenu Québec).')
    if (!date) return setErreur('Indique la date de la rencontre.')
    if (!categorie) return setErreur('Choisis une catégorie.')
    setOccupe(true)
    if (!malgreNoms) {
      const trouves = await clientsMentionnes(texte)
      if (trouves.length) {
        setNoms(trouves)
        setOccupe(false)
        return
      }
    }
    const contenu = { titre: titre.trim(), date, categorie, texte }
    if (initial) await modifierRencontre(initial.id, { ...contenu, importeLe: initial.importeLe })
    else await ajouterRencontre(contenu)
    surTermine()
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Retour</button>
        <span className="titre-page">{initial ? 'Corriger le résumé' : 'Importer un résumé Wispr'}</span>
      </header>
      <main className="contenu pile-cartes">
        <section className="carte">
          <h2>1. Ton résumé</h2>
          <p className="info">Dans Wispr Flow, copie le résumé, puis colle-le ici. Il sera gardé pour toujours (chiffré).</p>
          <button className="gros-bouton secondaire" onClick={coller}>📋 Coller</button>
          <textarea className="zone-dictee" rows={10} value={texte} onChange={(e) => { setTexte(e.target.value); setNoms(null) }}
            placeholder="Colle ton résumé ici…" />
        </section>

        <section className="carte">
          <h2>2. Titre, date et catégorie</h2>
          <label className="champ">Titre
            <input value={titre} placeholder="ex. Accompagnement Revenu Québec" onChange={(e) => setTitre(e.target.value)} />
          </label>
          <label className="champ">Date de la rencontre
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <div className="puces">
            {CATEGORIES_RENCONTRE.map((c) => (
              <button key={c} className={'puce' + (categorie === c ? ' choisie' : '')} onClick={() => setCategorie(c)}>{c}</button>
            ))}
          </div>
        </section>

        {noms && (
          <section className="carte">
            <p className="alerte jaune">⚠️ Ce résumé semble nommer {noms.length > 1 ? 'des clients' : 'un client'} : {noms.join(', ')}.
              Ces notes ne doivent pas contenir de renseignements de clients. Retire le nom (ou les détails) avant d'enregistrer.</p>
            <button className="lien centre" onClick={() => enregistrer(true)}>C'est une autre personne : enregistrer quand même</button>
          </section>
        )}

        {erreur && <p className="message">{erreur}</p>}
        <button className="gros-bouton principal" disabled={occupe} onClick={() => enregistrer(false)}>✅ Enregistrer</button>
      </main>
    </div>
  )
}
