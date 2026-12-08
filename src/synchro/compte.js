// Ton compte de synchronisation : créer, se connecter, récupérer la clé.
import { supabase } from './client.js'
import { deriverDepuisPhrase, variantesPhrase } from '../securite/phrase.js'
import { adopterCle, cleActuelle, desceller, memeCle, scellerAvecNip, sceller } from '../securite/coffre.js'
import { verifierNip } from '../nip.js'
import { demarrerSession } from '../securite/session.js'
import { reChiffrerTout, versionsBrutes } from '../donnees/base.js'

const CLE_REGLAGE = 'assistantMasso.synchro'

export const synchroActive = () => localStorage.getItem(CLE_REGLAGE) !== null
export const courrielSynchro = () => JSON.parse(localStorage.getItem(CLE_REGLAGE) || '{}').courriel
const marquerActive = (courriel) => localStorage.setItem(CLE_REGLAGE, JSON.stringify({ courriel }))

// Traduit les messages d'erreur de Supabase en français simple
function erreurLisible(e) {
  const m = (e?.message || '').toLowerCase()
  if (m.includes('invalid login')) return 'Courriel ou phrase secrète incorrect.'
  if (m.includes('email not confirmed')) return "Ton courriel n'est pas encore confirmé : clique sur le lien reçu par courriel, puis réessaie."
  if (m.includes('already registered')) return 'Un compte existe déjà avec ce courriel : utilise « Me connecter ».'
  if (m.includes('rate limit')) return 'Trop d\'essais d\'un coup. Attends quelques minutes.'
  if (m.includes('fetch')) return 'Pas de connexion Internet.'
  return e?.message || 'Erreur inconnue.'
}

// ÉTAPE 1 (sur le téléphone, une seule fois) : créer le compte.
// Retourne 'confirmer-courriel' si Supabase demande de cliquer le lien reçu.
export async function creerCompte(courriel, phrase) {
  const { motDePasse } = await deriverDepuisPhrase(courriel, phrase)
  const { data, error } = await supabase.auth.signUp({
    email: courriel.trim(),
    password: motDePasse,
    options: { emailRedirectTo: 'https://canicol137-cmd.github.io/assistant-masso/' },
  })
  if (error) throw new Error(erreurLisible(error))
  return data.session ? 'connecte' : 'confirmer-courriel'
}

// ÉTAPE 2 (téléphone) : se connecter et déposer en ligne l'enveloppe « phrase secrète »
// de la clé actuelle. Le coffre doit être ouvert (app déverrouillée).
export async function activerSurCetAppareil(courriel, phrase) {
  const { cleScellage, motDePasse } = await deriverDepuisPhrase(courriel, phrase)
  const { error } = await supabase.auth.signInWithPassword({ email: courriel.trim(), password: motDePasse })
  if (error) throw new Error(erreurLisible(error))

  const { data: existant, error: e2 } = await supabase.from('coffre').select('iv, enveloppe').maybeSingle()
  if (e2) throw new Error(erreurLisible(e2))
  if (existant) {
    // Un coffre existe déjà en ligne : il doit contenir la MÊME clé que cet appareil
    const cleEnLigne = await desceller(cleScellage, existant).catch(() => null)
    if (!cleEnLigne) throw new Error('Phrase secrète incorrecte pour ce compte.')
    if (!(await memeCle(cleEnLigne)))
      throw new Error('Ce compte existe déjà avec d\'autres données. Verrouille l\'app (🔒) et touche « NIP oublié? » pour te connecter avec ta phrase secrète.')
  } else {
    const { error: e3 } = await supabase.from('coffre').insert(await sceller(cleScellage))
    if (e3) throw new Error(erreurLisible(e3))
  }
  marquerActive(courriel.trim())
}

// Connexion en essayant les variantes de la phrase (apostrophes, accents…).
// Retourne la clé de scellage de la variante qui a fonctionné.
async function connecterAvecVariantes(courriel, phrase) {
  let derniereErreur
  for (const variante of variantesPhrase(phrase)) {
    const { cleScellage, motDePasse } = await deriverDepuisPhrase(courriel, variante)
    const { error } = await supabase.auth.signInWithPassword({ email: courriel.trim(), password: motDePasse })
    if (!error) return cleScellage
    derniereErreur = error
    if (!String(error.message).toLowerCase().includes('invalid login')) break // autre problème : inutile d'insister
  }
  throw new Error(erreurLisible(derniereErreur))
}

// NOUVEL APPAREIL (PC) ou NIP OUBLIÉ : se connecter et récupérer la clé avec la phrase.
// Après ça, l'app demande de choisir un NIP pour cet appareil.
export async function recupererAvecPhrase(courriel, phrase) {
  const cleScellage = await connecterAvecVariantes(courriel, phrase)
  const { data: coffre, error: e2 } = await supabase.from('coffre').select('iv, enveloppe').maybeSingle()
  if (e2) throw new Error(erreurLisible(e2))
  if (!coffre) throw new Error("Aucune donnée en ligne pour ce compte. Active d'abord la synchronisation sur ton téléphone.")
  const cle = await desceller(cleScellage, coffre).catch(() => null)
  if (!cle) throw new Error('Phrase secrète incorrecte.')
  await verifierCompatibilite(cle)
  adopterCle(cle)
  marquerActive(courriel.trim())
}

