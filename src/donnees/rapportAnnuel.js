// 📊 Rapport annuel : formulaire TP-80 (Québec) ligne par ligne (REFERENCES 1.3), à recopier
// ou à remettre à un comptable. Fédéral (T2125) : mêmes montants par catégorie, à confirmer avec un comptable.
//
// Hypothèses (affichées dans le rapport) :
// • Revenus : 110 = 100 % des honoraires taxes incluses; 114 = TPS/TVQ incluses; 120 = 110 − 114.
// • Dépenses : montant SANS la TPS/TVQ, puisque tu les récupères en CTI/RTI (méthode régulière, à confirmer).
// • 232 Loyer : inclut les frais de location retenus par la clinique (avant taxes).
// • 220 Véhicule : × ton % d'usage d'affaires (kilométrage).
// • 238 Télécom : forfait × % d'affaires inscrit à la saisie.
// • 246 Formation : moins le remboursement RMPQ noté.
// • 218 Repas et 240 Amortissement : montants à confirmer (partie déductible et calcul d'amortissement).
import { CATEGORIES } from './categories.js'

const LIGNES = {
  200: 'Publicité', 204: "Taxes d'affaires et permis", 210: "Primes d'assurance", 216: 'Frais de gestion et d\'administration',
  218: 'Repas et représentation', 220: 'Frais de véhicule (partie 6)', 222: 'Frais de bureau', 224: 'Congrès', 226: 'Fournitures',
  228: 'Frais comptables et juridiques', 232: 'Loyer', 236: 'Frais de déplacement (sans véhicule)', 238: 'Télécommunications',
  240: 'Déduction pour amortissement (partie 7)', 246: 'Autres dépenses',
}
export const A_CONFIRMER = { 218: 'partie déductible à confirmer', 240: "calcul de l'amortissement à faire avec un comptable" }

export function calculerRapport(annee, revenus, depenses, pctVehicule) {
  const an = (d) => d.startsWith(String(annee))
  const rev = revenus.filter((r) => r.statut === 'actif' && an(r.date))
  const dep = depenses.filter((d) => d.statut === 'active' && an(d.date))
  const somme = (l, f) => l.reduce((s, x) => s + (f(x) || 0), 0)

  const l110 = somme(rev, (r) => r.honorairesCents)
  const l114 = somme(rev, (r) => r.tpsCents + r.tvqCents)

  // Dépenses par ligne (montant sans les taxes récupérées)
  const parLigne = Object.fromEntries(Object.keys(LIGNES).map((l) => [l, { cents: 0, details: [] }]))
  const ajouter = (ligne, cents) => {
    if (parLigne[ligne]) parLigne[ligne].cents += cents
  }
  const fraisClinique = somme(rev, (r) => r.fraisCents)
  if (fraisClinique) ajouter(232, fraisClinique) // location retenue par la clinique sur tes virements

  const exclues = []
  let vehiculeBrut = 0
  for (const d of dep) {
    const avantTaxes = d.montantCents - (d.tpsCents || 0) - (d.tvqCents || 0)
    if (d.ligneTP80 == null) { exclues.push(d); continue }
    if (d.ligneTP80 === 220) { vehiculeBrut += avantTaxes; continue }
    let cents = avantTaxes
    if (d.telecom?.type === 'forfait' && d.telecom.pctAffaires != null) cents = Math.round((avantTaxes * d.telecom.pctAffaires) / 100)
    if (d.formation?.remboursementRmpqCents) cents -= d.formation.remboursementRmpqCents
    ajouter(d.ligneTP80, cents)
  }
  const vehicule = pctVehicule != null ? Math.round((vehiculeBrut * pctVehicule) / 100) : 0
  ajouter(220, vehicule)

  const lignes = Object.entries(parLigne).map(([l, v]) => ({ ligne: Number(l), nom: LIGNES[l], cents: v.cents, aConfirmer: A_CONFIRMER[l] ?? null }))
  const totalDepenses = lignes.reduce((s, l) => s + l.cents, 0)
  return {
    annee, nbRevenus: rev.length, nbDepenses: dep.length,
    l110, l114, l120: l110 - l114,
    lignes, totalDepenses,
    vehiculeBrut, pctVehicule,
    exclues, // ex. formation menant à un titre : pas une dépense courante
    beneficeNet: l110 - l114 - totalDepenses,
    categories: CATEGORIES,
  }
}

// Échéances fiscales (REFERENCES 1.2) : rappels dans « Ton prochain petit pas »
export function echeancesAVenir(aujourdhuiIso) {
  const a = Number(aujourdhuiIso.slice(0, 4))
  const liste = [
    { id: `${a}-acompte-03`, date: `${a}-03-15`, titre: 'Acompte provisionnel du 15 mars', texte: 'Seulement si Revenu Québec te demande des acomptes (avis envoyé en février).', debut: `${a}-03-01` },
    { id: `${a}-solde`, date: `${a}-04-30`, titre: `Payer le solde d'impôt ${a - 1}, RRQ et RQAP`, texte: 'Dû le 30 avril, même si la déclaration peut attendre au 15 juin (intérêts sinon).', debut: `${a}-04-01` },
    { id: `${a}-acompte-06`, date: `${a}-06-15`, titre: 'Acompte provisionnel du 15 juin', texte: 'Seulement si Revenu Québec te demande des acomptes.', debut: `${a}-06-01` },
    { id: `${a}-declaration`, date: `${a}-06-15`, titre: `Produire ta déclaration de revenus ${a - 1}`, texte: 'Avec le TP-80 (ton rapport annuel est prêt dans l\'app).', debut: `${a}-05-01` },
    { id: `${a}-acompte-09`, date: `${a}-09-15`, titre: 'Acompte provisionnel du 15 septembre', texte: 'Seulement si Revenu Québec te demande des acomptes (avis envoyé en août).', debut: `${a}-09-01` },
    { id: `${a}-acompte-12`, date: `${a}-12-15`, titre: 'Acompte provisionnel du 15 décembre', texte: 'Seulement si Revenu Québec te demande des acomptes.', debut: `${a}-12-01` },
  ]
  return liste.filter((e) => aujourdhuiIso >= e.debut && aujourdhuiIso <= e.date)
}
