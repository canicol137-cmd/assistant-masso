// La phrase secrète : à partir de ton courriel + ta phrase, on fabrique DEUX choses
// complètement séparées :
//   1. la clé qui scelle ton coffre en ligne (ne quitte JAMAIS ton appareil);
//   2. le « mot de passe de connexion » envoyé à Supabase.
// Supabase ne peut donc pas retrouver ta phrase ni ouvrir tes données.
// Personne ne peut récupérer une phrase oubliée : garde-la en lieu sûr.
import { enHex } from './coffre.js'

// Les majuscules et les espaces en trop ne comptent pas : plus facile à retaper.
// (Les accents, eux, comptent : « été » n'est pas « ete ».)
export const normaliserPhrase = (phrase) => phrase.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()

// Conseils de solidité : au moins 4 mots et 20 caractères
export function problemePhrase(phrase) {
  const p = normaliserPhrase(phrase)
  if (p.split(' ').length < 4) return 'Mets au moins 4 mots.'
  if (p.length < 20) return 'Mets au moins 20 caractères.'
  return ''
}

export async function deriverDepuisPhrase(courriel, phrase) {
  const enc = new TextEncoder()
  const sel = enc.encode('assistant-masso|' + courriel.trim().toLowerCase())
  const base = await crypto.subtle.importKey('raw', enc.encode(normaliserPhrase(phrase)), 'PBKDF2', false, ['deriveBits'])
  // 600 000 répétitions : rend les essais au hasard extrêmement lents
  const maitre = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: sel, iterations: 600000, hash: 'SHA-256' }, base, 256)
  const hk = await crypto.subtle.importKey('raw', maitre, 'HKDF', false, ['deriveKey', 'deriveBits'])
  const options = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode(info) })
  const cleScellage = await crypto.subtle.deriveKey(options('chiffrement'), hk, { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey'])
  const motDePasse = enHex(await crypto.subtle.deriveBits(options('connexion'), hk, 256))
  return { cleScellage, motDePasse }
}

// Variantes à essayer à la CONNEXION : les claviers de téléphone remplacent souvent
// l'apostrophe ' par ’ (et l'inverse), ou les guillemets. On essaie ces variantes
// (au plus 4) pour retrouver la phrase telle qu'elle a été tapée à l'activation.
export function variantesPhrase(phrase) {
  const droites = phrase.replace(/[’‘ʼ]/g, "'").replace(/[«»“”]/g, '"')
  const courbes = phrase.replace(/'/g, '’')
  const sansAccents = phrase.normalize('NFD').replace(/[̀-ͯ]/g, '')
  const uniques = new Map()
  for (const v of [phrase, droites, courbes, sansAccents]) uniques.set(normaliserPhrase(v), v)
  return [...uniques.values()].slice(0, 4)
}
