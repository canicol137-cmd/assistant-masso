// Catalogue des manœuvres par catégorie — noms tirés de tes livres de cours AMS
// (« Volet Détente » et « Volet Tensions musculaires »). Tu peux en ajouter dans l'app.
// Sert à cocher les manœuvres et à RÉDIGER AUTOMATIQUEMENT la description du soin.

import { descriptionZones, structureZones, zonesIncompletes } from './zonesSoin.js'
import { descriptionDetente, structureDetente } from './routineDetente.js'

export const CATALOGUE = {
  Effleurage: ['général', 'en cercles, mains juxtaposées', 'mains alternées', 'en cercles, mains superposées', 'en aller-retour',
    'en éventail', 'en ailes de papillon', 'en 8', 'des PV à la paume', 'des interosseux', 'des malléoles en cercle'],
  Foulage: ['général', 'des PV', 'faux pétrissage des PV', 'spécifique', 'sur place', 'de séparation'],
  Drainage: ['en bracelet', 'en bracelet ouvert', 'des PV en main rabot', 'au pouce'],
  Pétrissage: ['glissé', 'non glissé', 'en bracelet', 'aux poings', 'aux doigts', 'aux pouces'],
  'Décongestion tissulaire': ['en bicyclette', 'en zigzag', 'en ourlet'],
  Friction: ['mains à plat', 'de la paume', 'du bout de 2 ou 3 doigts', 'ponçage au pouce', 'glissée'],
  Percussion: ['tapotements', 'hachures digitales', 'hachures ulnaires', 'martèlements'],
  // Formation continue AMS « Thérapie myofasciale optimisée 1 » (TMO-115) : peau sans huile, maintien ≈ 5 min
  'Thérapie myofasciale': ['étirement dirigé (contre résistance)', 'étirement guidé (vers la facilité)',
    'élongation tissulaire (mains croisées)', 'rapprochement tissulaire (Lock)',
    'mise en tension des PV (avant-bras)', 'mise en tension des PV (mains)',
    'élongation costale en latéral', 'élongation costale en latéral, appui coude', 'plaquage postérieur de la scapula',
    'assouplissement thoraco-abdominal', 'mise en tension du diaphragme, même côté', 'mise en tension du diaphragme, côté opposé',
    'assouplissement sterno-claviculaire', 'ouverture pectorale bilatérale', 'ouverture pectorale en rotation latérale',
    'apaisement cervico-dorsal'],
}

// Rappels de la Thérapie myofasciale optimisée (TMO-115), affichés quand la catégorie est cochée
export const CATEGORIE_TMO = 'Thérapie myofasciale'
export function rappelsTMO(zone) {
  const m = zone.categories?.[CATEGORIE_TMO]
  if (!m) return []
  const r = ['Segment dégagé et peau sans huile, HE ni rubéfiant (éponger, ou retirer à l\'alcool si c\'est en fin de massage).',
    'Maintien d\'environ 5 min par technique; étirement guidé (vers la facilité) si la zone est aiguë ou inflammée.']
  if (m.some((t) => t.startsWith('élongation costale'))) r.push('Élongation costale : aucune pression sur les côtes flottantes.')
  if (m.includes('élongation costale en latéral, appui coude')) r.push('Appui coude : technique intense pour les épaules et le dos, questionne le client sur son ressenti.')
  const huileux = (zone.outils || []).filter((o) => /rubéfiant|huile essentielle/i.test(o))
  if (huileux.length) r.unshift(`⚠️ ${huileux.join(' et ')} sur cette zone : pas compatible avec la thérapie myofasciale (glissement).`)
  return r
}

// Régions (nouvelle nomenclature anatomique), selon la position
export const REGIONS = {
  procubitus: ['dos', 'demi-dos', 'paravertébraux (PV)', 'lombaires', 'trapèzes supérieurs', 'nuque', 'glutéaux',
    'cuisses postérieures', 'jambes postérieures', 'pieds (semelle)', 'membres supérieurs'],
  decubitus: ['cou', 'trapèzes supérieurs', 'pectoraux', 'épaules', 'bras', 'avant-bras', 'mains', 'cuisses antérieures',
    'jambes antérieures', 'pieds', 'visage', 'tête'],
}

export const COTES = ['bilatéral', 'côté droit', 'côté gauche']

// Pluriel des catégories pour la phrase (« Effleurages », « Décongestion tissulaire »)
const PLURIEL = {
  Effleurage: 'Effleurages', Foulage: 'Foulages', Drainage: 'Drainages', Pétrissage: 'Pétrissages',
  Friction: 'Frictions', Percussion: 'Percussions', 'Décongestion tissulaire': 'Décongestion tissulaire',
}

