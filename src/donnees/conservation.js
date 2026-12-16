// ⏳ Conservation des dossiers clients : 10 ans après le DERNIER SOIN (règle de ton cours AMS;
// le RMPQ exige au moins 5 ans — à confirmer, REFERENCES section 6).
// L'app ne détruit RIEN d'elle-même : elle te rappelle les dossiers arrivés à échéance.
// (La destruction ou l'anonymisation sécuritaire sera une action volontaire, bâtie quand le 1er dossier arrivera à échéance.)
export const ANNEES_CONSERVATION = 10

const plusAnnees = (iso, n) => `${Number(iso.slice(0, 4)) + n}${iso.slice(4, 10)}`

export function finsDeConservation(clients, seances, annees = ANNEES_CONSERVATION) {
  return clients.map((c) => {
    const dates = seances.filter((s) => s.clientId === c.id).map((s) => s.date).sort()
    const dernierSoin = dates.at(-1) ?? null
    const depart = dernierSoin ?? (c.ouvertLe || c.enregistreLe || '').slice(0, 10)
    return { id: c.id, nom: `${c.prenom} ${c.nom}`, dernierSoin, finConservation: depart ? plusAnnees(depart, annees) : null }
  })
}

export const dossiersEchus = (fins, aujourdhuiIso) => fins.filter((f) => f.finConservation && f.finConservation <= aujourdhuiIso)
export const prochaineEcheance = (fins) => fins.map((f) => f.finConservation).filter(Boolean).sort()[0] ?? null
