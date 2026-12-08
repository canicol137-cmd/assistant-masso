// Questionnaires en ligne — TON côté : créer un lien (invitation), récupérer les réponses.
import { supabase } from './client.js'
import { synchroActive } from './compte.js'
import { ADRESSE_APP } from './config.js'
import { uuidVersCourt } from '../outils/lienCourt.js'
import { ajouterVersion, dernieresVersions } from '../donnees/base.js'
import { coordonneesCompletes, lireReglages } from '../donnees/reglages.js'
import { VERSION, texteLoi25, texteSoin } from '../donnees/consentements.js'
import { clePubliqueQuestionnaires, dechiffrerReponse } from '../securite/clesQuestionnaire.js'
import { deB64 } from '../outils/base64.js'

const JOURS_VALIDITE = 14

// Crée un lien unique (valide 14 jours, une seule utilisation).
// Le prénom et le lien avec un dossier existant restent CHEZ TOI (chiffrés), pas en ligne.
export async function creerInvitation({ prenom = '', clientId = null } = {}) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) {
    const e = new Error(synchroActive()
      ? 'Ta connexion en ligne a été perdue : reconnecte-toi (une seule fois).'
      : "Cet appareil n'est pas connecté à ton compte en ligne. Connecte-toi avec ta phrase secrète (une seule fois).")
    e.reconnexion = true
    throw e
  }
  const r = await lireReglages()
  if (!coordonneesCompletes(r)) throw new Error("Entre d'abord tes coordonnées professionnelles dans ⚙️ Réglages.")
  const { cleId, publique } = await clePubliqueQuestionnaires()
  const infos = {
    nomTherapeute: r.nomTherapeute, numeroMembre: r.numeroMembre, nomClinique: r.nomClinique,
    courrielPro: r.courrielPro, telephonePro: r.telephonePro,
    texteLoi25: texteLoi25(r), texteSoin: texteSoin(), version: VERSION,
  }
  const expireLe = new Date(Date.now() + JOURS_VALIDITE * 86400000).toISOString()
  const { data, error } = await supabase.from('invitations')
    .insert({ infos, cle_publique: publique, cle_id: cleId, expire_le: expireLe }).select('id').single()
  if (error) throw new Error(error.message.includes('relation') ? "Il manque le script n° 2 dans Supabase (voir les instructions)." : error.message)
  await ajouterVersion('invitation', data.id, { prenom: prenom.trim(), clientId, envoyeLe: new Date().toISOString(), expireLe })
  return { id: data.id, lien: `${ADRESSE_APP}?${uuidVersCourt(data.id)}`, nomTherapeute: r.nomTherapeute }
}

// Réponses reçues, pas encore importées, déchiffrées (avec l'invitation d'origine)
export async function reponsesEnAttente() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session || !navigator.onLine) return []
  const { data, error } = await supabase.from('reponses').select('*').is('importee_le', null).order('recu_le')
  if (error || !data?.length) return []
  const invitations = new Map((await dernieresVersions('invitation')).map((i) => [i.id, i]))
  const liste = []
  for (const r of data) {
    try {
      liste.push({ id: r.id, recuLe: r.recu_le, invitation: invitations.get(r.invitation_id), reponse: await dechiffrerReponse(r, deB64) })
    } catch (e) {
      liste.push({ id: r.id, recuLe: r.recu_le, erreur: e.message })
    }
  }
  return liste
}

// Nombre de réponses en attente (pour le petit pas de l'accueil), sans tout déchiffrer
export async function nombreReponsesEnAttente() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session || !navigator.onLine) return 0
  const { count } = await supabase.from('reponses').select('id', { count: 'exact', head: true }).is('importee_le', null)
  return count || 0
}

export async function marquerImportee(idReponse) {
  const { error } = await supabase.from('reponses').update({ importee_le: new Date().toISOString() }).eq('id', idReponse)
  if (error) throw error
}

// Transforme la réponse du client en contenu de dossier
export function reponseVersDossier(r) {
  const signe = (texte, signature) => ({ version: r.consentementsTextes.version, texte, signature, signeLe: r.signeLe })
  return {
    prenom: r.prenom, nom: r.nom, dateNaissance: r.dateNaissance, sexe: r.sexe,
    adresse: r.adresse, ville: r.ville, codePostal: r.codePostal, telephone: r.telephone, courriel: r.courriel,
    consentCourriel: r.consentCourriel, occupation: r.occupation, loisirsListe: r.loisirsListe, referePar: r.referePar,
    premierMassage: r.premierMassage, sante: r.sante, motif: r.motif, objectifs: r.objectifs,
    zonesAEviter: r.zonesAEviter, pression: r.pression, inapte: r.inapte, representant: r.representant,
    signatureQuestionnaire: r.signatures.questionnaire, questionnaireSigneLe: r.signeLe,
    consentements: { loi25: signe(r.consentementsTextes.loi25, r.signatures.loi25), soin: signe(r.consentementsTextes.soin, r.signatures.soin) },
    origine: 'Questionnaire rempli en ligne par le client',
  }
}
