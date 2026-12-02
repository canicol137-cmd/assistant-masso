// Écran d'accueil : « Ton prochain petit pas ».
// Une seule action suggérée à la fois, choisie selon tes données.
import { useEffect, useState } from 'react'
import { listerDepenses } from './donnees/depenses.js'
import { aujourdhui, enDollars } from './outils/argent.js'
import { synchroniser, useEtatSynchro } from './synchro/synchroniser.js'

// Choisit LE prochain petit pas. Ordre de priorité : reçu manquant → 1re dépense → rien d'urgent.
function prochainPas(depenses) {
  const actives = depenses.filter((d) => d.statut === 'active')
  const sansRecu = actives.find((d) => d.recuManquant)
  if (sansRecu)
    return {
      emoji: '📷',
      titre: 'Ajoute la photo d\'un reçu',
      texte: `${sansRecu.fournisseur || 'Dépense'} du ${sansRecu.date} (${enDollars(sansRecu.montantCents)}) n'a pas encore de reçu.`,
      bouton: 'Ajouter la photo',
      action: { nom: 'depense', id: sansRecu.id, initial: sansRecu, etapeDepart: 1 },
    }
  if (depenses.length === 0)
    return {
      emoji: '🧾',
      titre: 'Ajoute ta première dépense',
      texte: 'Ton prochain achat pour la masso (huile, draps…) : prends le reçu en photo ici.',
      bouton: '+ Ajouter une dépense',
      action: { nom: 'depense' },
    }
  return {
    emoji: '👌',
    titre: 'Tout est à jour',
    texte: 'As-tu acheté quelque chose pour la masso aujourd\'hui?',
    bouton: null,
  }
}

// Petite ligne d'état de la synchronisation
function texteSynchro(e) {
  if (e.statut === 'en-cours') return '🔄 Synchronisation…'
  if (e.statut === 'ok') return `☁️ Synchronisé à ${e.derniere.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}`
  if (e.statut === 'hors-ligne') return '📴 Hors ligne : ce sera envoyé plus tard'
  if (e.statut === 'erreur') return `⚠️ Synchronisation : ${e.message}`
  return '☁️ Synchronisation activée'
}

export default function Accueil({ naviguer, surVerrouiller }) {
  const [depenses, setDepenses] = useState(null)
  const synchro = useEtatSynchro()

  // Recharge la liste au départ et quand la synchronisation a reçu des nouveautés
  useEffect(() => {
    listerDepenses().then(setDepenses)
  }, [synchro.recus])

  const pas = depenses ? prochainPas(depenses) : null
  const mois = aujourdhui().slice(0, 7)
  const totalMois = (depenses || [])
    .filter((d) => d.statut === 'active' && d.date.startsWith(mois))
    .reduce((s, d) => s + d.montantCents, 0)

  return (
    <div className="accueil">
      {/* Bandeau bleu marine avec le logo en blanc */}
      <header className="entete">
        <img className="logo-entete" src="logo-blanc.png" alt="C-A Nicol Massothérapie" />
        <div className="boutons-entete">
          <button className="bouton-verrou" onClick={() => naviguer({ nom: 'reglages' })} aria-label="Réglages">⚙️</button>
          <button className="bouton-verrou" onClick={surVerrouiller} aria-label="Verrouiller l'app">🔒</button>
        </div>
      </header>

      <main className="contenu">
        {pas && (
          <section className="carte-pas">
            <p className="etiquette">— Ton prochain petit pas —</p>
            <p className="grand-emoji" aria-hidden="true">{pas.emoji}</p>
            <h2>{pas.titre}</h2>
            <p>{pas.texte}</p>
            {pas.bouton && (
              <button className="gros-bouton principal" onClick={() => naviguer(pas.action)}>{pas.bouton}</button>
            )}
          </section>
        )}

        <div className="actions-accueil">
          <button className="gros-bouton principal" onClick={() => naviguer({ nom: 'depense' })}>+ Dépense</button>
          <button className="gros-bouton secondaire" onClick={() => naviguer({ nom: 'liste' })}>
            Mes dépenses
            {depenses?.length > 0 && <small> · {enDollars(totalMois)} ce mois-ci</small>}
          </button>
        </div>

        {synchro.statut === 'inactive' ? (
          <button className="gros-bouton secondaire bouton-synchro" onClick={() => naviguer({ nom: 'synchro' })}>
            ☁️ Activer la synchronisation avec mon PC
          </button>
        ) : (
          <button className="lien centre etat-synchro" onClick={() => synchroniser()}>{texteSynchro(synchro)}</button>
        )}
      </main>
    </div>
  )
}
