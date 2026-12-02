// Questionnaire de santé de l'Académie de massage scientifique (REFERENCES, section 3.1).
// Chaque question se répond par Oui / Non, avec des précisions si Oui.
// « details » = cases à cocher qui servent aux ALERTES de sécurité (sections 4.4 à 4.6).
export const QUESTIONS_SANTE = [
  { id: 'respiratoire', texte: 'Maladie respiratoire', precision: 'Laquelle?',
    details: [{ id: 'asthme', texte: 'Asthme' }, { id: 'oedeme', texte: 'Œdème pulmonaire' }] },
  { id: 'cardiaque', texte: 'Maladie cardiaque', precision: 'Laquelle? Médicamentée?',
    details: [
      { id: 'grave', texte: 'Maladie cardiovasculaire grave' },
      { id: 'avc', texte: 'AVC ou artériosclérose non médicamentés' },
      { id: 'coronaropathie', texte: 'Coronaropathie aiguë' },
      { id: 'chirurgie', texte: 'Chirurgie cardiaque il y a moins de 3 mois' },
      { id: 'stimulateur', texte: 'Stimulateur cardiaque' },
    ] },
  { id: 'chronique', texte: 'Maladie chronique', precision: 'Laquelle?',
    details: [{ id: 'cancer', texte: 'Cancer' }, { id: 'parkinson', texte: 'Parkinson' }, { id: 'hemophilie', texte: 'Hémophilie' }] },
  { id: 'tension', texte: 'Tension artérielle (haute ou basse)', precision: 'Précisions' },
  { id: 'peau', texte: 'Maladie ou lésion de la peau', precision: 'Où? Laquelle?',
    details: [
      { id: 'virale', texte: 'Lésion virale (herpès, verrues, zona)' },
      { id: 'plaie', texte: 'Plaie, brûlure, infection ou inflammation de la peau' },
      { id: 'parasites', texte: 'Parasites (poux, gale)' },
    ] },
  { id: 'contagieuse', texte: 'Maladie contagieuse', precision: 'Laquelle?' },
  { id: 'diabete', texte: 'Diabète ou hypoglycémie', precision: 'Précisions' },
  { id: 'phlebite', texte: 'Phlébite ou varices', precision: 'Où?',
    details: [{ id: 'phlebite', texte: 'Phlébite' }, { id: 'varices', texte: 'Varices' }] },
  { id: 'thyroide', texte: 'Problème de thyroïde', precision: 'Précisions' },
  { id: 'constipation', texte: 'Constipation', precision: 'Précisions' },
  { id: 'grossesse', texte: 'Possibilité de grossesse', nombre: 'Nombre de semaines' },
  { id: 'sommeil', texte: 'Troubles du sommeil', precision: 'Précisions' },
  { id: 'allergies', texte: 'Allergies (incluant huiles et produits)', precision: 'Lesquelles?',
    details: [{ id: 'soja', texte: 'Soja' }, { id: 'he', texte: 'Huiles essentielles' }, { id: 'produits', texte: 'Huiles ou produits de massage' }] },
  { id: 'chirurgies', texte: 'Chirurgies', precision: 'Lesquelles et quand?' },
  { id: 'accidents', texte: 'Accidents, entorses, fractures', precision: 'Année et séquelles',
    details: [
      { id: 'fracture', texte: "Fracture il y a moins d'un mois" },
      { id: 'entorse', texte: 'Entorse, claquage ou déchirure il y a moins de 72 h' },
      { id: 'metal', texte: 'Plaques de métal ou vis' },
    ] },
  { id: 'medicaments', texte: 'Médicaments', precision: 'Lesquels?' },
  { id: 'drogueAlcool', texte: 'Drogue ou alcool dans les 3 dernières heures' },
  { id: 'autres', texte: 'Autres problèmes de santé', precision: 'Lesquels?' },
]

// Les deux moitiés du questionnaire (2 étapes de l'assistant)
export const SANTE_PARTIE_1 = QUESTIONS_SANTE.slice(0, 9)
export const SANTE_PARTIE_2 = QUESTIONS_SANTE.slice(9)

export const PRESSIONS = ['Légère', 'Moyenne', 'Profonde']
export const SEXES = ['Femme', 'Homme', 'Autre']

// Âge en années à une date donnée (AAAA-MM-JJ)
export function age(dateNaissance, aLaDate = new Date().toLocaleDateString('en-CA')) {
  if (!dateNaissance) return null
  const [a, m, j] = dateNaissance.split('-').map(Number)
  const [A, M, J] = aLaDate.split('-').map(Number)
  return A - a - (M < m || (M === m && J < j) ? 1 : 0)
}
