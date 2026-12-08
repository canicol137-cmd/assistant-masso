// Catalogue des manœuvres par catégorie — noms tirés de tes livres de cours AMS
// (« Volet Détente » et « Volet Tensions musculaires »). Tu peux en ajouter dans l'app.
// Sert à cocher les manœuvres et à RÉDIGER AUTOMATIQUEMENT la description du soin.

export const CATALOGUE = {
  Effleurage: ['général', 'en cercles, mains juxtaposées', 'mains alternées', 'en cercles, mains superposées', 'en aller-retour',
    'en éventail', 'en ailes de papillon', 'en 8', 'des PV à la paume', 'des interosseux', 'des malléoles en cercle'],
  Foulage: ['général', 'des PV', 'faux pétrissage des PV', 'spécifique', 'sur place', 'de séparation'],
  Drainage: ['en bracelet', 'en bracelet ouvert', 'des PV en main rabot', 'au pouce'],
  Pétrissage: ['glissé', 'non glissé', 'en bracelet', 'aux poings', 'aux doigts', 'aux pouces'],
  'Décongestion tissulaire': ['en bicyclette', 'en zigzag', 'en ourlet'],
  Friction: ['mains à plat', 'de la paume', 'du bout de 2 ou 3 doigts', 'ponçage au pouce', 'glissée'],
  Percussion: ['tapotements', 'hachures digitales', 'hachures ulnaires', 'martèlements'],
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

// ---------- LA description du soin, rédigée automatiquement ----------
export function descriptionSoin(s) {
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
