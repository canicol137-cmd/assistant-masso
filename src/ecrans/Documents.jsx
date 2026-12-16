// 📚 Documents : le guide de l'app et l'EFVP (Loi 25), consultables dans l'app.
// La validation de l'EFVP (points vérifiés, signature, date) est enregistrée CHIFFRÉE.
import { useEffect, useState } from 'react'
import guide from '../documents/guide.md?raw'
import efvp from '../documents/efvp.md?raw'
import Markdown from '../composants/Markdown.jsx'
import { ajouterVersion, dernieresVersions } from '../donnees/base.js'
import { lireReglages } from '../donnees/reglages.js'
import { aujourdhui, dateLisible } from '../outils/argent.js'

const ID_EFVP = '00000000-0000-4000-8000-000000000003'
// Les points « À vérifier » de l'EFVP
const POINTS = [
  "Supabase : entente de traitement des données (DPA)",
  "Anthropic (API) : conservation des requêtes, pas d'entraînement",
  'Google Maps Platform : conditions',
  "Wispr Flow : lieu, conservation, entraînement",
  'Medexa : qui a accès aux dossiers à la clinique',
  'Téléphone verrouillé par code ou empreinte',
  'Phrase secrète dans un gestionnaire de mots de passe',
]

export default function Documents({ surRetour }) {
  const [doc, setDoc] = useState(null) // 'guide' | 'efvp'
  const [nom, setNom] = useState('')
  const [validation, setValidation] = useState({ points: {}, notes: '', signePar: '', signeLe: '' })
  const [message, setMessage] = useState('')

  useEffect(() => {
    lireReglages().then((r) => setNom(r.nomTherapeute || ''))
    dernieresVersions('validationEfvp').then(([v]) => v && setValidation({ points: v.points || {}, notes: v.notes || '', signePar: v.signePar || '', signeLe: v.signeLe || '' }))
  }, [])

  async function enregistrer() {
    await ajouterVersion('validationEfvp', ID_EFVP, validation)
    setMessage('✅ Validation enregistrée (chiffrée, avec historique).')
  }

  const titre = doc === 'guide' ? 'Guide' : doc === 'efvp' ? 'EFVP' : 'Documents'
  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={doc ? () => setDoc(null) : surRetour}>← Retour</button>
        <span className="titre-page">{titre}</span>
      </header>
      <main className="contenu pile-cartes">
        {!doc && (
          <section className="carte">
            <button className="gros-bouton principal" onClick={() => setDoc('guide')}>📖 Guide de l'app</button>
            <button className="gros-bouton secondaire" onClick={() => setDoc('efvp')}>🛡️ EFVP (Loi 25){validation.signeLe ? ` · signée le ${dateLisible(validation.signeLe)}` : ' · à signer'}</button>
          </section>
        )}
        {doc === 'guide' && <section className="carte"><Markdown texte={guide} /></section>}
        {doc === 'efvp' && (
          <>
            <section className="carte"><Markdown texte={efvp.replaceAll('{nom}', nom || 'le massothérapeute')} /></section>
            <section className="carte">
              <h2>✍️ Ma validation</h2>
              <p className="sous-titre-carte">Points vérifiés</p>
              {POINTS.map((p) => (
                <label key={p} className="case">
                  <input type="checkbox" checked={!!validation.points[p]} onChange={(e) => setValidation({ ...validation, points: { ...validation.points, [p]: e.target.checked } })} /> {p}
                </label>
              ))}
              <label className="champ">Notes (ce que tu as trouvé)
                <textarea rows={4} value={validation.notes} onChange={(e) => setValidation({ ...validation, notes: e.target.value })} />
              </label>
              <div className="navigation">
                <label className="champ">Signé par<input value={validation.signePar} placeholder={nom} onChange={(e) => setValidation({ ...validation, signePar: e.target.value })} /></label>
                <label className="champ">Date<input type="date" value={validation.signeLe} onChange={(e) => setValidation({ ...validation, signeLe: e.target.value })} /></label>
              </div>
              {!validation.signeLe && <button className="lien" onClick={() => setValidation({ ...validation, signePar: validation.signePar || nom, signeLe: aujourdhui() })}>Signer aujourd'hui</button>}
              <button className="gros-bouton principal" onClick={enregistrer}>✅ Enregistrer</button>
              {message && <p className="info">{message}</p>}
            </section>
          </>
        )}
      </main>
    </div>
  )
}
