// 💾 Sauvegarde : un fichier qui contient TOUTES tes écritures et photos, ENCORE CHIFFRÉES.
// Sans ta clé (NIP ou phrase secrète sur un appareil connecté à ton compte), le fichier est illisible.
// Restaurer = ajouter ce qui manque (rien n'est effacé ni remplacé).
import { idsPhotos, importerPhoto, importerVersion, photoBrute, versionsBrutes } from './base.js'
import { chiffrerObjet, dechiffrerObjet } from '../securite/coffre.js'

const FORMAT = 1
const CLE_DERNIERE = 'assistantMasso.derniereSauvegarde' // date sur CET appareil
export const JOURS_RAPPEL_SAUVEGARDE = 30

const versB64 = (octets) => {
  const u = octets instanceof Uint8Array ? octets : new Uint8Array(octets)
  let s = ''
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
  return btoa(s)
}
const deB64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0))
const emballer = (x) => ({ ...x, iv: versB64(x.iv), donnees: versB64(x.donnees) })
const deballer = (x) => ({ ...x, iv: deB64(x.iv), donnees: deB64(x.donnees).buffer })

export async function creerSauvegarde() {
  const versions = (await versionsBrutes()).map(emballer)
  const photos = []
  for (const id of await idsPhotos()) photos.push(emballer(await photoBrute(id)))
  const temoin = emballer(await chiffrerObjet({ temoin: 'assistant-masso' })) // pour vérifier la clé à la restauration
  const fichier = { app: 'assistant-masso', format: FORMAT, creeLe: new Date().toISOString(), temoin, versions, photos }
  const blob = new Blob([JSON.stringify(fichier)], { type: 'application/json' })
  const nom = `assistant-masso-sauvegarde-${new Date().toLocaleDateString('en-CA')}.json`
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = nom
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  localStorage.setItem(CLE_DERNIERE, new Date().toISOString())
  return { nom, nbVersions: versions.length, nbPhotos: photos.length, taille: blob.size }
}

export async function restaurerSauvegarde(fichier) {
  let s
  try { s = JSON.parse(await fichier.text()) } catch { throw new Error("Ce fichier n'est pas une sauvegarde de l'Assistant Masso.") }
  if (s.app !== 'assistant-masso' || !s.temoin) throw new Error("Ce fichier n'est pas une sauvegarde de l'Assistant Masso.")
  try { await dechiffrerObjet(deballer(s.temoin)) } catch {
    throw new Error("Cette sauvegarde a été faite avec une autre clé. Connecte-toi d'abord au même compte (phrase secrète).")
  }
  const avant = (await versionsBrutes()).length
  for (const v of s.versions) await importerVersion(deballer(v))
  for (const p of s.photos) await importerPhoto(deballer(p))
  return { ajoutees: (await versionsBrutes()).length - avant, total: s.versions.length, creeLe: s.creeLe }
}

export const derniereSauvegarde = () => localStorage.getItem(CLE_DERNIERE)
