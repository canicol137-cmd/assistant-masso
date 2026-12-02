// Catégories de dépenses = lignes du formulaire TP-80 (voir REFERENCES, section 1.3).
// « principale: true » = affichée tout de suite; les autres sont sous « Autres catégories ».
// « question » = petite question à poser au moment de la saisie (règles de la section 1.4).
export const CATEGORIES = [
  { id: 'fournitures', ligne: 226, nom: 'Fournitures', icone: '🧴', principale: true, exemples: 'Huiles, HE, rubéfiant, draps, désinfectant' },
  { id: 'formation', ligne: 246, nom: 'Formation continue', icone: '🎓', principale: true, question: 'formation' },
  { id: 'publicite', ligne: 200, nom: 'Publicité', icone: '📣', principale: true, exemples: "Pub Facebook/Instagram, cartes d'affaires" },
  { id: 'telecom', ligne: 238, nom: 'Cellulaire et Internet', icone: '📱', principale: true, question: 'telecom' },
  { id: 'loyer', ligne: 232, nom: 'Location de salle', icone: '🏠', principale: true, exemples: 'Salle à la journée (ex. Thetford)' },
  { id: 'cotisation', ligne: 246, nom: 'Cotisation RMPQ', icone: '🪪', principale: true },
  { id: 'assurance', ligne: 210, nom: 'Assurance', icone: '🛡️', exemples: 'Responsabilité professionnelle', sansTaxes: true,
    note: "Pas de TPS/TVQ sur l'assurance : la taxe sur les primes n'est pas récupérable." },
  { id: 'equipement', ligne: 240, nom: 'Équipement durable', icone: '🛏️', exemples: 'Table, vibromasseur, Orthocollator, ordinateur',
    note: "Déduit sur plusieurs années (amortissement), pas d'un coup." },
  { id: 'vehicule', ligne: 220, nom: 'Véhicule', icone: '🚗', exemples: 'Essence, entretien',
    note: 'Seule la partie « affaires » comptera, selon ton kilométrage.' },
  { id: 'deplacement', ligne: 236, nom: 'Déplacement (sans auto)', icone: '🅿️', exemples: 'Hébergement, stationnement en formation' },
  { id: 'admin', ligne: 216, nom: 'Frais bancaires et logiciels', icone: '💻' },
  { id: 'bureau', ligne: 222, nom: 'Frais de bureau', icone: '📎', exemples: 'Papeterie, impression' },
  { id: 'repas', ligne: 218, nom: 'Repas et représentation', icone: '🍽️', note: 'Seule la partie déductible comptera au rapport annuel.' },
  { id: 'comptable', ligne: 228, nom: 'Comptable et juridique', icone: '📑' },
  { id: 'congres', ligne: 224, nom: 'Congrès', icone: '🎤' },
  { id: 'permis', ligne: 204, nom: "Taxes d'affaires et permis", icone: '📜' },
  { id: 'autre', ligne: 246, nom: 'Autre', icone: '📦' },
]

export const categorie = (id) => CATEGORIES.find((c) => c.id === id)

// Ligne du TP-80 finale selon les réponses aux questions.
// null = pas une dépense courante déductible (elle reste notée, mais à part).
export function ligneFinale(contenu) {
  const cat = categorie(contenu.categorieId)
  if (!cat) return null
  if (cat.question === 'formation' && contenu.formation?.meneATitre) return null
  if (cat.question === 'telecom' && contenu.telecom?.type === 'achat') return contenu.telecom.exclusif ? 240 : null
  return cat.ligne
}
