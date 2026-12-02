// Alertes de sécurité affichées EN GROS en haut de la fiche, avant chaque séance.
// Chaque règle vient de REFERENCES_assistant_masso.md (sections 2.4, 3.3, 4.4, 4.5, 4.6).
// On n'invente aucune règle : une réponse « Oui » sans règle précise devient « À noter ».
import { QUESTIONS_SANTE, age } from './questionnaire.js'

// Niveaux, du plus grave au moins grave
export const NIVEAUX = {
  complete: { ordre: 1, titre: 'Ne pas masser', couleur: 'rouge' },
  obligatoire: { ordre: 2, titre: 'Obligatoire', couleur: 'rouge' },
  avis: { ordre: 3, titre: 'Avis médical requis', couleur: 'orange' },
  referer: { ordre: 4, titre: 'Référer', couleur: 'orange' },
  partielle: { ordre: 5, titre: 'Contourner la zone', couleur: 'jaune' },
  precaution: { ordre: 6, titre: 'Précaution', couleur: 'jaune' },
  info: { ordre: 7, titre: 'À noter', couleur: 'bleu' },
}

const oui = (s, id) => s?.[id]?.oui === true
const detail = (s, id, d) => s?.[id]?.oui === true && s[id].details?.[d] === true
const precision = (s, id) => (s?.[id]?.precision ? ` (${s[id].precision})` : '')

// Avertissements quand un OUTIL choisi pendant la séance entre en conflit avec le dossier
// (REFERENCES 4.4 et 4.5). Retourne une liste de textes (vide = rien à signaler).
export function conflitsOutils(client, outils = []) {
  const s = client.sante || {}
  const noms = outils.map((o) => o.nom)
  const a = []
  if (noms.includes('Vibromasseur')) {
    if (detail(s, 'cardiaque', 'stimulateur')) a.push('Vibromasseur : le client a un stimulateur cardiaque.')
    if (detail(s, 'accidents', 'metal')) a.push('Vibromasseur : plaques de métal ou vis — éviter la zone.')
    if (oui(s, 'grossesse')) a.push('Vibromasseur : grossesse possible — jamais sur le ventre, ni sur les lombaires au 1er trimestre.')
  }
  if (noms.includes('Rubéfiant (MyoRub+)')) {
    if (detail(s, 'allergies', 'soja')) a.push('MyoRub+ : le client est allergique au soja!')
    if (oui(s, 'grossesse')) a.push('MyoRub+ : grossesse ou allaitement — consulter avant.')
  }
  if (noms.includes('Huile essentielle')) {
    if (detail(s, 'allergies', 'he')) a.push('Huile essentielle : le client est allergique aux HE.')
    if (detail(s, 'respiratoire', 'asthme')) a.push("Huile essentielle : asthme — pas d'inhalation ni de diffusion.")
    const ans = age(client.dateNaissance)
    if (ans !== null && ans < 12) a.push("Huile essentielle : enfant de moins de 12 ans — surtout en diffusion, jamais pure.")
  }
  if (noms.includes('Brosse hyperhémiante') && detail(s, 'phlebite', 'varices')) a.push('Brosse : jamais directement sur des varices saillantes.')
  return a
}