// Si cet appareil contient déjà des données, elles doivent s'ouvrir avec la clé en ligne
// (sinon ce sont deux « coffres » différents, et on refuse pour ne rien perdre).
async function verifierCompatibilite(cle) {
  const locales = await versionsBrutes()
  if (locales.length === 0) return
  try {
    // Essai de déchiffrement direct (sans changer la clé en mémoire)
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: locales[0].iv }, cle, locales[0].donnees)
  } catch {
    throw new Error('Cet appareil contient déjà d\'autres données qui ne viennent pas de ce compte. Rien n\'a été changé.')
  }
}

// CONNEXION PERDUE (la synchro était déjà active sur cet appareil) : on se reconnecte avec la
// phrase secrète. On vérifie que c'est bien le même coffre; les données locales ne bougent pas.
export async function reconnecter(courriel, phrase, nip = null) {
  const cleScellage = await connecterAvecVariantes(courriel, phrase)
  const { data: coffre, error: e2 } = await supabase.from('coffre').select('iv, enveloppe').maybeSingle()
  if (e2) throw new Error(erreurLisible(e2))
  const cle = coffre ? await desceller(cleScellage, coffre).catch(() => null) : null
  if (!cle) throw new Error('Phrase secrète incorrecte.')
  if (!(await memeCle(cle))) {
    // Nouvel appareil qui s'est créé sa propre clé : on FUSIONNE (rien n'est perdu).
    if (!nip) {
      const e = new Error("Cet appareil a sa propre clé (nouvel appareil). Entre ton NIP pour fusionner ses données avec ton compte : rien ne sera perdu.")
      e.fusion = true
      throw e
    }
    if (!(await verifierNip(nip))) throw new Error('NIP incorrect.')
    // Les données locales passent à la clé du compte. Les réglages et la clé des questionnaires
    // de cet appareil sont archivés : ceux du compte (ton PC) gardent priorité.
    await reChiffrerTout(cleActuelle(), cle, ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'])
    adopterCle(cle)
    await scellerAvecNip(nip) // ton NIP ouvre maintenant la clé du compte
    await demarrerSession()
  }
  marquerActive(courriel.trim())
}

// ---------- PHRASE SECRÈTE OUBLIÉE : en choisir une nouvelle ----------
// À faire sur un appareil DÉJÀ déverrouillé par ton NIP (la clé de données est en mémoire).
// 1) le mot de passe de connexion devient celui de la nouvelle phrase;
// 2) la clé de données est re-scellée avec la nouvelle phrase (la clé elle-même ne change pas).
export async function changerPhrase(nouvellePhrase) {
  const courriel = courrielSynchro()
  if (!courriel) throw new Error("La synchronisation n'est pas active sur cet appareil.")
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) {
    const e = new Error('Cet appareil a perdu sa connexion en ligne : rétablis-la d\'abord avec le courriel de récupération.')
    e.sansSession = true
    throw e
  }
  // 0) On vérifie D'ABORD qu'on a le droit de modifier le coffre (script n° 3), pour ne rien changer à moitié
  const { data: actuel, error: e0 } = await supabase.from('coffre').select('iv, enveloppe').maybeSingle()
  if (e0 || !actuel) throw new Error(e0 ? erreurLisible(e0) : 'Coffre en ligne introuvable.')
  const { error: eTest } = await supabase.from('coffre').update(actuel).eq('user_id', session.user.id)
  if (eTest) throw new Error("Il manque le script n° 3 dans Supabase. Colle-le, puis recommence (rien n'a été changé).")

  const { cleScellage, motDePasse } = await deriverDepuisPhrase(courriel, nouvellePhrase)
  const { error } = await supabase.auth.updateUser({ password: motDePasse })
  if (error && !String(error.message).toLowerCase().includes('different from the old')) {
    const e = new Error(String(error.message).toLowerCase().includes('reauth')
      ? 'Par sécurité, Supabase demande une connexion récente : utilise le courriel de récupération ci-dessous.'
      : erreurLisible(error))
    e.sansSession = true
    throw e
  }
  const { error: e2 } = await supabase.from('coffre').update(await sceller(cleScellage)).eq('user_id', session.user.id)
  if (e2) throw new Error(`Le coffre n'a pas pu être re-scellé (${erreurLisible(e2)}). Recommence : ta nouvelle phrase sera appliquée.`)
}

// Envoie un courriel « réinitialiser » : en cliquant le lien SUR CET APPAREIL, la connexion
// en ligne est rétablie; ensuite, tu peux choisir ta nouvelle phrase.
export async function envoyerCourrielRecuperation() {
  const courriel = courrielSynchro()
  const { error } = await supabase.auth.resetPasswordForEmail(courriel, { redirectTo: 'https://canicol137-cmd.github.io/assistant-masso/' })
  if (error) throw new Error(erreurLisible(error))
  return courriel
}
