// Les notes de séance (plan de séance de l'AMS, REFERENCES section 3.2).
// Une note « validée » est datée et verrouillée : une correction ajoute une version
// (comme un trait sur une erreur au papier). La dictée brute n'est jamais écrasée.
import { ajouterVersion, dernieresVersions, historique } from './base.js'
import { categoriesIncompletes } from './manoeuvres.js'

const TYPE = 'seance'

// Listes de base (tu peux en ajouter : elles sont gardées dans ⚙️ Réglages)
export const MANOEUVRES = ['Routine du grand dos', 'Effleurage', 'Foulage', 'Drainage', 'Pétrissage', 'Friction', 'Percussion', 'Décongestion tissulaire']
export const OUTILS = ['Huile essentielle', 'Rubéfiant (MyoRub+)', 'Baume Ehrlich', 'Brosse hyperhémiante', 'Vibromasseur', 'Promag', 'Orthocollator (HYDRO)', 'Sac chauffant électrique']
export const CONSEILS = ['Hydratation', 'Étirements', 'Bain de sel d\'Epsom ou Myosel', 'Rubéfiant à la maison', 'Alimentation légère 24 h',
  'Respiration diaphragmatique', 'Étirement des pectoraux', 'Automassage à la balle']
export const REFERENCES_PRO = ['Massothérapeute spécialisé', 'Orthothérapeute', 'Kinésithérapeute', 'Autre professionnel de la santé']
export const DUREES = [60, 90, 120]
export const RAISONS = ['Détente', 'Tensions musculaires']

// Éléments obligatoires pour valider : RMPQ art. 9.1.1 c et d (date, motif, durée, nature des soins)
// + le détail des manœuvres (demandé par l'AMS). Retourne ce qui manque (vide = on peut valider).
export function manquantsPourValider(s) {
  const manque = []
  if (!s.date) manque.push('la date')
  if (!s.raison) manque.push('le motif (Détente ou Tensions musculaires)')
  if (!s.duree) manque.push('la durée')
  const soins = (s.zones?.length || 0) + (s.detente?.segments?.length || 0) + (s.manoeuvres?.procubitus?.length || 0) + (s.manoeuvres?.decubitus?.length || 0) + (s.outils?.length || 0)
  if (soins === 0) manque.push('la nature des soins (au moins une manœuvre ou un outil)')
  const incompletes = categoriesIncompletes(s)
  if (incompletes.length) manque.push('le détail des manœuvres — ' + incompletes.join('; '))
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


// L'analyse avant le soin (anamnèse, observation, tests, palpation, hypothèse), en lignes « libellé : valeur »
// (seulement ce qui est rempli). Sert à la fiche, au PDF Medexa et à l'IA.
export function lignesAnalyse(s) {
  const t = s.tensions || {}
  const a = s.analyse || {}
  const g = a.general || {}, o = a.observation || {}, te = a.tests || {}, h = a.htc || {}
  const joindre = (...l) => l.flat().filter(Boolean).join(' · ')
  return [
    ['Où', t.zonePrioritaire],
    ['Depuis', joindre(t.depuis, t.horaire?.length ? t.horaire.join(', ').toLowerCase() : t.moment?.toLowerCase())],
    ['Type de douleur', joindre(t.typesDouleur || [])],
    ['Mouvements qui la recréent', t.mouvements],
    ['Élément déclencheur', t.commentArrive],
    ['Zones connexes', joindre((t.zonesConnexes || []).filter(Boolean))],
    ['Travail', joindre(g.travail || [], g.travailDetails)],
    ['Activité physique', g.activite],
    ['Sommeil', joindre(g.sommeil?.length ? `sur le ${g.sommeil.join(' ou ').toLowerCase()}` : '', g.qualiteSommeil ? `qualité ${g.qualiteSommeil.toLowerCase()}` : '')],
    ['Antécédents', g.antecedents],
    ['Médication', g.medication],
    ['Allergies', g.allergies],
    ['Alignement', o.alignement],
    ['Œdème / inflammation', o.oedeme === 'Oui' ? joindre('oui', o.oedemeOu) : o.oedeme === 'Non' ? 'non' : ''],
    ['Posture antalgique', o.antalgique === 'Oui' ? joindre('oui', o.antalgiqueQuoi) : o.antalgique === 'Non' ? 'non' : ''],
    ['Tests PAC', te.pac],
    ['Tests spécifiques', te.specifiques],
    ['Palpation', a.palpation],
    ['Hypothèse (état + structure + influence)', joindre(h.etat, h.structure, h.influence)],
    ['Objectifs', a.objectifs ? `${a.objectifs}${a.objectifsValides ? ' (validés avec le client)' : ''}` : ''],
  ].filter(([, v]) => v && String(v).trim())
}

// Ordre des étapes d'une séance, comme le déroulement réel du rendez-vous :
// Avant (avec le client) → Après (avec le client) → Dictée (seul) → Soins → Valider.
// Les numéros internes restent : 1 Avant, 2 Dictée, 3 Soins, 4 Après, 5 Valider.
export const ORDRE_ETAPES = [1, 4, 2, 3, 5]
export const NOMS_ETAPES = { 1: 'Avant', 4: 'Après', 2: 'Dictée', 3: 'Soins', 5: 'Valider' }
export const rangEtape = (n) => ORDRE_ETAPES.indexOf(n) + 1 // position affichée (1 à 5)

// Conseils qui demandent une précision écrite à la main (ex. quels étirements), sans créer un nouveau conseil
export const CONSEILS_A_PRECISER = {
  'Étirements': { question: 'Quels étirements as-tu donnés?', exemple: 'ex. étirement du trapèze supérieur, 3 × 30 s' },
  'Rubéfiant à la maison': { question: 'Quel rubéfiant, et où?', exemple: 'ex. MyoRub+ sur les trapèzes, soir' },
  "Bain de sel d'Epsom ou Myosel": { question: 'Lequel, et à quelle fréquence?', exemple: 'ex. Myosel, 2 fois par semaine' },
  'Automassage à la balle': { question: 'Où, et comment?', exemple: 'ex. pectoral D contre un mur, 1 min' },
}
// Tous les autres conseils peuvent aussi recevoir une précision (lien « + préciser »)

// Les conseils avec leur précision, ex. « Étirements (trapèze supérieur, pectoraux) »
export const conseilsAvecDetails = (s) =>
  (s.conseils || []).map((c) => (s.conseilsDetails?.[c]?.trim() ? `${c} (${s.conseilsDetails[c].trim()})` : c))