export function calculerAlertes(client) {
  const s = client.sante || {}
  const a = []
  const ajouter = (niveau, texte) => a.push({ niveau, texte })

  // --- Complètes (4.6) ---
  if (oui(s, 'contagieuse')) ajouter('complete', `Maladie contagieuse${precision(s, 'contagieuse')} : ne pas masser en phase de contagion, inviter à consulter.`)
  if (oui(s, 'drogueAlcool')) ajouter('complete', 'Drogue ou alcool dans les 3 dernières heures : ne pas intervenir si les facultés sont affaiblies (RMPQ 4.1.1 g). À revérifier à chaque séance.')

  // --- Avis médical requis (4.6) ---
  if (detail(s, 'cardiaque', 'grave')) ajouter('avis', 'Maladie cardiovasculaire grave : avis médical requis.')
  if (detail(s, 'cardiaque', 'avc')) ajouter('avis', "Historique d'AVC ou d'artériosclérose non médicamentés : avis médical requis.")
  if (detail(s, 'cardiaque', 'coronaropathie')) ajouter('avis', 'Coronaropathie aiguë : avis médical requis.')
  if (detail(s, 'cardiaque', 'chirurgie')) ajouter('avis', 'Chirurgie cardiaque : pas de massage avant 3 mois, avis médical requis.')
  if (detail(s, 'chronique', 'hemophilie')) ajouter('avis', 'Hémophilie : avis médical requis.')
  if (detail(s, 'phlebite', 'phlebite')) ajouter('avis', 'Phlébite : avis médical requis.')
  if (detail(s, 'respiratoire', 'oedeme')) ajouter('avis', 'Œdème pulmonaire : avis médical requis.')

  // --- Référer (4.6, 2.4) ---
  if (detail(s, 'chronique', 'cancer')) ajouter('referer', 'Cancer : formation en oncologie requise → référer à un massothérapeute spécialisé.')

  // --- Partielles : contourner (4.6, 4.4) ---
  if (detail(s, 'peau', 'virale')) ajouter('partielle', `Lésion virale${precision(s, 'peau')} : contourner la zone, porter des gants.`)
  if (detail(s, 'peau', 'plaie')) ajouter('partielle', `Plaie, brûlure ou inflammation de la peau${precision(s, 'peau')} : contourner la zone.`)
  if (detail(s, 'peau', 'parasites')) ajouter('partielle', 'Parasites (poux, gale) : contourner, gants.')
  if (detail(s, 'accidents', 'fracture')) ajouter('partielle', `Fracture récente (< 1 mois)${precision(s, 'accidents')} : ne pas masser la zone.`)
  if (detail(s, 'accidents', 'entorse')) ajouter('partielle', `Entorse, claquage ou déchirure${precision(s, 'accidents')} : pas la zone dans les 72 premières heures.`)
  if (detail(s, 'phlebite', 'varices')) ajouter('partielle', `Varices${precision(s, 'phlebite')} : pas de pression directe; jamais la brosse hyperhémiante sur des varices saillantes.`)

  // --- Précautions (4.4, 4.5, 4.6) ---
  if (detail(s, 'respiratoire', 'asthme')) ajouter('precaution', "Asthme : incliner la table; pas d'inhalation d'huiles essentielles (pas de diffusion).")
  if (detail(s, 'chronique', 'parkinson')) ajouter('precaution', "Parkinson : pas de massage profond, attention à l'équilibre.")
  if (detail(s, 'cardiaque', 'stimulateur')) ajouter('precaution', 'Stimulateur cardiaque : pas de vibromasseur.')
  if (detail(s, 'accidents', 'metal')) ajouter('precaution', 'Plaques de métal ou vis : pas de vibromasseur sur la zone.')
  if (oui(s, 'grossesse')) {
    const sem = s.grossesse.nombre ? ` (${s.grossesse.nombre} sem.)` : ''
    ajouter('precaution', `Grossesse possible${sem} : pas de vibromasseur sur le ventre (ni sur les lombaires au 1er trimestre); MyoRub+ : consulter.`)
  }
  if (detail(s, 'allergies', 'soja')) ajouter('precaution', 'Allergie au soja : PAS de MyoRub+ (contient du soja).')
  if (detail(s, 'allergies', 'he')) ajouter('precaution', "Allergie aux huiles essentielles : pas d'HE.")
  if (oui(s, 'allergies')) ajouter('precaution', `Allergies${precision(s, 'allergies')} : vérifier chaque huile et produit utilisé.`)

  // --- Installation en procubitus : coussin sous l'abdomen ---
  // Livre de cours AMS « Volet Détente », chapitre 4 (Installations) : le coussin carré ou
  // demi-lune sous le bassin réduit la lordose lombaire; MAIS pour un client avec problèmes
  // cardiaques, respiratoires ou surcharge pondérale : pas de support lombaire.
  if (oui(s, 'cardiaque') || oui(s, 'respiratoire') || client.surchargePonderale)
    ajouter('precaution', "Procubitus : PAS de coussin sous l'abdomen (risque de compression artérielle abdominale). Client le plus haut possible sur la table, augmenter le plan incliné, éviter de le garder longtemps sur le ventre.")
  else ajouter('info', "Procubitus : coussin carré (ou demi-lune) sous l'abdomen approprié — réduit la lordose lombaire.")

  // --- Âge (3.3) ---
  const ans = age(client.dateNaissance)
  if (ans !== null && ans <= 13) ajouter('obligatoire',`Client de ${ans} ans : un parent doit être présent dans la cabine.`)
  else if (ans !== null && ans < 18) ajouter('precaution', `Client mineur (${ans} ans) : soin préventif (détente) possible; soin curatif → aviser les parents (présence recommandée).`)

  // --- Toute autre réponse « Oui » : à noter ---
  const couvertes = new Set(['contagieuse', 'drogueAlcool', 'grossesse', 'allergies'])
  for (const q of QUESTIONS_SANTE) {
    if (!oui(s, q.id) || couvertes.has(q.id)) continue
    const dejaCouvert = q.details?.some((d) => s[q.id].details?.[d.id])
    if (!dejaCouvert) ajouter('info', `${q.texte}${precision(s, q.id)}`)
  }

  // --- Dossier ---
  if (!client.consentements?.loi25) ajouter('obligatoire', 'Consentement Loi 25 (collecte des renseignements) non signé.')
  if (!client.consentements?.soin) ajouter('obligatoire', 'Consentement au soin non signé.')
  if (!client.signatureQuestionnaire) ajouter('obligatoire', 'Questionnaire de santé non signé par le client.')
  const signeLe = client.questionnaireSigneLe
  if (signeLe && Date.now() - new Date(signeLe).getTime() > 365 * 86400000)
    ajouter('info', 'Questionnaire de santé signé il y a plus de 12 mois : propose une mise à jour.')

  return a.sort((x, y) => NIVEAUX[x.niveau].ordre - NIVEAUX[y.niveau].ordre)
}
