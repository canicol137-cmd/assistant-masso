import { categoriesOrdonnees } from './ordreManoeuvres.js'
// Le soin découpé en ZONES, dans l'ordre où tu les as travaillées (ordre chronologique).
// Comme le protocole AMS pour les tensions musculaires : grand dos → zone prioritaire → zones connexes.
//
// Une zone = { id, type, nom, position, cote, categories: { Effleurage: ['général', …] }, outils: ['Rubéfiant (MyoRub+)', …] }

export const POSITIONS = { procubitus: 'procubitus', decubitus: 'décubitus', lateral: 'décubitus latéral' }

export const TYPES_ZONE = {
  grandDos: 'Grand dos',
  prioritaire: 'Zone prioritaire',
  connexe: 'Zone connexe',
  autre: 'Autre zone',
}

const PLURIEL = {
  Effleurage: 'Effleurages', Foulage: 'Foulages', Drainage: 'Drainages', Pétrissage: 'Pétrissages',
  Friction: 'Frictions', Percussion: 'Percussions', 'Décongestion tissulaire': 'Décongestion tissulaire',
}

export const nouvelleZone = (type, nom = '', position = 'procubitus') => ({
  id: crypto.randomUUID(),
  type,
  nom,
  position,
  cote: 'bilatéral',
  routine: type === 'grandDos', // la routine du grand dos est cochée d'avance
  categories: {},
  outils: [],
})

// Une seule zone PRIORITAIRE par soin : les autres « prioritaires » deviennent des zones connexes.
// On garde celle qui correspond à la zone prioritaire notée avant la séance (sinon la première).
export function unePrioritaire(zones = [], zoneNotee = '') {
  const simple = (t) => (t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
  const prioritaires = zones.filter((z) => z.type === 'prioritaire')
  if (prioritaires.length <= 1) return zones
  const n = simple(zoneNotee)
  const gardee = prioritaires.find((z) => n && (simple(z.nom).includes(n) || n.includes(simple(z.nom)))) ?? prioritaires[0]
  return zones.map((z) => (z.type === 'prioritaire' && z !== gardee ? { ...z, type: 'connexe' } : z))
}

// Zones de départ, à partir de ce qui a été noté AVANT la séance
export function zonesInitiales(s) {
  const zones = [nouvelleZone('grandDos', 'dos', 'procubitus')]
  if (s.raison === 'Tensions musculaires') {
    if (s.tensions?.zonePrioritaire?.trim()) zones.push(nouvelleZone('prioritaire', s.tensions.zonePrioritaire.trim()))
    for (const z of s.tensions?.zonesConnexes || []) if (z.trim()) zones.push(nouvelleZone('connexe', z.trim()))
  }
  return zones
}

// Liste des outils (pour les alertes), avec les zones où ils ont servi
export function outilsDesZones(zones = []) {
  const parOutil = new Map()
  for (const z of zones) for (const o of z.outils || []) parOutil.set(o, [...(parOutil.get(o) || []), z.nom].filter(Boolean))
  return [...parOutil].map(([nom, lieux]) => ({ nom, ou: lieux.join(', ') }))
}

// Titre d'une zone, ex. « 2. Zone prioritaire — trapèze supérieur droit (procubitus) »
export function titreZone(z, i) {
  const position = POSITIONS[z.position] ?? 'procubitus'
  const cote = z.cote && z.cote !== 'bilatéral' ? `, ${z.cote}` : ''
  return `${i + 1}. ${TYPES_ZONE[z.type]}${z.nom ? ` — ${z.nom}` : ''} (${position}${cote})`
}

// Le soin en tableau : une section par zone, dans l'ordre
export function structureZones(s) {
  const sections = s.zones.map((z, i) => {
    const lignes = []
    if (z.routine) lignes.push({ quoi: 'Routine du grand dos', comment: 'activation du système parasympathique' })
    for (const [cat, manoeuvres] of categoriesOrdonnees(z)) // drainage en dernier (spécifique → général)
      lignes.push({ quoi: PLURIEL[cat] ?? cat, comment: manoeuvres.join(' · ') })
    if (z.outils?.length) {
      const avecHE = z.outils.map((o) => (o === 'Huile essentielle' && s.huilesEssentielles?.length ? `HE (${s.huilesEssentielles.join(', ')})` : o))
      lignes.push({ quoi: 'Outils', comment: avecHE.join(' · ') })
    }
    return { titre: titreZone(z, i), lignes }
  })
  if (s.produits?.length) sections.push({ titre: 'Huiles et produits', lignes: [{ quoi: 'Produits', comment: s.produits.join(' · ') }] })
  return sections
}

// La même chose en texte suivi (gardé au dossier)
export function descriptionZones(s) {
  return structureZones(s)
    .map((sec) => `${sec.titre} : ${sec.lignes.map((l) => `${l.quoi} (${l.comment})`).join('; ')}.`)
    .join('\n')
}

// Ce qui manque dans les zones pour pouvoir valider
export function zonesIncompletes(s) {
  const manque = []
  s.zones.forEach((z, i) => {
    const n = `zone ${i + 1}`
    if (!z.nom?.trim()) manque.push(`${n} : indique la région`)
    const rien = !z.routine && !Object.keys(z.categories || {}).length && !z.outils?.length
    if (rien) manque.push(`${n} (${z.nom || '?'}) : coche au moins une manœuvre ou un outil`)
    for (const [cat, m] of Object.entries(z.categories || {})) if (!m.length) manque.push(`${n} : coche au moins une manœuvre de ${cat.toLowerCase()}`)
  })
  return manque
}
