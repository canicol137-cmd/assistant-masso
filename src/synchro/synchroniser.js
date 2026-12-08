// La synchronisation : échange les données CHIFFRÉES entre cet appareil et Supabase.
// Comme on ne fait qu'AJOUTER des versions (jamais modifier), c'est simple :
//   - ce que j'ai et que le serveur n'a pas → je l'envoie;
//   - ce que le serveur a et que je n'ai pas → je le télécharge.
import { useSyncExternalStore } from 'react'
import { supabase } from './client.js'
import { synchroActive } from './compte.js'
import {
  idsPhotos, importerPhoto, importerVersion, photoBrute, renumeroterVersion, versionsBrutes,
} from '../donnees/base.js'

// ---------- État affiché à l'écran (petite ligne « ☁️ Synchronisé ») ----------
let etat = { statut: synchroActive() ? 'attente' : 'inactive', derniere: null, recus: 0, message: '' }
const abonnes = new Set()
function changerEtat(nouveau) {
  etat = { ...etat, ...nouveau }
  abonnes.forEach((f) => f())
}
export function useEtatSynchro() {
  return useSyncExternalStore((f) => (abonnes.add(f), () => abonnes.delete(f)), () => etat)
}

// ---------- Conversions octets ↔ texte (base64) ----------
const versB64 = (octets) => {
  const b = new Uint8Array(octets)
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
const deB64 = (texte) => Uint8Array.from(atob(texte), (c) => c.charCodeAt(0))

// Lit toutes les lignes d'une table (par paquets de 1000, la limite de Supabase)
async function toutesLesLignes(table, colonnes) {
  const lignes = []
  for (let debut = 0; ; debut += 1000) {
    const { data, error } = await supabase.from(table).select(colonnes).range(debut, debut + 999)
    if (error) throw error
    lignes.push(...data)
    if (data.length < 1000) return lignes
  }
}

const paquets = (liste, taille) => Array.from({ length: Math.ceil(liste.length / taille) }, (_, i) => liste.slice(i * taille, (i + 1) * taille))

let enCours = null

// Lance une synchronisation (si une est déjà en cours, on attend celle-là)
export function synchroniser() {
  if (!synchroActive()) return Promise.resolve()
  if (!enCours) enCours = executer().finally(() => (enCours = null))
  return enCours
}

async function executer() {
  if (!navigator.onLine) return changerEtat({ statut: 'hors-ligne' })
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return changerEtat({ statut: 'deconnecte', message: '' }) // connexion perdue : bouton « Me reconnecter »
  changerEtat({ statut: 'en-cours' })
  try {
    let recus = 0

    // ===== 1. Les versions d'écritures =====
    const distantes = await toutesLesLignes('versions', 'id_ecriture, version, iv')
    const ivDistant = new Map(distantes.map((v) => [`${v.id_ecriture}#${v.version}`, v.iv]))
    let locales = await versionsBrutes()

    // 1a. Conflit rare (même numéro de version créé sur 2 appareils) : on renumérote la nôtre
    const maxParEcriture = new Map()
    for (const v of [...distantes.map((d) => ({ idEcriture: d.id_ecriture, version: d.version })), ...locales])
      maxParEcriture.set(v.idEcriture, Math.max(maxParEcriture.get(v.idEcriture) || 0, v.version))
    for (const v of locales) {
      const iv = ivDistant.get(`${v.idEcriture}#${v.version}`)
      if (iv && iv !== versB64(v.iv)) {
        const nouveau = maxParEcriture.get(v.idEcriture) + 1
        maxParEcriture.set(v.idEcriture, nouveau)
        await renumeroterVersion(v, nouveau)
      }
    }
    locales = await versionsBrutes()
    const clesLocales = new Set(locales.map((v) => `${v.idEcriture}#${v.version}`))

    // 1b. Télécharger ce qui manque ici
    const manquantes = distantes.filter((v) => !clesLocales.has(`${v.id_ecriture}#${v.version}`))
    const idsAManquer = [...new Set(manquantes.map((v) => v.id_ecriture))]
    const clesManquantes = new Set(manquantes.map((v) => `${v.id_ecriture}#${v.version}`))
    for (const ids of paquets(idsAManquer, 50)) {
      const { data, error } = await supabase.from('versions').select('*').in('id_ecriture', ids)
      if (error) throw error
      for (const v of data.filter((d) => clesManquantes.has(`${d.id_ecriture}#${d.version}`))) {
        await importerVersion({
          idEcriture: v.id_ecriture, version: v.version, type: v.type, enregistreLe: v.enregistre_le,
          iv: deB64(v.iv), donnees: deB64(v.donnees).buffer,
        })
        recus++
      }
    }

    // 1c. Envoyer ce que le serveur n'a pas
    const aEnvoyer = locales.filter((v) => !ivDistant.has(`${v.idEcriture}#${v.version}`))
    for (const paquet of paquets(aEnvoyer, 100)) {
      const { error } = await supabase.from('versions').upsert(
        paquet.map((v) => ({
          id_ecriture: v.idEcriture, version: v.version, type: v.type, enregistre_le: v.enregistreLe,
          iv: versB64(v.iv), donnees: versB64(v.donnees),
        })),
        { onConflict: 'user_id,id_ecriture,version', ignoreDuplicates: true },
      )
      if (error) throw error
    }

    // ===== 2. Les photos de reçus =====
    const photosDistantes = await toutesLesLignes('photos', 'id, type_fichier, iv, ajoutee_le')
    const idsDistants = new Set(photosDistantes.map((p) => p.id))
    const idsLocaux = new Set(await idsPhotos())
    const dossier = session.user.id

    for (const id of idsLocaux) {
      if (idsDistants.has(id)) continue
      const p = await photoBrute(id)
      const { error } = await supabase.storage.from('recus')
        .upload(`${dossier}/${id}`, new Blob([p.donnees]), { contentType: 'application/octet-stream' })
      if (error && !String(error.message).toLowerCase().includes('exists')) throw error
      const { error: e2 } = await supabase.from('photos')
        .insert({ id, type_fichier: p.typeFichier, iv: versB64(p.iv), ajoutee_le: p.ajouteeLe })
      if (e2) throw e2
    }
    for (const p of photosDistantes) {
      if (idsLocaux.has(p.id)) continue
      const { data, error } = await supabase.storage.from('recus').download(`${dossier}/${p.id}`)
      if (error) throw error
      await importerPhoto({ id: p.id, typeFichier: p.type_fichier, ajouteeLe: p.ajoutee_le, iv: deB64(p.iv), donnees: await data.arrayBuffer() })
      recus++
    }

    changerEtat({ statut: 'ok', derniere: new Date(), recus: etat.recus + recus, message: '' })
  } catch (e) {
    console.error('Synchronisation', e?.message) // jamais de contenu, seulement le message d'erreur
    changerEtat({ statut: navigator.onLine ? 'erreur' : 'hors-ligne', message: e?.message || '' })
  }
}

// Synchronise aussi au retour d'Internet et toutes les 5 minutes
window.addEventListener('online', () => synchroniser())
setInterval(() => synchroniser(), 5 * 60 * 1000)
export const marquerSynchroActivee = () => changerEtat({ statut: 'attente' })
