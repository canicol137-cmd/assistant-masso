// Clés pour les questionnaires envoyés aux clients (chiffrement « à clé publique ») :
//  • la clé PUBLIQUE va dans chaque invitation : elle sert seulement à CHIFFRER;
//  • la clé PRIVÉE reste dans ton coffre (chiffrée, synchronisée) : elle seule peut LIRE.
// Ainsi, le téléphone du client chiffre ses réponses pour toi, et personne d'autre
// (ni Supabase, ni GitHub) ne peut les lire.
import { ajouterVersion, historique } from '../donnees/base.js'

const TYPE = 'cleQuestionnaire'
const ID = '00000000-0000-4000-8000-000000000002' // toujours le même identifiant
const ALGO = { name: 'RSA-OAEP', hash: 'SHA-256' }

// Retourne { cleId, publique (JWK) } — crée la paire de clés la toute première fois
export async function clePubliqueQuestionnaires() {
  const versions = await historique(ID)
  if (versions.length) {
    const { cleId, publique } = versions.at(-1).contenu
    return { cleId, publique }
  }
  const paire = await crypto.subtle.generateKey({ ...ALGO, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['wrapKey', 'unwrapKey'])
  const publique = await crypto.subtle.exportKey('jwk', paire.publicKey)
  const privee = await crypto.subtle.exportKey('jwk', paire.privateKey)
  const cleId = crypto.randomUUID()
  await ajouterVersion(TYPE, ID, { cleId, publique, privee }) // chiffré par le coffre, synchronisé
  return { cleId, publique }
}

// Retrouve la clé privée qui correspond à une réponse (même si plusieurs clés ont existé)
async function clePrivee(cleId) {
  const versions = await historique(ID)
  const v = versions.find((x) => x.contenu.cleId === cleId)
  if (!v) throw new Error("Clé introuvable pour ce questionnaire (synchronise ton appareil, puis réessaie).")
  return crypto.subtle.importKey('jwk', v.contenu.privee, ALGO, false, ['unwrapKey'])
}

// Ouvre une réponse chiffrée par le téléphone du client
export async function dechiffrerReponse({ cle_id, cle_chiffree, iv, donnees }, deB64) {
  const privee = await clePrivee(cle_id)
  const cleAes = await crypto.subtle.unwrapKey('raw', deB64(cle_chiffree), privee, ALGO, { name: 'AES-GCM' }, false, ['decrypt'])
  const clair = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(iv) }, cleAes, deB64(donnees))
  return JSON.parse(new TextDecoder().decode(clair))
}
