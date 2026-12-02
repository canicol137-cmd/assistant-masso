// Composant principal : NIP, verrouillage automatique, navigation et synchronisation.
import { useEffect, useRef, useState } from 'react'
import EcranNip from './EcranNip.jsx'
import Accueil from './Accueil.jsx'
import AssistantDepense from './ecrans/AssistantDepense.jsx'
import ListeDepenses from './ecrans/ListeDepenses.jsx'
import DetailDepense from './ecrans/DetailDepense.jsx'
import ActiverSynchro from './ecrans/ActiverSynchro.jsx'
import Recuperer from './ecrans/Recuperer.jsx'
import { nipExiste } from './nip.js'
import { fermerCoffre, ouvrirCoffre, scellerAvecNip } from './securite/coffre.js'
import { synchroniser } from './synchro/synchroniser.js'
import { MINUTES_AVANT_VERROUILLAGE } from './parametres.js'

const ACCUEIL = { nom: 'accueil' }

export default function App() {
  const [deverrouille, setDeverrouille] = useState(false)
  const [dejaOuvert, setDejaOuvert] = useState(false) // l'app a été ouverte au moins une fois
  const [nipChoisi, setNipChoisi] = useState(nipExiste())
  // Récupération avec la phrase secrète : 'non' | 'phrase' | 'nouveau-nip'
  const [recuperation, setRecuperation] = useState('non')
  const [ecran, setEcran] = useState(ACCUEIL)
  const derniereActivite = useRef(Date.now())
  const pile = useRef([ACCUEIL]) // les écrans ouverts, du premier au dernier

  // Verrouillage automatique
  useEffect(() => {
    if (!deverrouille) return
    const noterActivite = () => (derniereActivite.current = Date.now())
    window.addEventListener('pointerdown', noterActivite)
    window.addEventListener('keydown', noterActivite)
    const verifier = () => {
      if (Date.now() - derniereActivite.current > MINUTES_AVANT_VERROUILLAGE * 60 * 1000) verrouiller()
    }
    const minuterie = setInterval(verifier, 10000)
    document.addEventListener('visibilitychange', verifier)
    return () => {
      window.removeEventListener('pointerdown', noterActivite)
      window.removeEventListener('keydown', noterActivite)
      clearInterval(minuterie)
      document.removeEventListener('visibilitychange', verifier)
    }
  }, [deverrouille])

  // Bouton « retour » du téléphone : revient à l'écran précédent au lieu de quitter l'app.
  // On garde une « marque » dans l'historique du navigateur tant qu'on n'est pas à l'accueil.
  useEffect(() => {
    const surRetourTelephone = () => {
      const nouvelle = pile.current.length > 1 ? pile.current.slice(0, -1) : pile.current
      if (nouvelle.length > 1) history.pushState({ assistantMasso: true }, '')
      changerPile(nouvelle)
    }
    window.addEventListener('popstate', surRetourTelephone)
    return () => window.removeEventListener('popstate', surRetourTelephone)
  }, [])

  // Après le NIP (ou la phrase secrète) : on ouvre l'app et on synchronise
  function entrer() {
    navigator.storage?.persist?.() // demande au téléphone de ne jamais effacer nos données
    derniereActivite.current = Date.now()
    setNipChoisi(true)
    setDejaOuvert(true)
    setDeverrouille(true)
    synchroniser()
  }

  async function ouvrirAvecNip(nip) {
    await ouvrirCoffre(nip)
    entrer()
  }

  // Nouvel appareil ou NIP oublié : la clé vient de la phrase secrète, on la scelle avec le nouveau NIP
  async function nouveauNipApresPhrase(nip) {
    await scellerAvecNip(nip)
    setRecuperation('non')
    entrer()
  }

  function verrouiller() {
    fermerCoffre()
    setDeverrouille(false)
  }

  // Navigation : une « pile » d'écrans. Le dernier est celui affiché.
  function changerPile(nouvelle) {
    pile.current = nouvelle
    setEcran(nouvelle.at(-1))
  }
  function naviguer(nouvel) {
    if (pile.current.length === 1) history.pushState({ assistantMasso: true }, '')
    changerPile([...pile.current, nouvel])
  }
  const retour = () => changerPile(pile.current.length > 1 ? pile.current.slice(0, -1) : pile.current)
  const allerAccueil = () => {
    changerPile([ACCUEIL])
    synchroniser() // envoie tout de suite ce qu'on vient d'enregistrer
  }

  let contenu
  if (ecran.nom === 'depense')
    contenu = (
      <AssistantDepense key={ecran.id ?? 'nouvelle'} id={ecran.id} initial={ecran.initial} etapeDepart={ecran.etapeDepart}
        surTermine={allerAccueil} surQuitter={retour} />
    )
  else if (ecran.nom === 'liste')
    contenu = <ListeDepenses surOuvrir={(id) => naviguer({ nom: 'detail', id })} surRetour={retour} />
  else if (ecran.nom === 'detail')
    contenu = (
      <DetailDepense id={ecran.id} surRetour={retour}
        surCorriger={(initial, etapeDepart) => naviguer({ nom: 'depense', id: ecran.id, initial, etapeDepart })} />
    )
  else if (ecran.nom === 'synchro') contenu = <ActiverSynchro surTermine={() => changerPile([ACCUEIL])} surQuitter={retour} />
  else contenu = <Accueil naviguer={naviguer} surVerrouiller={verrouiller} />

  let verrou = null
  if (!deverrouille) {
    if (recuperation === 'phrase')
      verrou = <Recuperer surReussi={() => setRecuperation('nouveau-nip')} surQuitter={() => setRecuperation('non')} />
    else if (recuperation === 'nouveau-nip')
      verrou = <EcranNip key="nouveau" mode="creer" surSucces={nouveauNipApresPhrase} />
    else
      verrou = (
        <EcranNip key={nipChoisi ? 'ouvrir' : 'creer'} mode={nipChoisi ? 'deverrouiller' : 'creer'}
          surSucces={ouvrirAvecNip} surRecuperer={() => setRecuperation('phrase')} />
      )
  }

  return (
    <>
      {/* Quand l'app est verrouillée, l'écran en cours reste en mémoire (caché) : tu ne perds pas ta saisie */}
      {dejaOuvert && <div hidden={!deverrouille}>{contenu}</div>}
      {verrou}
    </>
  )
}
