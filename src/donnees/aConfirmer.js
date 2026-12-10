// Ce qui manque au dossier d'un client (ex. importé de Medexa) : à demander au prochain rendez-vous.
// Calculé à partir du dossier : quand tu complètes un élément, il disparaît de la liste tout seul.
import { QUESTIONS_SANTE } from './questionnaire.js'

export function aConfirmer(c) {
  const l = []
  if (!c.sexe) l.push('Sexe')
  if (!c.dateNaissance) l.push('Date de naissance')
  if (!c.adresse?.trim()) l.push('Adresse')
  if (!c.motif?.trim()) l.push('Motif de consultation')
  if (!c.objectifs?.trim()) l.push('Objectifs du client')
  if (c.zonesAEviter == null) l.push('Zones à ne pas masser')
  if (!c.pression) l.push('Pression désirée')
  if (c.premierMassage == null) l.push('Premier massage?')
  if (!c.loisirsListe && !c.loisirs) l.push('Loisirs et activités (et fréquence)')
  if (c.courriel && c.consentCourriel == null) l.push('Accepte de recevoir des courriels?')
  const sante = QUESTIONS_SANTE.filter((q) => c.sante?.[q.id]?.oui !== true && c.sante?.[q.id]?.oui !== false)
  if (sante.length) l.push(`Santé : ${sante.map((q) => q.texte.toLowerCase()).join(', ')}`)
  return l
}
