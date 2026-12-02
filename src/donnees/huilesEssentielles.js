// Huiles essentielles courantes en massage (liste de départ; tu peux en ajouter).
// Avertissements = SEULEMENT ceux de tes références (section 4.5, cours Aromathérapie 1) :
//   photo : photosensibilisante (zestes d'agrumes pressés à froid) → éviter les UV 12 à 24 h
//   dermo : dermocaustique → toujours diluée
export const HUILES_ESSENTIELLES = [
  { nom: 'Marjolaine à coquilles' },
  { nom: 'Lavande vraie' },
  { nom: 'Lavandin' },
  { nom: 'Eucalyptus citronné' },
  { nom: 'Eucalyptus radié' },
  { nom: 'Gaulthérie couchée' },
  { nom: 'Menthe poivrée', dermo: true },
  { nom: 'Romarin à camphre', dermo: true },
  { nom: 'Romarin à cinéole', dermo: true },
  { nom: 'Hélichryse italienne' },
  { nom: 'Camomille romaine' },
  { nom: 'Petit grain bigarade' },
  { nom: 'Basilic tropical' },
  { nom: 'Laurier noble' },
  { nom: 'Géranium rosat' },
  { nom: 'Ylang-ylang' },
  { nom: 'Ravintsara' },
  { nom: 'Arbre à thé (tea tree)' },
  { nom: 'Sapin baumier' },
  { nom: 'Épinette noire' },
  { nom: 'Pin sylvestre' },
  { nom: 'Cyprès' },
  { nom: 'Genévrier' },
  { nom: 'Gingembre' },
  { nom: 'Poivre noir' },
  { nom: 'Encens (oliban)' },
  { nom: 'Clou de girofle', dermo: true },
  { nom: 'Thym', dermo: true },
  { nom: 'Cannelle', dermo: true },
  { nom: 'Orange douce', photo: true },
  { nom: 'Citron', photo: true },
  { nom: 'Bergamote', photo: true },
  { nom: 'Pamplemousse', photo: true },
  { nom: 'Mandarine', photo: true },
]

const parNom = new Map(HUILES_ESSENTIELLES.map((h) => [h.nom, h]))

// Avertissements pour les HE choisies pendant une séance
export function avertissementsHE(noms = []) {
  const a = []
  const photo = noms.filter((n) => parNom.get(n)?.photo)
  const dermo = noms.filter((n) => parNom.get(n)?.dermo)
  if (photo.length) a.push(`${photo.join(', ')} : photosensibilisante — demande si le client s'expose au soleil dans les 12 à 24 h.`)
  if (dermo.length) a.push(`${dermo.join(', ')} : dermocaustique — toujours diluée.`)
  return a
}
