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
import Reglages from './ecrans/Reglages.jsx'
import AssistantRevenu from './ecrans/AssistantRevenu.jsx'
import AssistantClient from './ecrans/AssistantClient.jsx'
import ListeClients from './ecrans/ListeClients.jsx'
import FicheClient from './ecrans/FicheClient.jsx'
import SignerConsentement from './ecrans/SignerConsentement.jsx'
import AssistantSeance from './ecrans/AssistantSeance.jsx'
import DetailSeance from './ecrans/DetailSeance.jsx'
import EnvoyerQuestionnaire from './ecrans/EnvoyerQuestionnaire.jsx'
import ImporterQuestionnaire from './ecrans/ImporterQuestionnaire.jsx'
import Reconnecter from './ecrans/Reconnecter.jsx'
import ChangerPhrase from './ecrans/ChangerPhrase.jsx'
import PlanSoin from './ecrans/PlanSoin.jsx'
import MeRenseigner from './ecrans/MeRenseigner.jsx'
import ListeRevenus from './ecrans/ListeRevenus.jsx'
import DetailRevenu from './ecrans/DetailRevenu.jsx'
import TableauRepartition from './ecrans/TableauRepartition.jsx'
import MesRencontres from './ecrans/MesRencontres.jsx'
import ImporterRencontre from './ecrans/ImporterRencontre.jsx'
import ImporterMedexa from './ecrans/ImporterMedexa.jsx'
import AssistantTaxes from './ecrans/AssistantTaxes.jsx'
import MesDeplacements from './ecrans/MesDeplacements.jsx'
import RapportAnnuel from './ecrans/RapportAnnuel.jsx'
import RegistresLoi25 from './ecrans/RegistresLoi25.jsx'
import Documents from './ecrans/Documents.jsx'
import { delaiVerrouillageMinutes } from './parametres.js'
import { demarrerSession, prolongerSession, reprendreSession, terminerSession } from './securite/session.js'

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
  const [verificationSession, setVerificationSession] = useState(true)

  // À l'ouverture : si la session n'est pas expirée, on entre sans NIP
  useEffect(() => {
    reprendreSession().then((ok) => {
      if (ok) entrer({ nouvelleSession: false })
      setVerificationSession(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Verrouillage automatique après le délai choisi dans ⚙️ Réglages
  useEffect(() => {
    if (!deverrouille) return
    const noterActivite = () => {
      derniereActivite.current = Date.now()
      prolongerSession()
    }
    window.addEventListener('pointerdown', noterActivite)
    window.addEventListener('keydown', noterActivite)
    const verifier = () => {
      if (Date.now() - derniereActivite.current > delaiVerrouillageMinutes() * 60 * 1000) verrouiller()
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
  function entrer({ nouvelleSession = true } = {}) {
    navigator.storage?.persist?.() // demande au téléphone de ne jamais effacer nos données
    if (nouvelleSession) demarrerSession()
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
    terminerSession()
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
      <AssistantDepense key={ecran.id ?? 'nouvelle'} id={ecran.id} initial={ecran.initial} etapeDepart={ecran.etapeDepart} dateParDefaut={ecran.dateParDefaut}
        surTermine={ecran.retourApres ? retour : allerAccueil} surQuitter={retour} />
    )
  else if (ecran.nom === 'liste')
    contenu = <ListeDepenses surOuvrir={(id) => naviguer({ nom: 'detail', id })} surRetour={retour} />
  else if (ecran.nom === 'detail')
    contenu = (
      <DetailDepense id={ecran.id} surRetour={retour}
        surCorriger={(initial, etapeDepart) => naviguer({ nom: 'depense', id: ecran.id, initial, etapeDepart })} />
    )
  else if (ecran.nom === 'synchro') contenu = <ActiverSynchro surTermine={() => changerPile([ACCUEIL])} surQuitter={retour} surDejaCompte={() => naviguer({ nom: 'reconnecter' })} />
  else if (ecran.nom === 'reglages') contenu = <Reglages surRetour={retour} surChangerPhrase={() => naviguer({ nom: 'changerPhrase' })} surRegistres={() => naviguer({ nom: 'registresLoi25' })} surDocuments={() => naviguer({ nom: 'documents' })} />
  else if (ecran.nom === 'documents') contenu = <Documents surRetour={retour} />
  else if (ecran.nom === 'registresLoi25') contenu = <RegistresLoi25 surRetour={retour} />
  else if (ecran.nom === 'changerPhrase') contenu = <ChangerPhrase surRetour={retour} />
  else if (ecran.nom === 'planSoin') contenu = <PlanSoin id={ecran.id} surRetour={retour} />
  else if (ecran.nom === 'renseigner') contenu = <MeRenseigner surRetour={retour} />
  else if (ecran.nom === 'envoyerQuestionnaire')
    contenu = <EnvoyerQuestionnaire client={ecran.client} clientId={ecran.clientId} surRetour={retour} surReconnecter={() => naviguer({ nom: 'reconnecter' })} />
  else if (ecran.nom === 'reconnecter') contenu = <Reconnecter surTermine={() => changerPile([ACCUEIL])} surRetour={retour} />
  else if (ecran.nom === 'importerQuestionnaire')
    contenu = <ImporterQuestionnaire surRetour={retour} surOuvrirClient={(id) => { changerPile([ACCUEIL]); naviguer({ nom: 'ficheClient', id }) }} />
  else if (ecran.nom === 'clients')
    contenu = <ListeClients surOuvrir={(id) => naviguer({ nom: 'ficheClient', id })} surNouveau={() => naviguer({ nom: 'client' })} surEnvoyer={() => naviguer({ nom: 'envoyerQuestionnaire' })} surMedexa={() => naviguer({ nom: 'importerMedexa' })} surRetour={retour} />
  else if (ecran.nom === 'client')
    contenu = <AssistantClient key={ecran.id ?? 'nouveau'} id={ecran.id} initial={ecran.initial} surTermine={retour} surQuitter={retour} />
  else if (ecran.nom === 'ficheClient')
    contenu = (
      <FicheClient id={ecran.id} surRetour={retour} surEnvoyerQuestionnaire={(client) => naviguer({ nom: 'envoyerQuestionnaire', client, clientId: ecran.id })} surMettreAJour={(initial) => naviguer({ nom: 'client', id: ecran.id, initial })}
        surSigner={(type, indexTiers) => naviguer({ nom: 'consentement', id: ecran.id, type, indexTiers })}
        surNouvelleSeance={() => naviguer({ nom: 'seance', clientId: ecran.id })}
        surPlanSoin={() => naviguer({ nom: 'planSoin', id: ecran.id })} surRenseigner={() => naviguer({ nom: 'renseigner' })}
        surOuvrirSeance={(idSeance) => naviguer({ nom: 'detailSeance', id: idSeance, clientId: ecran.id })} />
    )
  else if (ecran.nom === 'seance')
    contenu = <AssistantSeance key={ecran.id ?? 'nouvelle'} clientId={ecran.clientId} id={ecran.id} initial={ecran.initial} surTermine={retour} surQuitter={retour} />
  else if (ecran.nom === 'detailSeance')
    contenu = <DetailSeance id={ecran.id} surRetour={retour} surCorriger={(initial) => naviguer({ nom: 'seance', id: ecran.id, clientId: ecran.clientId, initial })} />
  else if (ecran.nom === 'consentement')
    contenu = <SignerConsentement id={ecran.id} type={ecran.type} indexTiers={ecran.indexTiers} surTermine={retour} surQuitter={retour} />
  else if (ecran.nom === 'revenu')
    contenu = <AssistantRevenu key={ecran.id ?? 'nouveau'} id={ecran.id} initial={ecran.initial} dateParDefaut={ecran.dateParDefaut}
      surTermine={ecran.retourApres ? retour : allerAccueil} surQuitter={retour} />
  else if (ecran.nom === 'listeRevenus')
    contenu = <ListeRevenus surOuvrir={(id) => naviguer({ nom: 'detailRevenu', id })} surTableau={() => naviguer({ nom: 'tableauRepartition' })} surRetour={retour} />
  else if (ecran.nom === 'tableauRepartition') contenu = <TableauRepartition surRetour={retour} />
  else if (ecran.nom === 'detailRevenu')
    contenu = <DetailRevenu id={ecran.id} surRetour={retour} surCorriger={(initial) => naviguer({ nom: 'revenu', id: ecran.id, initial })} />
  else if (ecran.nom === 'rapportAnnuel') contenu = <RapportAnnuel surRetour={retour} />
  else if (ecran.nom === 'kilometrage') contenu = <MesDeplacements surRetour={retour} />
  else if (ecran.nom === 'taxes') contenu = <AssistantTaxes ecran={ecran} surRetour={retour} naviguer={naviguer} />
  else if (ecran.nom === 'importerMedexa')
    contenu = <ImporterMedexa surRetour={retour} surOuvrirClient={(id) => changerPile([ACCUEIL, { nom: 'clients' }, { nom: 'ficheClient', id }])} />
  else if (ecran.nom === 'rencontres')
    contenu = <MesRencontres key={ecran.cle} surImporter={() => naviguer({ nom: 'importerRencontre' })} surCorriger={(r) => naviguer({ nom: 'importerRencontre', initial: r })} surRetour={retour} />
  else if (ecran.nom === 'importerRencontre')
    contenu = <ImporterRencontre key={ecran.initial?.id ?? 'nouveau'} initial={ecran.initial} surRetour={retour}
      surTermine={() => changerPile([ACCUEIL, { nom: 'rencontres', cle: Date.now() }])} />
  else contenu = <Accueil naviguer={naviguer} surVerrouiller={verrouiller} />

  if (verificationSession) return null // une fraction de seconde au démarrage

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