// « a, b et c »
const enumerer = (l) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`)

// Phrase pour UNE catégorie, ex. :
// « Effleurages (général, en éventail) au dos et aux trapèzes supérieurs, côté droit. »
function phrase(categorie, d = {}) {
  const nom = PLURIEL[categorie] ?? categorie
  const manoeuvres = d.manoeuvres?.length ? ` (${d.manoeuvres.join(', ')})` : ''
  const regions = d.regions?.length ? ` — ${enumerer(d.regions)}` : ''
  const cote = d.cote && d.cote !== 'bilatéral' ? `, ${d.cote}` : d.cote === 'bilatéral' && d.regions?.length ? ', bilatéral' : ''
  return `${nom}${manoeuvres}${regions}${cote}.`
}

// Ce qui manque pour qu'une catégorie cochée soit bien décrite
export function categoriesIncompletes(s) {
  if (s.detente?.segments?.length && !s.zones?.length) return [] // détente : la routine suffit
  if (s.zones?.length) return zonesIncompletes(s) // nouvelles notes : par zone
  const manque = []
  for (const position of ['procubitus', 'decubitus'])
    for (const cat of s.manoeuvres?.[position] || []) {
      if (cat === 'Routine du grand dos') continue
      const d = s.detail?.[position]?.[cat]
      const ancienneDescription = s.descriptions?.[position]?.[cat]?.trim() // notes faites avant cette version
      if (!ancienneDescription && (!d?.manoeuvres?.length || !d?.regions?.length))
        manque.push(`${cat} (${position === 'procubitus' ? 'procubitus' : 'décubitus'}) : coche au moins une manœuvre et une région`)
    }
  return manque
}

// ---------- Le soin en TABLEAU (pour un affichage lisible) ----------
// Retourne des sections : [{ titre: 'Procubitus', lignes: [{ quoi: 'Effleurages', comment: 'général · en éventail',
//   ou: 'dos, trapèzes supérieurs', cote: 'bilatéral' }] }, …]
export function structureSoin(s) {
  if (s.detente?.segments?.length && !s.zones?.length) return structureDetente(s) // détente : segments dans l'ordre
  if (s.zones?.length) return structureZones(s) // nouvelles notes : par zone, en ordre chronologique
  const sections = []
  for (const position of ['procubitus', 'decubitus']) {
    const cats = s.manoeuvres?.[position] || []
    if (!cats.length) continue
    const lignes = cats.map((cat) => {
      if (cat === 'Routine du grand dos') return { quoi: 'Routine du grand dos', comment: 'activation du système parasympathique' }
      const d = s.detail?.[position]?.[cat]
      const ancienne = s.descriptions?.[position]?.[cat]?.trim()
      return {
        quoi: PLURIEL[cat] ?? cat,
        comment: d?.manoeuvres?.length ? d.manoeuvres.join(' · ') : ancienne || '',
        ou: d?.regions?.length ? d.regions.join(', ') : '',
        cote: d?.regions?.length ? d.cote || '' : '',
      }
    })
    sections.push({ titre: position === 'procubitus' ? 'Procubitus' : 'Décubitus', lignes })
  }
  const outils = (s.outils || []).map((o) => ({
    quoi: o.nom === 'Huile essentielle' ? 'Huiles essentielles' : o.nom,
    comment: o.nom === 'Huile essentielle' ? (s.huilesEssentielles || []).join(' · ') : '',
    ou: o.ou || '',
  }))
  if (s.produits?.length) outils.push({ quoi: 'Huiles et produits', comment: s.produits.join(' · ') })
  if (outils.length) sections.push({ titre: 'Outils et produits', lignes: outils })
  return sections
}

// ---------- LA description du soin, rédigée automatiquement (texte suivi) ----------
export function descriptionSoin(s) {
  if (s.detente?.segments?.length && !s.zones?.length) return descriptionDetente(s)
  if (s.zones?.length) return descriptionZones(s)
  const paragraphes = []
  for (const position of ['procubitus', 'decubitus']) {
    const cats = s.manoeuvres?.[position] || []
    if (!cats.length) continue
    const lignes = cats.map((cat) => {
      if (cat === 'Routine du grand dos') return 'Routine du grand dos (activation du système parasympathique).'
      const ancienne = s.descriptions?.[position]?.[cat]?.trim()
      return s.detail?.[position]?.[cat] ? phrase(cat, s.detail[position][cat]) : ancienne ? `${PLURIEL[cat] ?? cat} : ${ancienne}.` : `${PLURIEL[cat] ?? cat}.`
    })
    paragraphes.push(`En ${position === 'procubitus' ? 'procubitus' : 'décubitus'} : ${lignes.join(' ')}`)
  }
  const outils = (s.outils || []).map((o) => {
    let nom = o.nom === 'Huile essentielle' && s.huilesEssentielles?.length ? `Huiles essentielles (${s.huilesEssentielles.join(', ')})` : o.nom
    return o.ou ? `${nom} — ${o.ou}` : nom
  })
  if (outils.length) paragraphes.push(`Outils : ${outils.join('; ')}.`)
  if (s.produits?.length) paragraphes.push(`Huiles et produits : ${s.produits.join(', ')}.`)
  return paragraphes.join('\n')
}
