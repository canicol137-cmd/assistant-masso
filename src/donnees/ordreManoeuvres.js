// Ordre des manœuvres dans une zone (consigne de tes enseignants AMS) :
// • toutes les catégories du GÉNÉRAL au SPÉCIFIQUE, dans l'ordre où tu les as cochées;
// • le DRAINAGE toujours EN DERNIER, et ses manœuvres du SPÉCIFIQUE au GÉNÉRAL.
// (Ordre « général → spécifique » = l'ordre de ton catalogue; tes ajouts personnels = les plus spécifiques.)
import { CATALOGUE } from './manoeuvres.js'

export const DRAINAGE = 'Drainage'

export function ordonnerCategories(categories = []) {
  return [...categories.filter((c) => c !== DRAINAGE), ...categories.filter((c) => c === DRAINAGE)]
}

export function ordonnerManoeuvres(categorie, manoeuvres = []) {
  const ref = CATALOGUE[categorie] || []
  const rang = (m) => (ref.includes(m) ? ref.indexOf(m) : ref.length) // ajouts personnels : les plus spécifiques
  const generalVersSpecifique = [...manoeuvres].sort((a, b) => rang(a) - rang(b))
  return categorie === DRAINAGE ? generalVersSpecifique.reverse() : generalVersSpecifique
}

// Les catégories d'une zone, dans l'ordre, avec leurs manœuvres ordonnées
export const categoriesOrdonnees = (zone) =>
  ordonnerCategories(Object.keys(zone.categories || {})).map((cat) => [cat, ordonnerManoeuvres(cat, zone.categories[cat])])
