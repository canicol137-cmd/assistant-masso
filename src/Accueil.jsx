// Écran d'accueil : « Ton prochain petit pas » + un petit tableau de bord.
// Une seule action suggérée à la fois, choisie selon tes données.
import { useEffect, useState } from 'react'
import { listerDepenses } from './donnees/depenses.js'
import { listerRevenus } from './donnees/revenus.js'
import { lireReglages } from './donnees/reglages.js'
import { rangEtape, toutesLesSeances } from './donnees/seances.js'
import { nombreReponsesEnAttente } from './synchro/questionnaires.js'
import { JOURS_RAPPEL, derniereImportation } from './donnees/rencontres.js'
import { declarationAFaire } from './donnees/taxes.js'
import { echeancesAVenir } from './donnees/rapportAnnuel.js'
import { enregistrerReglages } from './donnees/reglages.js'
import { JOURS_RAPPEL_SAUVEGARDE, derniereSauvegarde } from './donnees/sauvegarde.js'
import { dossiersEchus, finsDeConservation } from './donnees/conservation.js'
import { listerClients } from './donnees/clients.js'
import { aujourdhui, enDollars } from './outils/argent.js'
import { synchroniser, useEtatSynchro } from './synchro/synchroniser.js'

// Choisit LE prochain petit pas. Priorité : argent à mettre de côté → reçu manquant
// → premier revenu → première dépense → rien d'urgent.
function prochainPas(depenses, revenus, seances, recus, derniereWispr, aDeclarer, echeance, echus = []) {
  // 0. Un client a rempli son questionnaire en ligne
  if (recus > 0)
    return {
      emoji: '📥',
      titre: recus > 1 ? `${recus} questionnaires reçus` : 'Nouveau questionnaire reçu',
      texte: 'Vérifie-le : le dossier se crée en un toucher.',
      bouton: 'Voir',
      action: { nom: 'importerQuestionnaire' },
    }
  // 1. Une note de séance pas encore validée (dossier RMPQ à compléter)
  const brouillon = seances.filter((s) => s.statut !== 'validee').sort((a, b) => a.date.localeCompare(b.date))[0]
  if (brouillon)
    return {
      emoji: '📝',
      titre: 'Termine ta note de séance',
      texte: `La note du ${brouillon.date} est en brouillon${brouillon.etapeReprise ? ` (étape ${rangEtape(brouillon.etapeReprise)} sur 5)` : ''}.`,
      bouton: 'Continuer la note',
      action: { nom: 'seance', id: brouillon.id, clientId: brouillon.clientId, initial: brouillon },
    }
  // 2. Déclaration TPS/TVQ d'un trimestre terminé
  if (aDeclarer) {
    const jours = Math.ceil((new Date(aDeclarer.echeance + 'T23:59:59') - Date.now()) / 86400000)
    return {
      emoji: '🧾',
      titre: jours >= 0 ? `Déclaration TPS/TVQ dans ${jours} jour${jours > 1 ? 's' : ''}` : `Déclaration TPS/TVQ en retard de ${-jours} jour${-jours > 1 ? 's' : ''}`,
      texte: `Trimestre ${aDeclarer.nom} : étape 1 sur 5.`,
      bouton: 'Commencer',
      action: { nom: 'taxes' },
    }
  }
  // 3. Échéance fiscale proche (solde 30 avril, déclaration 15 juin, acomptes)
  if (echeance) {
    const jours = Math.ceil((new Date(echeance.date + 'T23:59:59') - Date.now()) / 86400000)
    return {
      emoji: '📅',
      titre: `${echeance.titre} (${jours <= 0 ? "aujourd'hui" : `dans ${jours} jour${jours > 1 ? 's' : ''}`})`,
      texte: echeance.texte,
      bouton: echeance.id.endsWith('declaration') ? 'Voir le rapport annuel' : null,
      action: { nom: 'rapportAnnuel' },
      fait: echeance.id,
    }
  }
  const aMettreDeCote = revenus.filter((r) => r.statut === 'actif' && !r.miseDeCoteFaite)
  if (aMettreDeCote.length > 0) {
    const total = aMettreDeCote.reduce((s, r) => s + r.miseDeCote.totalCents, 0)
    const premier = aMettreDeCote.at(-1) // le plus ancien
    // Virement ① pas encore fait : on le propose d'abord (un seul pas à la fois)
    if (premier.repartition && !premier.virementPersoFait)
      return {
        emoji: '🏢',
        titre: `Vire ${enDollars(premier.repartition.versPersoCents)} vers ton compte perso`,
        texte: "① De ton compte d'entreprise. Ensuite : ② vers « Taxes et impôts masso ».",
        bouton: 'Voir le détail',
        action: { nom: 'detailRevenu', id: premier.id },
      }
    return {
      emoji: '🏦',
      titre: `Vire ${enDollars(total)} de côté`,
      texte: `Dans ton compte « Taxes et impôts masso »${aMettreDeCote.length > 1 ? ` (${aMettreDeCote.length} revenus en attente)` : ''}.`,
      bouton: 'Voir le détail',
      action: { nom: 'detailRevenu', id: premier.id },
    }
  }
  const sansRecu = depenses.find((d) => d.statut === 'active' && d.recuManquant)
  if (sansRecu)
    return {
      emoji: '📷',
      titre: 'Ajoute la photo d\'un reçu',
      texte: `${sansRecu.fournisseur || 'Dépense'} du ${sansRecu.date} (${enDollars(sansRecu.montantCents)}) n'a pas encore de reçu.`,
      bouton: 'Ajouter la photo',
      action: { nom: 'depense', id: sansRecu.id, initial: sansRecu, etapeDepart: 1 },
    }
  // Wispr Flow efface l'historique après 30 jours : rappel après 3 semaines sans importation
  if (!derniereWispr || derniereWispr < new Date(Date.now() - JOURS_RAPPEL * 86400000).toISOString())
    return {
      emoji: '🎙️',
      titre: 'Importe tes résumés Wispr',
      texte: derniereWispr ? 'Rien importé depuis 3 semaines : sauve-les avant qu\'ils disparaissent (limite de 30 jours).' : 'Sauve tes résumés de rencontres avant qu\'ils disparaissent (Wispr les garde 30 jours).',
      bouton: 'Importer un résumé',
      action: { nom: 'importerRencontre' },
    }
  if (revenus.length === 0)
    return {
      emoji: '🏥',
      titre: 'Entre ton dernier virement de la clinique',
      texte: 'Combien de rendez-vous, combien reçu : l\'app calcule le reste.',
      bouton: '+ Ajouter un revenu',
      action: { nom: 'revenu' },
    }
  if (depenses.length === 0)
    return {
      emoji: '🧾',
      titre: 'Ajoute ta première dépense',
      texte: 'Ton prochain achat pour la masso (huile, draps…) : prends le reçu en photo ici.',
      bouton: '+ Ajouter une dépense',
      action: { nom: 'depense' },
    }
  // Dossiers clients arrivés à la fin de leur conservation (Loi 25 : détruire ou anonymiser)
  if (echus.length)
    return {
      emoji: '⏳',
      titre: `${echus.length} dossier${echus.length > 1 ? 's' : ''} à la fin de la conservation`,
      texte: '10 ans après le dernier soin : à détruire ou anonymiser de façon sécuritaire (voir Réglages → Loi 25).',
      bouton: 'Voir',
      action: { nom: 'reglages' },
    }
  // Sauvegarde chiffrée : une fois par mois (sur cet appareil)
  const derniere = derniereSauvegarde()
  if (!derniere || Date.now() - new Date(derniere) > JOURS_RAPPEL_SAUVEGARDE * 86400000)
    return {
      emoji: '💾',
      titre: 'Fais ta sauvegarde du mois',
      texte: 'Un fichier chiffré de toutes tes données, à ranger dans Google Drive.',
      bouton: 'Ouvrir les Réglages',
      action: { nom: 'reglages' },
    }
  return { emoji: '👌', titre: 'Tout est à jour', texte: 'Profite de ta journée!', bouton: null }
}

