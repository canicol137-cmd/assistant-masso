// Liste des clients, avec recherche, et bouton « + Nouveau client ».
import { useEffect, useState } from 'react'
import { listerClients } from '../donnees/clients.js'
import { calculerAlertes } from '../donnees/alertes.js'
import { age } from '../donnees/questionnaire.js'

// Enlève accents et majuscules pour chercher plus facilement (« Élise » = « elise »)
const simplifier = (t) => (t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function ListeClients({ surOuvrir, surNouveau, surEnvoyer, surMedexa, surRetour }) {
  const [clients, setClients] = useState(null)
  const [recherche, setRecherche] = useState('')
  const [choix, setChoix] = useState(false)

  useEffect(() => {
    listerClients().then(setClients)
  }, [])

  const visibles = (clients || []).filter((c) => simplifier(`${c.prenom} ${c.nom} ${c.code}`).includes(simplifier(recherche)))

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Accueil</button>
        <span className="titre-page">Clients</span>
      </header>

      <main className="contenu pile-cartes">
        {/* Trois façons d'ouvrir un dossier, qui mènent au même dossier client */}
        {!choix ? (
          <button className="gros-bouton principal" onClick={() => setChoix(true)}>+ Nouveau client</button>
        ) : (
          <section className="carte">
            <h2>Ouvrir un dossier</h2>
            <div className="liste-choix">
              <button className="gros-bouton principal" onClick={surNouveau}>✍️ Le remplir avec le client</button>
              <button className="gros-bouton secondaire" onClick={surEnvoyer}>📨 Lui envoyer le lien du questionnaire</button>
              <button className="gros-bouton secondaire" onClick={surMedexa}>📄 Importer de Medexa (fiche et/ou questionnaire)</button>
            </div>
            <button className="lien centre" onClick={() => setChoix(false)}>Annuler</button>
          </section>
        )}
        {clients?.length > 0 && (
          <label className="champ">
            <input type="search" placeholder="🔎 Chercher un client" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
          </label>
        )}

        {clients === null && <p className="info centre">Chargement…</p>}
        {clients?.length === 0 && <p className="info centre">Aucun dossier pour l'instant.</p>}

        <ul className="liste">
          {visibles.map((c) => {
            const graves = calculerAlertes(c).filter((a) => ['complete', 'obligatoire', 'avis', 'referer'].includes(a.niveau)).length
            return (
              <li key={c.id}>
                <button className="ligne-depense" onClick={() => surOuvrir(c.id)}>
                  <span className="icone-cat">👤</span>
                  <span className="texte-ligne">
                    <strong>{c.prenom} {c.nom}</strong>
                    <small>
                      {age(c.dateNaissance)} ans · {c.code}
                      {graves > 0 && <span className="badge alerte">⚠️ {graves} alerte{graves > 1 ? 's' : ''}</span>}
                    </small>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </main>
    </div>
  )
}
