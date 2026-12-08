// Côté CLIENT (page publique du questionnaire) : chiffre les réponses avec la clé
// publique du massothérapeute. Ce fichier n'a accès à aucune donnée de l'app.
import { versB64 } from '../outils/base64.js'

const ALGO = { name: 'RSA-OAEP', hash: 'SHA-256' }

export async function chiffrerPourTherapeute(objet, clePubliqueJwk) {
  const publique = await crypto.subtle.importKey('jwk', clePubliqueJwk, ALGO, false, ['wrapKey'])
  const cleAes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const donnees = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cleAes, new TextEncoder().encode(JSON.stringify(objet)))
  const cleChiffree = await crypto.subtle.wrapKey('raw', cleAes, publique, ALGO)
  return { cle_chiffree: versB64(cleChiffree), iv: versB64(iv), donnees: versB64(donnees) }
}
