// Les notes de séance (plan de séance de l'AMS, REFERENCES section 3.2).
// Une note « validée » est datée et verrouillée : une correction ajoute une version
// (comme un trait sur une erreur au papier). La dictée brute n'est jamais écrasée.
import { ajouterVersion, dernieresVersions, historique } from './base.js'

const TYPE = 'seance'

// Listes de base (tu peux en ajouter : elles sont gardées dans ⚙️ Réglages)
export const MANOEUVRES = ['Routine du grand dos', 'Effleurage', 'Foulage', 'Drainage', 'Pétrissage', 'Friction', 'Percussion', 'Décongestion tissulaire']
export const OUTILS = ['Huile essentielle', 'Rubéfiant (MyoRub+)', 'Baume Ehrlich', 'Brosse hyperhémiante', 'Vibromasseur', 'Promag', 'Orthocollator (HYDRO)', 'Sac chauffant électrique']
export const CONSEILS = ['Hydratation', 'Étirements', 'Bain de sel d\'Epsom ou Myosel', 'Rubéfiant à la maison', 'Alimentation légère 24 h']
export const REFERENCES_PRO = ['Massothérapeute spécialisé', 'Orthothérapeute', 'Kinésithérapeute', 'Autre professionnel de la santé']
export const DUREES = [60, 90, 120]
export const RAISONS = ['Détente', 'Tensions musculaires']

// Tes profs demandent de DÉCRIRE les manœuvres utilisées dans chaque catégorie.
// Retourne les catégories cochées sans description, ex. ['Effleurage (procubitus)'].
export function categoriesSansDescription(s) {
  const manque = []
  for (const position of ['procubitus', 'decubitus'])
    for (const cat of s.manoeuvres?.[position] || [])
      if (cat !== 'Routine du grand dos' && !s.descriptions?.[position]?.[cat]?.trim())
        manque.push(`${cat} (${position === 'procubitus' ? 'procubitus' : 'décubitus'})`)
  return manque
}

// Éléments obligatoires pour valider : RMPQ art. 9.1.1 c et d (date, motif, durée, nature des soins)
// + la description des manœuvres demandée par l'AMS. Retourne ce qui manque (vide = on peut valider).
export function manquantsPourValider(s) {
  const manque = []
  if (!s.date) manque.push('la date')
  if (!s.raison) manque.push('le motif (Détente ou Tensions musculaires)')
  if (!s.duree) manque.push('la durée')
  const soins = (s.manoeuvres?.procubitus?.length || 0) + (s.manoeuvres?.decubitus?.length || 0) + (s.outils?.length || 0)
  if (soins === 0) manque.push('la nature des soins (au moins une manœuvre ou un outil)')
  const sansDescription = categoriesSansDescription(s)
  if (sansDescription.length) manque.push('la description des manœuvres : ' + sansDescription.join(', '))
  return manque
}

export async function ajouterSeance(contenu) {
  const id = crypto.randomUUID()
  await ajouterVersion(TYPE, id, contenu)
  return id
}

export async function modifierSeance(id, contenu, raison) {
  await ajouterVersion(TYPE, id, { ...contenu, raisonCorrection: raison || null })
}

// Séances d'un client (version actuelle), de la plus récente à la plus ancienne
export async function seancesDuClient(clientId) {
  const toutes = await dernieresVersions(TYPE)
  return toutes.filter((s) => s.clientId === clientId).sort((a, b) => b.date.localeCompare(a.date) || b.enregistreLe.localeCompare(a.enregistreLe))
}

export async function toutesLesSeances() {
  return dernieresVersions(TYPE)
}

export const historiqueSeance = (id) => historique(id)

// « Effleurage : en éventail, superficiel; Foulage : … »
export const decrites = (s, position) =>
  s.manoeuvres[position].length
    ? s.manoeuvres[position].map((c) => (s.descriptions?.[position]?.[c] ? `${c} : ${s.descriptions[position][c]}` : c)).join(' · ')
    : '—'