// Petite ligne d'état de la synchronisation
function texteSynchro(e) {
  if (e.statut === 'en-cours') return '🔄 Synchronisation…'
  if (e.statut === 'ok') return `☁️ Synchronisé à ${e.derniere.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' })}`
  if (e.statut === 'hors-ligne') return '📴 Hors ligne : ce sera envoyé plus tard'
  if (e.statut === 'erreur') return `⚠️ Synchronisation : ${e.message}`
  return '☁️ Synchronisation activée'
}

// Date d'il y a N jours au format AAAA-MM-JJ
const ilYa = (jours) => new Date(Date.now() - jours * 86400000).toLocaleDateString('en-CA')

export default function Accueil({ naviguer, surVerrouiller }) {
  const [depenses, setDepenses] = useState(null)
  const [revenus, setRevenus] = useState(null)
  const [seances, setSeances] = useState(null)
  const [recus, setRecus] = useState(0) // questionnaires reçus en ligne
  const [derniereWispr, setDerniereWispr] = useState(undefined)
  const [aDeclarer, setADeclarer] = useState(undefined)
  const [rappelsFaits, setRappelsFaits] = useState([])
  const [clients, setClients] = useState([])
  const [objectif, setObjectif] = useState(5)
  const synchro = useEtatSynchro()

  // Recharge au départ et quand la synchronisation a reçu des nouveautés
  useEffect(() => {
    listerDepenses().then(setDepenses)
    listerRevenus().then(setRevenus)
    toutesLesSeances().then(setSeances)
    nombreReponsesEnAttente().then(setRecus).catch(() => setRecus(0))
    derniereImportation().then(setDerniereWispr)
    listerClients().then(setClients)
    declarationAFaire(aujourdhui()).then(setADeclarer)
    lireReglages().then((r) => {
      setObjectif(r.objectifClientsSemaine)
      setRappelsFaits(r.rappelsFaits || [])
    })
  }, [synchro.recus])

  const pret = depenses && revenus && seances && derniereWispr !== undefined && aDeclarer !== undefined
  const echeance = echeancesAVenir(aujourdhui()).find((e) => !rappelsFaits.includes(e.id))
  const echus = seances ? dossiersEchus(finsDeConservation(clients, seances), aujourdhui()) : []
  const pas = pret ? prochainPas(depenses, revenus, seances, recus, derniereWispr, aDeclarer, echeance, echus) : null
  async function rappelFait(id) {
    const l = [...rappelsFaits, id]
    setRappelsFaits(l)
    await enregistrerReglages({ rappelsFaits: l })
  }

  // Tableau de bord
  const mois = aujourdhui().slice(0, 7)
  const actifs = (revenus || []).filter((r) => r.statut === 'actif')
  const honorairesMois = actifs.filter((r) => r.date.startsWith(mois)).reduce((s, r) => s + r.honorairesCents, 0)
  const clients4sem = actifs.filter((r) => r.date > ilYa(28)).reduce((s, r) => s + r.nbClients, 0)
  const moyenneSemaine = Math.round((clients4sem / 4) * 10) / 10
  const enAttente = actifs.filter((r) => !r.miseDeCoteFaite).reduce((s, r) => s + r.miseDeCote.totalCents, 0)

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
            {pas.fait && <button className="lien centre" onClick={() => rappelFait(pas.fait)}>✅ C'est fait</button>}
          </section>
        )}

        {pret && actifs.length > 0 && (
          <div className="tuiles">
            <div className="tuile">
              <span className="valeur">{enDollars(honorairesMois).replace(/,\d\d/, '')}</span>
              <span className="libelle">honoraires ce mois-ci</span>
            </div>
            <div className={'tuile' + (moyenneSemaine >= objectif ? ' atteint' : '')}>
              <span className="valeur">{String(moyenneSemaine).replace('.', ',')}<small> / {objectif}</small></span>
              <span className="libelle">clients par semaine (4 dern. sem.)</span>
            </div>
            <div className="tuile">
              <span className="valeur">{enDollars(enAttente).replace(/,\d\d/, '')}</span>
              <span className="libelle">à mettre de côté</span>
            </div>
          </div>
        )}

        <button className="gros-bouton principal bouton-clients" onClick={() => naviguer({ nom: 'clients' })}>👤 Clients</button>

        <div className="actions-grille">
          <button className="gros-bouton principal" onClick={() => naviguer({ nom: 'revenu' })}>+ Revenu</button>
          <button className="gros-bouton principal" onClick={() => naviguer({ nom: 'depense' })}>+ Dépense</button>
          <button className="gros-bouton secondaire" onClick={() => naviguer({ nom: 'listeRevenus' })}>Mes revenus</button>
          <button className="gros-bouton secondaire" onClick={() => naviguer({ nom: 'liste' })}>Mes dépenses</button>
        </div>

        <div className="actions-grille">
          <button className="gros-bouton secondaire" onClick={() => naviguer({ nom: 'taxes' })}>🧾 TPS/TVQ</button>
          <button className="gros-bouton secondaire" onClick={() => naviguer({ nom: 'rapportAnnuel' })}>📊 Rapport annuel</button>
          <button className="gros-bouton secondaire" onClick={() => naviguer({ nom: 'kilometrage' })}>🚗 Kilométrage</button>
          <button className="gros-bouton secondaire" onClick={() => naviguer({ nom: 'rencontres' })}>🎙️ Mes rencontres</button>
        </div>

        {synchro.statut === 'deconnecte' ? (
          <button className="gros-bouton principal bouton-synchro" onClick={() => naviguer({ nom: 'reconnecter' })}>
            🔑 Synchronisation en pause — me reconnecter
          </button>
        ) : synchro.statut === 'inactive' ? (
          <button className="gros-bouton secondaire bouton-synchro" onClick={() => naviguer({ nom: 'synchro' })}>
            ☁️ Synchronisation : activer ou me connecter
          </button>
        ) : (
          <button className="lien centre etat-synchro" onClick={() => synchroniser()}>{texteSynchro(synchro)}</button>
        )}
      </main>
    </div>
  )
}
