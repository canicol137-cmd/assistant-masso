// L'IA (Claude) — TON côté : prépare des données PSEUDONYMISÉES et appelle l'intermédiaire sécurisé.
// Jamais envoyé : nom, prénom, adresse, téléphone, courriel, date de naissance, signatures.
// Envoyé : le code client (ex. C-7K3P), l'âge, le sexe et le contenu clinique nécessaire.
import { supabase } from './client.js'
import { calculerAlertes } from '../donnees/alertes.js'
import { age } from '../donnees/questionnaire.js'
import { structureSoin } from '../donnees/manoeuvres.js'
import { noterUsage } from '../donnees/usageIA.js'
import { aConfirmer } from '../donnees/aConfirmer.js'
import { conseilsAvecDetails, lignesAnalyse } from '../donnees/seances.js'

// Prix du modèle (Claude Haiku 5.5, $ US par million de jetons) — pour t'afficher le coût réel
export const PRIX = { entree: 0.1, sortie: 0.5 }
export const coutEnCents = (usage) =>
  usage ? ((usage.input_tokens * PRIX.entree + usage.output_tokens * PRIX.sortie) / 1e6) * 100 : 0

// Remplace le prénom/nom du client (et du représentant) par « le client » dans un texte libre.
// Insensible aux majuscules et aux accents (« Élise », « elise », « ÉLISE » sont tous remplacés).
export function anonymiser(texte, client) {
  let t = (texte || '').normalize('NFD') // lettres et accents séparés
  const noms = [client.prenom, client.nom, ...(client.representant || '').split(/\s+/)]
    .map((n) => (n || '').trim()).filter((n) => n.length >= 2)
  for (const n of noms) {
    const lettres = [...n.normalize('NFD').replace(/\p{M}/gu, '')]
    // chaque lettre peut être suivie d'accents : « e » trouve aussi « é », « è », « ê »
    const motif = lettres.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\p{M}*').join('')
    t = t.replace(new RegExp(`(?<![\\p{L}\\p{M}])${motif}(?![\\p{L}\\p{M}])`, 'giu'), 'le client')
  }
  return t.normalize('NFC')
}

// Le « portrait » pseudonymisé du client (commun à toutes les tâches)
export function portraitClient(c) {
  return {
    code: c.code,
    age: age(c.dateNaissance),
    sexe: c.sexe,
    motif: anonymiser(c.motif, c),
    objectifs: anonymiser(c.objectifs, c),
    zonesAEviter: c.zonesAEviter,
    pression: c.pression,
    loisirs: (c.loisirsListe || []).map((l) => `${l.nom}${l.frequence ? ` (${l.frequence})` : ''}`),
    alertesDeSecurite: calculerAlertes(c).map((a) => a.texte),
    resumeDouleurMedexa: c.notesMedexa ? anonymiser(c.notesMedexa, c) : undefined,
    aConfirmerAuProchainRendezVous: aConfirmer(c),
  }
}

// Une séance, pseudonymisée
export function donneesSeance(c, s) {
  return {
    date: s.date,
    raison: s.raison,
    dureeMinutes: s.duree,
    avant: { stress: s.avant?.stress, inconfort: s.avant?.inconfort, zonesAEviter: s.avant?.zonesAEviter, pression: s.avant?.pression },
    changementSante: anonymiser(s.jour?.changement, c),
    tensions: s.raison === 'Tensions musculaires' ? { ...s.tensions, commentArrive: anonymiser(s.tensions?.commentArrive, c) } : undefined,
    // Analyse avant le soin (AMS) : anamnèse, observation, tests, palpation, hypothèse — textes libres pseudonymisés
    analyseAvantLeSoin: Object.fromEntries(lignesAnalyse(s).map(([k, v]) => [k, anonymiser(String(v), c)])),
    retestApresLeSoin: anonymiser(s.apres?.retest, c),
    soinDansLOrdre: structureSoin(s),
    apres: { stress: s.apres?.stress, inconfort: s.apres?.inconfort },
    constatations: anonymiser(s.constatations, c),
    commentaireClient: anonymiser(s.commentaireClient, c),
    conseils: conseilsAvecDetails(s).map((x) => anonymiser(x, c)),
    prochainRdv: s.prochainRdv,
    reference: s.reference?.vers ? s.reference : undefined,
    dicteeDuMassotherapeute: anonymiser(s.dictee, c),
  }
}

// Appelle l'intermédiaire sécurisé (fonction Supabase « assistant-ia »)
export async function demanderIA(tache, donnees) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error("L'IA passe par ton compte en ligne : connecte-toi d'abord (☁️ Synchronisation).")
  if (!navigator.onLine) throw new Error("Pas d'Internet : l'IA n'est pas disponible hors ligne.")
  const { data, error } = await supabase.functions.invoke('assistant-ia', { body: { tache, donnees } })
  if (error) {
    let message = error.message
    try {
      message = (await error.context.json()).erreur || message
    } catch {
      /* pas de détail */
    }
    if (String(message).includes('Failed to send') || String(error.context?.status) === '404')
      message = "L'intermédiaire IA n'est pas encore installé dans Supabase (voir les instructions)."
    throw new Error(message)
  }
  const coutCents = coutEnCents(data.usage)
  noterUsage({ tache, coutCents, usage: data.usage, modele: data.modele }).catch(() => {}) // suivi du coût (jamais bloquant)
  return { ...data, coutCents }
}
