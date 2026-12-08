// La base de données sur l'appareil (IndexedDB, intégrée au navigateur).
//
// Règle d'intégrité (Revenu Québec + RMPQ) : on n'écrase et on n'efface JAMAIS.
// Chaque modification ajoute une nouvelle « version » d'une écriture.
// La version la plus récente est celle qu'on affiche; les autres forment l'historique.
//
// En clair (non chiffré) : seulement l'identifiant, le numéro de version, le type
// et le moment de l'enregistrement. Tout le reste est chiffré par le coffre.
import { openDB } from 'idb'
import { chiffrer, chiffrerObjet, dechiffrer, dechiffrerObjet } from '../securite/coffre.js'

const base = openDB('assistant-masso', 2, {
  upgrade(db, ancienneVersion) {
    if (ancienneVersion < 1) {
      const versions = db.createObjectStore('versions', { keyPath: ['idEcriture', 'version'] })
      versions.createIndex('parEcriture', 'idEcriture')
      versions.createIndex('parType', 'type')
      db.createObjectStore('photos', { keyPath: 'id' })
    }
    // Version 2 : la « session » (garder l'app ouverte un certain temps sans NIP)
    if (ancienneVersion < 2) db.createObjectStore('session')
  },
})

// --- Session (voir securite/session.js) ---
export const lireSession = async () => (await base).get('session', 'actuelle')
export const ecrireSession = async (valeur) => (await base).put('session', valeur, 'actuelle')
export const effacerSession = async () => (await base).delete('session', 'actuelle')

// Ajoute une nouvelle version d'une écriture (dépense, revenu, etc.)
export async function ajouterVersion(type, idEcriture, contenu) {
  const db = await base
  const existantes = await db.getAllKeysFromIndex('versions', 'parEcriture', idEcriture)
  const enveloppe = await chiffrerObjet(contenu)
  // « add » refuse d'écraser une version existante : protection supplémentaire
  await db.add('versions', {
    idEcriture,
    version: existantes.length + 1,
    type,
    enregistreLe: new Date().toISOString(),
    ...enveloppe,
  })
}

// Toutes les versions d'une écriture, déchiffrées, de la plus ancienne à la plus récente
export async function historique(idEcriture) {
  const db = await base
  const versions = await db.getAllFromIndex('versions', 'parEcriture', idEcriture)
  versions.sort((a, b) => a.version - b.version)
  return Promise.all(
    versions.map(async (v) => ({ version: v.version, enregistreLe: v.enregistreLe, contenu: await dechiffrerObjet(v) })),
  )
}

// La version la plus récente de chaque écriture d'un type donné
export async function dernieresVersions(type) {
  const db = await base
  const toutes = await db.getAllFromIndex('versions', 'parType', type)
  const dernieres = new Map()
  for (const v of toutes) {
    const actuelle = dernieres.get(v.idEcriture)
    if (!actuelle || v.version > actuelle.version) dernieres.set(v.idEcriture, v)
  }
  return Promise.all(
    [...dernieres.values()].map(async (v) => ({
      id: v.idEcriture,
      version: v.version,
      enregistreLe: v.enregistreLe,
      ...(await dechiffrerObjet(v)),
    })),
  )
}

// --- Accès « brut » (données toujours chiffrées), utilisé par la synchronisation ---

export async function versionsBrutes() {
  return (await base).getAll('versions')
}

// Ajoute une version reçue d'un autre appareil (ignorée si on l'a déjà)
export async function importerVersion(v) {
  const db = await base
  if (!(await db.get('versions', [v.idEcriture, v.version]))) await db.add('versions', v)
}

// Rare : deux appareils ont créé la même version hors ligne. On renumérote
// la nôtre (même contenu chiffré, nouveau numéro) pour garder les deux.
export async function renumeroterVersion(v, nouveauNumero) {
  const db = await base
  const tx = db.transaction('versions', 'readwrite')
  await tx.store.add({ ...v, version: nouveauNumero })
  await tx.store.delete([v.idEcriture, v.version])
  await tx.done
}

export async function idsPhotos() {
  return (await base).getAllKeys('photos')
}
export async function photoBrute(id) {
  return (await base).get('photos', id)
}
export async function importerPhoto(p) {
  const db = await base
  if (!(await db.get('photos', p.id))) await db.add('photos', p)
}

// Range une photo (ou un PDF) de reçu, chiffrée. Retourne son identifiant.
export async function enregistrerPhoto(fichier) {
  const db = await base
  const id = crypto.randomUUID()
  const enveloppe = await chiffrer(await fichier.arrayBuffer())
  await db.add('photos', { id, typeFichier: fichier.type, ajouteeLe: new Date().toISOString(), ...enveloppe })
  return id
}

// Relit une photo et retourne une adresse temporaire pour l'afficher
export async function lirePhoto(id) {
  const db = await base
  const photo = await db.get('photos', id)
  if (!photo) return null
  const octets = await dechiffrer(photo)
  return { url: URL.createObjectURL(new Blob([octets], { type: photo.typeFichier })), type: photo.typeFichier }
}

// ---------- Fusion (nouvel appareil) ----------
// Re-chiffre TOUTES les données de cet appareil : de son ancienne clé vers la clé du compte.
// Le contenu ne change pas (même identifiants, mêmes versions, mêmes dates) : seul le
// « cadenas » change. On lit tout, on transforme hors de la base, puis on réécrit tout
// d'un coup (si une erreur survient, rien n'est écrit).
// « uniques » = écritures qui existent en UN seul exemplaire (réglages, clés des questionnaires) :
// celles de cet appareil sont ARCHIVÉES sous un autre identifiant (pas effacées), pour que
// celles du compte en ligne gardent priorité après la fusion.
export async function reChiffrerTout(ancienneCle, nouvelleCle, uniques = []) {
  const db = await base
  const [versions, photos] = await Promise.all([db.getAll('versions'), db.getAll('photos')])
  const transformer = async (v) => {
    const clair = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: v.iv }, ancienneCle, v.donnees)
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const donnees = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, nouvelleCle, clair)
    return { ...v, iv, donnees }
  }
  const nouvellesVersions = await Promise.all(versions.map(transformer))
  const nouvellesPhotos = await Promise.all(photos.map(transformer))
  const archives = new Map(uniques.map((id) => [id, crypto.randomUUID()]))
  const tx = db.transaction(['versions', 'photos'], 'readwrite')
  for (const v of nouvellesVersions) {
    if (archives.has(v.idEcriture)) {
      tx.objectStore('versions').delete([v.idEcriture, v.version])
      tx.objectStore('versions').put({ ...v, idEcriture: archives.get(v.idEcriture), type: v.type + 'Archive' })
    } else tx.objectStore('versions').put(v)
  }
  for (const p of nouvellesPhotos) tx.objectStore('photos').put(p)
  await tx.done
  return { versions: nouvellesVersions.length, photos: nouvellesPhotos.length }
}
