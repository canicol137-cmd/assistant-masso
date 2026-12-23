// Note de séance, selon le plan de séance de l'AMS, en 5 petites étapes :
// 1. Avant (30 s)  2. Dictée (Wispr Flow)  3. Soins (gros boutons)  4. Après  5. Vérifier et valider
// Sert aussi à CORRIGER une note (props « id » et « initial ») : la correction devient une nouvelle version.
import { useEffect, useState } from 'react'
import { historiqueClient } from '../donnees/clients.js'
import { enregistrerReglages, lireReglages } from '../donnees/reglages.js'
import { calculerAlertes, conflitsOutils } from '../donnees/alertes.js'
import { CONSEILS, DUREES, MANOEUVRES, OUTILS, RAISONS, REFERENCES_PRO, ajouterSeance, manquantsPourValider, modifierSeance, seancesDuClient } from '../donnees/seances.js'
import { PRESSIONS } from '../donnees/questionnaire.js'
import { aujourdhui } from '../outils/argent.js'
import BlocAlertes from '../composants/BlocAlertes.jsx'
import Echelle from '../composants/Echelle.jsx'
import Puces from '../composants/Puces.jsx'
import { HUILES_ESSENTIELLES, avertissementsHE } from '../donnees/huilesEssentielles.js'
import { CATALOGUE, COTES, REGIONS, descriptionSoin, structureSoin } from '../donnees/manoeuvres.js'
import TableauSoin from '../composants/TableauSoin.jsx'
import { anonymiser, demanderIA, donneesSeance, portraitClient } from '../synchro/ia.js'
import { formaterCout } from '../donnees/usageIA.js'
import EditeurZone from '../composants/EditeurZone.jsx'
import EditeurDetente from '../composants/EditeurDetente.jsx'
import { nouvelleDetente } from '../donnees/routineDetente.js'
import CoutEstime from '../composants/CoutEstime.jsx'
import { TYPES_ZONE, nouvelleZone, outilsDesZones, zonesInitiales } from '../donnees/zonesSoin.js'

const NOMS_ETAPES = ['Avant', 'Dictée', 'Soins', 'Après', 'Valider']

const SEANCE_VIDE = {
  date: aujourdhui(),
  raison: null,
  duree: 60,
  jour: { fievre: false, alcool: false, changement: '' },
  avant: { stress: null, inconfort: null, zonesAEviter: '', pression: null },
  tensions: { zonePrioritaire: '', depuis: '', moment: null, horaire: [], typesDouleur: [], commentArrive: '', mouvements: '', zonesConnexes: ['', '', ''] },
  // Analyse avant le soin (AMS, Kinésithérapie avancée, ch. 8 « RHTC ») : anamnèse, observation, tests, palpation, hypothèse
  analyse: {
    general: { travail: [], travailDetails: '', activite: '', sommeil: [], qualiteSommeil: null, antecedents: '', medication: '', allergies: '' },
    observation: { alignement: '', oedeme: null, oedemeOu: '', antalgique: null, antalgiqueQuoi: '' },
    tests: { pac: '', specifiques: '' },
    palpation: '',
    htc: { etat: '', structure: '', influence: '' },
    objectifs: '', objectifsValides: false,
  },
  dictee: '',
  // L'AMS commence toujours par la routine du grand dos (activer le parasympathique)
  manoeuvres: { procubitus: [], decubitus: [] }, // (anciennes notes seulement)
  zones: null, // le soin par zone, en ordre chronologique (créé à l'étape Soins)
  detail: { procubitus: {}, decubitus: {} }, // par catégorie : manœuvres, régions, côté (cases à cocher)
  outils: [],
  huilesEssentielles: [],
  produits: [],
  constatations: '',
  commentaireClient: '',
  apres: { stress: null, inconfort: null, retest: '' },
  conseils: [],
  prochainRdv: { quand: '', quoi: '' },
  reference: { vers: null, raison: '' },
  aSeRappeler: '',
}

// Champ texte réutilisable
function Champ({ libelle, valeur, surChangement, multiligne, ...autres }) {
  return (
    <label className="champ">
      {libelle}
      {multiligne
        ? <textarea rows={3} value={valeur ?? ''} onChange={(e) => surChangement(e.target.value)} {...autres} />
        : <input value={valeur ?? ''} onChange={(e) => surChangement(e.target.value)} {...autres} />}
    </label>
  )
}

function Choix({ libelle, options, valeur, surChangement, format = (o) => o }) {
  return (
    <div className="champ">
      {libelle}
      <div className={'choix' + (options.length === 3 ? ' trois' : '')}>
        {options.map((o) => <button key={o} className={valeur === o ? 'choisi' : ''} onClick={() => surChangement(o)}>{format(o)}</button>)}
      </div>
    </div>
  )
}

// Une section qui se replie (pour ne pas surcharger l'écran)
function Repli({ titre, ouvert = false, children }) {
  return (
    <details className="carte repli" open={ouvert}>
      <summary><h2>{titre}</h2></summary>
      {children}
    </details>
  )
}

const TYPES_DOULEUR = ['Brûlure', 'Élancement', 'Engourdissement', 'Irradiée', 'Lancinante', 'Picotements', 'Raideur', 'Serrement', 'Tiraillement']
const HORAIRES = ['Matin', 'Soir', 'Nuit (éveil nocturne)', 'Après effort', 'En continu']
const POSTURES_TRAVAIL = ['Assis', 'Debout', 'Mixte', 'Mouvements répétitifs', 'Charges lourdes']
const POSTURES_SOMMEIL = ['Dos', 'Côté', 'Ventre']

// Aperçu du soin en tableau, construit à partir de tes cases cochées
function ApercuDescription({ s }) {
  return (
    <section className="carte apercu-description">
      <p className="etiquette">— Ta note de soin (s'écrit toute seule) —</p>
      <TableauSoin sections={structureSoin(s)} />
    </section>
  )
}

export default function AssistantSeance({ clientId, id, initial, surTermine, surQuitter }) {
  const correction = Boolean(id)
  const [client, setClient] = useState(null)
  const [reglages, setReglages] = useState(null)
  // Un brouillon « fini plus tard » reprend à l'étape où tu étais
  const [etape, setEtape] = useState(initial?.statut === 'brouillon' && initial?.etapeReprise ? initial.etapeReprise : correction ? 5 : 1)
  const [modifie, setModifie] = useState(false) // pour avertir avant de quitter sans enregistrer
  const [s, setS] = useState(initial ?? null)
  const [raisonCorrection, setRaisonCorrection] = useState('')
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [remplissage, setRemplissage] = useState({ etat: '', message: '' })
  const [ia, setIa] = useState({ etat: '', message: '', question: '', reference: '', rappel: '' }) // ✨ rédaction par l'IA
  const [precedente, setPrecedente] = useState(null) // dernière séance validée de ce client (pour reprendre son soin)
  const [voirAnalyse, setVoirAnalyse] = useState(Boolean(initial?.analyse?.palpation || initial?.analyse?.htc?.etat || initial?.analyse?.tests?.pac))

  useEffect(() => {
    historiqueClient(clientId).then((v) => {
      const c = v.at(-1).contenu
      setClient(c)
      // Nouvelle séance : on reprend les zones à éviter et la pression du dossier
      setS((x) => x ?? { ...SEANCE_VIDE, clientId, avant: { ...SEANCE_VIDE.avant, zonesAEviter: c.zonesAEviter || '', pression: c.pression || null } })
    })
    lireReglages().then(setReglages)
    seancesDuClient(clientId).then((l) => setPrecedente(l.find((x) => x.id !== id && x.statut === 'validee' && (x.zones?.length || x.detente?.segments?.length)) ?? null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId])

  if (!client || !reglages || !s) return <p className="info centre">Chargement…</p>

  const maj = (champs) => { setModifie(true); setS((x) => ({ ...x, ...champs })) }
  const majDans = (cle, champs) => { setModifie(true); setS((x) => ({ ...x, [cle]: { ...x[cle], ...champs } })) }
  // Analyse : les anciennes séances n'en ont pas → on part du modèle vide
  const a = { ...SEANCE_VIDE.analyse, ...(s?.analyse || {}) }
  const majAnalyse = (partie, champs) => setModifie(true) || setS((x) => {
    const an = { ...SEANCE_VIDE.analyse, ...(x.analyse || {}) }
    return { ...x, analyse: { ...an, [partie]: { ...an[partie], ...champs } } }
  })
  const ajouterAListe = (cle, valeur) => {
    const liste = [...(reglages[cle] || []), valeur]
    setReglages({ ...reglages, [cle]: liste })
    enregistrerReglages({ [cle]: liste })
  }

  // ⚡ Aller plus vite : reprendre le soin d'une séance passée ou d'une routine enregistrée
  // (les zones reçoivent de nouveaux identifiants; tout reste modifiable)
  const copierSoin = (src) => maj(src.zones?.length
    ? { zones: src.zones.map((z) => ({ ...z, id: crypto.randomUUID() })), detente: null }
    : { detente: { ...src.detente, segments: [...src.detente.segments] }, zones: null })
  async function enregistrerRoutine() {
    const nom = window.prompt('Nom de cette routine (ex. Cervicales, Lombaires, Détente 90 min)')
    if (!nom?.trim()) return
    const routine = { nom: nom.trim(), zones: s.zones?.length ? s.zones : null, detente: s.zones?.length ? null : s.detente }
    const liste = [...(reglages.routinesSoin || []).filter((r) => r.nom !== routine.nom), routine]
    setReglages({ ...reglages, routinesSoin: liste })
    await enregistrerReglages({ routinesSoin: liste })
  }

  const alertes = calculerAlertes(client)
  // Les anciennes notes (avant les zones) gardent l'ancien écran; toutes les nouvelles sont par zone
  const ancienFormat = !s.zones && (s.manoeuvres.procubitus.length + s.manoeuvres.decubitus.length + s.outils.length > 0)
  const outilsEffectifs = s.zones ? outilsDesZones(s.zones) : s.outils
  const conflits = conflitsOutils(client, outilsEffectifs)
  const manque = manquantsPourValider(s)
  const nomsOutils = outilsEffectifs.map((o) => o.nom)
  const zones = s.zones ?? []
  const modeDetente = Boolean(s.detente?.segments) && !zones.length
  const majZone = (i, z) => maj({ zones: zones.map((x, j) => (j === i ? z : x)) })
  const deplacerZone = (i, d) => {
    const l = [...zones]
    ;[l[i], l[i + d]] = [l[i + d], l[i]]
    maj({ zones: l })
  }
  function allerA(n) {
    // En arrivant aux Soins, on prépare les zones à partir de ce qui a été noté avant la séance
    if (n === 3 && !s.zones && !s.detente && !ancienFormat) {
      // Détente : la note est la séquence des segments (routine AMS); tensions : par zones
      if (s.raison === 'Détente') maj({ detente: nouvelleDetente() })
      else maj({ zones: zonesInitiales(s) })
    }
    setErreur('')
    setEtape(n)
    window.scrollTo(0, 0)
  }

  // Anciennes notes : description écrite à la main (avant le détail par cases à cocher)
  const descriptions = s.descriptions ?? { procubitus: {}, decubitus: {} }
  const detail = s.detail ?? { procubitus: {}, decubitus: {} }
  const majDetail = (position, cat, champs) =>
    maj({ detail: { ...detail, [position]: { ...detail[position], [cat]: { manoeuvres: [], regions: [], cote: 'bilatéral', ...detail[position][cat], ...champs } } } })
  // Ajoute un choix personnel à une liste rangée par clé (ex. tes nouvelles manœuvres d'effleurage)
  const ajouterAListeParCle = (cleReglage, sousCle, valeur) => {
    const tout = { ...(reglages[cleReglage] || {}) }
    tout[sousCle] = [...(tout[sousCle] || []), valeur]
    setReglages({ ...reglages, [cleReglage]: tout })
    enregistrerReglages({ [cleReglage]: tout })
  }

  // Pour chaque catégorie cochée : les manœuvres, les régions et le côté (gros boutons)
  function decrire(position) {
    const cats = s.manoeuvres[position].filter((c) => c !== 'Routine du grand dos')
    if (!cats.length) return null
    return cats.map((cat) => {
      const d = detail[position][cat] ?? { manoeuvres: [], regions: [], cote: 'bilatéral' }
      return (
        <div key={cat} className="bloc-categorie">
          <p className="titre-categorie">{cat}</p>
          {descriptions[position][cat] && <p className="info">Ancienne description : {descriptions[position][cat]}</p>}
          <Puces choix={[...(CATALOGUE[cat] || []), ...(reglages.manoeuvresDetailPerso?.[cat] || [])]} choisis={d.manoeuvres}
            surChangement={(l) => majDetail(position, cat, { manoeuvres: l })}
            surAjoutChoix={(v) => ajouterAListeParCle('manoeuvresDetailPerso', cat, v)} texteAjout="+ Autre manœuvre" />
          <p className="sous-titre-carte">Où?</p>
          <Puces choix={[...REGIONS[position], ...(reglages.regionsPerso?.[position] || [])]} choisis={d.regions}
            surChangement={(l) => majDetail(position, cat, { regions: l })}
            surAjoutChoix={(v) => ajouterAListeParCle('regionsPerso', position, v)} texteAjout="+ Autre région" />
          <div className="puces">
            {COTES.map((c) => (
              <button key={c} className={'puce petite' + (d.cote === c ? ' choisie' : '')} onClick={() => majDetail(position, cat, { cote: c })}>{c}</button>
            ))}
          </div>
        </div>
      )
    })
  }

  function basculerOutils(noms) {
    maj({ outils: noms.map((n) => s.outils.find((o) => o.nom === n) ?? { nom: n, ou: '' }) })
  }

  // ✨ L'IA lit ta dictée et coche les cases (zones dans l'ordre, manœuvres, outils, huiles, conseils…).
  // Elle ne peut choisir que dans tes listes; tu vérifies tout à l'étape Soins.
  async function remplirDepuisDictee() {
    const zonesRemplies = (s.zones || []).some((z) => Object.keys(z.categories || {}).length || z.outils?.length)
    if (zonesRemplies && !window.confirm('Des cases sont déjà cochées. Les remplacer par ce que l’IA trouve dans ta dictée?')) return
    setRemplissage({ etat: 'en-cours', message: '' })
    const categoriesPermises = Object.fromEntries(Object.entries(CATALOGUE).map(([c, l]) => [c, [...l, ...(reglages.manoeuvresDetailPerso?.[c] || [])]]))
    const outilsPermis = [...OUTILS, ...reglages.outilsPerso]
    const hePermises = [...new Set([...HUILES_ESSENTIELLES.map((h) => h.nom), ...reglages.huilesEssentiellesConnues])]
    const conseilsPermis = [...CONSEILS, ...reglages.conseilsPerso]
    try {
      const { resultat: r, coutCents } = await demanderIA('cases', {
        dictee: anonymiser(s.dictee, client),
        raison: s.raison,
        zonesNoteesAvantLaSeance: { prioritaire: s.tensions?.zonePrioritaire || '', connexes: (s.tensions?.zonesConnexes || []).filter(Boolean) },
        listesPermises: { categoriesEtManoeuvres: categoriesPermises, outils: outilsPermis, huilesEssentielles: hePermises, conseils: conseilsPermis, typesDeZone: Object.keys(TYPES_ZONE) },
      })
      // On ne garde que ce qui existe dans tes listes (sécurité : l'IA ne peut rien inventer)
      const zones = (r.zones || []).map((z) => {
        const nz = nouvelleZone(TYPES_ZONE[z.type] ? z.type : 'autre', z.nom, ['decubitus', 'lateral'].includes(z.position) ? z.position : 'procubitus')
        nz.cote = z.cote || 'bilatéral'
        nz.routine = z.type === 'grandDos' ? z.routine !== false : false
        for (const { categorie, manoeuvres } of z.categories || []) {
          if (!categoriesPermises[categorie]) continue
          nz.categories[categorie] = (manoeuvres || []).filter((m) => categoriesPermises[categorie].includes(m))
        }
        nz.outils = (z.outils || []).filter((o) => outilsPermis.includes(o))
        return nz
      })
      maj({
        zones: zones.length ? zones : s.zones,
        huilesEssentielles: [...new Set([...s.huilesEssentielles, ...(r.huilesEssentielles || []).filter((h) => hePermises.includes(h))])],
        produits: [...new Set([...s.produits, ...(r.produits || [])])],
        conseils: [...new Set([...s.conseils, ...(r.conseils || []).filter((c) => conseilsPermis.includes(c))])],
        constatations: s.constatations || r.constatations || '',
        commentaireClient: s.commentaireClient || r.commentaireClient || '',
        apres: { stress: s.apres.stress ?? r.stressApres ?? null, inconfort: s.apres.inconfort ?? r.inconfortApres ?? null },
        prochainRdv: { quand: s.prochainRdv.quand || r.prochainRdvQuand || '', quoi: s.prochainRdv.quoi || r.prochainRdvQuoi || '' },
      })
      setRemplissage({ etat: 'ok', message: `✅ Cases remplies à partir de ta dictée · 💲 ${formaterCout(coutCents)} (US). Vérifie-les à l'étape Soins.` })
      setErreur('')
      setEtape(3)
      window.scrollTo(0, 0)
    } catch (e) {
      setRemplissage({ etat: 'erreur', message: e.message })
    }
  }

  // ✨ L'IA rédige la note (structurée + abrégée) à partir de la dictée et des cases cochées
  async function rediger() {
    setIa({ etat: 'en-cours', message: '', question: '', reference: '', rappel: '' })
    try {
      const { resultat, coutCents, modele } = await demanderIA('note', { client: portraitClient(client), seance: donneesSeance(client, s) })
      maj({ noteIA: { structuree: resultat.noteStructuree, abregee: resultat.noteAbregee, modele, coutCents, genereLe: new Date().toISOString() } })
      setIa({
        etat: 'ok',
        message: `✅ Note rédigée · 💲 coût de cette demande : ${formaterCout(coutCents)} (US)`,
        question: resultat.question,
        reference: resultat.reference,
        rappel: resultat.aSeRappeler && resultat.aSeRappeler !== s.aSeRappeler ? resultat.aSeRappeler : '',
      })
    } catch (e) {
      setIa({ etat: 'erreur', message: e.message, question: '', reference: '', rappel: '' })
    }
  }

  async function enregistrer(valider, etapeReprise = 5) {
    if (valider && manque.length) return setErreur('Impossible de valider : il manque ' + manque.join(', ') + '.')
    if (correction && initial?.statut === 'validee' && !raisonCorrection.trim()) return setErreur('Indique pourquoi tu corriges une note validée.')
    setOccupe(true)
    try {
      // eslint-disable-next-line no-unused-vars
      const { id: _id, version, enregistreLe, ...contenu } = s
      contenu.statut = valider ? 'validee' : 'brouillon'
      contenu.etapeReprise = valider ? null : etapeReprise // où reprendre ce brouillon
      if (s.zones) contenu.outils = outilsDesZones(s.zones) // pour les alertes et l'historique
      contenu.descriptionSoin = descriptionSoin(s) // la description rédigée automatiquement
      contenu.soinStructure = structureSoin(s) // la même, en tableau (figée à l'enregistrement)
      if (valider && !contenu.valideeLe) contenu.valideeLe = new Date().toISOString()
      // On retient les huiles et produits pour les proposer la prochaine fois
      const nouveauxHE = s.huilesEssentielles.filter((h) => !reglages.huilesEssentiellesConnues.includes(h))
      const nouveauxProduits = s.produits.filter((p) => !reglages.produitsConnus.includes(p))
      // … et les descriptions de manœuvres, pour te les suggérer (liste déroulante)
      const descriptionsConnues = { ...(reglages.descriptionsConnues || {}) }
      let nouvellesDesc = false
      for (const position of ['procubitus', 'decubitus'])
        for (const [cat, texte] of Object.entries(descriptions[position])) {
          const t = texte.trim()
          if (t && !(descriptionsConnues[cat] || []).includes(t)) {
            descriptionsConnues[cat] = [...(descriptionsConnues[cat] || []), t]
            nouvellesDesc = true
          }
        }
      if (nouveauxHE.length || nouveauxProduits.length || nouvellesDesc)
        await enregistrerReglages({
          huilesEssentiellesConnues: [...reglages.huilesEssentiellesConnues, ...nouveauxHE],
          produitsConnus: [...reglages.produitsConnus, ...nouveauxProduits],
          descriptionsConnues,
        })
      if (correction) await modifierSeance(id, contenu, raisonCorrection.trim())
      else await ajouterSeance(contenu)
      surTermine()
    } catch (e) {
      setErreur("Oups, l'enregistrement n'a pas marché : " + e.message)
      setOccupe(false)
    }
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={() => {
          if (!modifie || initial?.statut === 'validee') return surQuitter()
          if (window.confirm('Enregistrer cette note pour la finir plus tard?\n\nOK = enregistrer en brouillon · Annuler = quitter sans enregistrer')) enregistrer(false, etape)
          else surQuitter()
        }}>← Annuler</button>
        <span className="titre-page">{client.prenom} {client.nom}</span>
      </header>

      <div className="progression" aria-label={`Étape ${etape} sur 5`}>
        {NOMS_ETAPES.map((nom, i) => (
          <button key={nom} className={'pas' + (i + 1 <= etape ? ' fait' : '')} onClick={() => allerA(i + 1)}>
            <span className="trait" />
            <span className="nom-pas">{nom}</span>
          </button>
        ))}
      </div>

      <main className="contenu pile-cartes">
        {etape === 1 && (
          <>
            <BlocAlertes alertes={alertes} />
            <section className="carte">
              <h2>Aujourd'hui</h2>
              <label className="case"><input type="checkbox" checked={s.jour.fievre} onChange={(e) => majDans('jour', { fievre: e.target.checked })} /> Le client a de la fièvre ou une infection contagieuse</label>
              <label className="case"><input type="checkbox" checked={s.jour.alcool} onChange={(e) => majDans('jour', { alcool: e.target.checked })} /> Alcool, drogue ou médicament qui affecte ses facultés (3 dernières heures)</label>
              {(s.jour.fievre || s.jour.alcool) && <p className="alerte rouge">NE PAS MASSER. {s.jour.fievre ? 'Fièvre ou contagion : inviter à consulter (4.6).' : 'Facultés affaiblies : ne pas intervenir (RMPQ 4.1.1 g).'}</p>}
              <Champ libelle="Changement à sa santé depuis la dernière fois?" placeholder="Aucun" valeur={s.jour.changement} surChangement={(v) => majDans('jour', { changement: v })} />
              {s.jour.changement.trim() && <p className="info">💡 Pense à mettre à jour son questionnaire de santé (fiche → Mettre à jour le dossier).</p>}
            </section>
            <section className="carte">
              <h2>Avant la séance</h2>
              <Champ libelle="Date" type="date" valeur={s.date} surChangement={(v) => maj({ date: v })} />
              <Choix libelle="Raison de la visite" options={RAISONS} valeur={s.raison} surChangement={(v) => maj({ raison: v })} />
              <Choix libelle="Durée" options={DUREES} valeur={s.duree} surChangement={(v) => maj({ duree: v })} format={(d) => `${d} min`} />
              <Echelle libelle="Stress" valeur={s.avant.stress} surChangement={(v) => majDans('avant', { stress: v })} />
              <Echelle libelle="Inconfort" valeur={s.avant.inconfort} surChangement={(v) => majDans('avant', { inconfort: v })} />
              <Champ libelle="Zones à ne pas masser" valeur={s.avant.zonesAEviter} surChangement={(v) => majDans('avant', { zonesAEviter: v })} />
              <Choix libelle="Pression désirée" options={PRESSIONS} valeur={s.avant.pression} surChangement={(v) => majDans('avant', { pression: v })} />
              <p className="info">Valide la pression dans les 3 premières minutes.</p>
            </section>
            {s.raison && (
              <>
                {s.raison !== 'Tensions musculaires' && !voirAnalyse ? (
                  <button className="lien centre" onClick={() => setVoirAnalyse(true)}>🔎 Faire une analyse (blessure ou inconfort)</button>
                ) : (
                  <>
                    <p className="info centre">🔎 <strong>Analyse avant le soin</strong> (AMS) : anamnèse → observation → tests → palpation → hypothèse.</p>
                    <Repli titre="1. Anamnèse : la douleur" ouvert>
                      <Champ libelle="Où? Zone prioritaire" valeur={s.tensions.zonePrioritaire} surChangement={(v) => majDans('tensions', { zonePrioritaire: v })} />
                      <Champ libelle="Quand? Depuis quand (mm/aaaa)" placeholder="ex. 11/2026" valeur={s.tensions.depuis} surChangement={(v) => majDans('tensions', { depuis: v })} />
                      <div className="champ">Quand? Horaire<Puces choix={HORAIRES} choisis={s.tensions.horaire || []} surChangement={(l) => majDans('tensions', { horaire: l })} /></div>
                      <div className="champ">Quoi? Type de douleur<Puces choix={TYPES_DOULEUR} choisis={s.tensions.typesDouleur || []} surChangement={(l) => majDans('tensions', { typesDouleur: l })} texteAjout="+ Autre" /></div>
                      <Champ libelle="Comment? Mouvements qui recréent la douleur" valeur={s.tensions.mouvements} surChangement={(v) => majDans('tensions', { mouvements: v })} />
                      <p className="info">Intensité : l'inconfort /10 ci-dessus ({s.avant.inconfort ?? '—'}/10).</p>
                      <Champ libelle="Pourquoi? Élément déclencheur (comment c'est arrivé)" valeur={s.tensions.commentArrive} surChangement={(v) => majDans('tensions', { commentArrive: v })} />
                      {[0, 1, 2].map((i) => (
                        <Champ key={i} libelle={`Zone connexe ${i + 1}`} valeur={s.tensions.zonesConnexes[i]}
                          surChangement={(v) => majDans('tensions', { zonesConnexes: s.tensions.zonesConnexes.map((z, j) => (j === i ? v : z)) })} />
                      ))}
                    </Repli>
                    <Repli titre="2. Anamnèse : état général">
                      <p className="info">Ce qui est déjà au dossier est indiqué en gris : note seulement ce qui est nouveau ou différent.</p>
                      <div className="champ">Emploi : postures et mouvements au travail{client.occupation ? ` (${client.occupation})` : ''}<Puces choix={POSTURES_TRAVAIL} choisis={a.general.travail} surChangement={(l) => majAnalyse('general', { travail: l })} /></div>
                      <Champ libelle="Précisions sur le travail" valeur={a.general.travailDetails} surChangement={(v) => majAnalyse('general', { travailDetails: v })} />
                      <Champ libelle="Niveau d'activité physique" placeholder={(client.loisirsListe || []).map((l) => `${l.nom}${l.frequence ? ` (${l.frequence.toLowerCase()})` : ''}`).join(', ')} valeur={a.general.activite} surChangement={(v) => majAnalyse('general', { activite: v })} />
                      <div className="champ">Posture de sommeil<Puces choix={POSTURES_SOMMEIL} choisis={a.general.sommeil} surChangement={(l) => majAnalyse('general', { sommeil: l })} /></div>
                      <Choix libelle="Qualité du sommeil" options={['Bonne', 'Moyenne', 'Mauvaise']} valeur={a.general.qualiteSommeil} surChangement={(v) => majAnalyse('general', { qualiteSommeil: v })} />
                      <Champ libelle="Antécédents (blessures, accidents, opérations)" placeholder={[client.sante?.accidents?.precision, client.sante?.chirurgies?.precision].filter(Boolean).join(' · ')} valeur={a.general.antecedents} surChangement={(v) => majAnalyse('general', { antecedents: v })} />
                      <Champ libelle="Médication" placeholder={client.sante?.medicaments?.precision || ''} valeur={a.general.medication} surChangement={(v) => majAnalyse('general', { medication: v })} />
                      <Champ libelle="Allergies" placeholder={client.sante?.allergies?.precision || ''} valeur={a.general.allergies} surChangement={(v) => majAnalyse('general', { allergies: v })} />
                    </Repli>
                    <Repli titre="3. Observation">
                      <p className="info">Des pieds à la tête : concentre-toi sur les évidences.</p>
                      <Champ libelle="Alignement musculosquelettique" placeholder="ex. épaule D plus haute, bassin en antéversion" valeur={a.observation.alignement} surChangement={(v) => majAnalyse('observation', { alignement: v })} />
                      <Choix libelle="Œdème ou inflammation?" options={['Non', 'Oui']} valeur={a.observation.oedeme} surChangement={(v) => majAnalyse('observation', { oedeme: v })} />
                      {a.observation.oedeme === 'Oui' && <Champ libelle="Où?" valeur={a.observation.oedemeOu} surChangement={(v) => majAnalyse('observation', { oedemeOu: v })} />}
                      <Choix libelle="Posture antalgique?" options={['Non', 'Oui']} valeur={a.observation.antalgique} surChangement={(v) => majAnalyse('observation', { antalgique: v })} />
                      {a.observation.antalgique === 'Oui' && <Champ libelle="Laquelle?" valeur={a.observation.antalgiqueQuoi} surChangement={(v) => majAnalyse('observation', { antalgiqueQuoi: v })} />}
                    </Repli>
                    <Repli titre="4. Tests">
                      <Champ libelle="PAC (toujours commencer par l'actif)" multiligne placeholder="ex. Flexion épaule D : actif limité (DLR 6/10), passif complet, contrarié sans DLR" valeur={a.tests.pac} surChangement={(v) => majAnalyse('tests', { pac: v })} />
                      <Champ libelle="Tests spécifiques (nom et résultat)" multiligne placeholder="ex. Test X : positif à D" valeur={a.tests.specifiques} surChangement={(v) => majAnalyse('tests', { specifiques: v })} />
                      <p className="info">Ces tests servent aussi de comparaison avant/après : refais-les après le soin (étape Après).</p>
                    </Repli>
                    <Repli titre="5. Palpation">
                      <Champ libelle="Structures palpées et constats" multiligne placeholder="ex. trapèze supérieur D : contractures, sensible à 6/10" valeur={a.palpation} surChangement={(v) => maj({ analyse: { ...a, palpation: v } })} />
                    </Repli>
                    <Repli titre="6. Hypothèse et objectifs">
                      <p className="info">Hypothèse thérapeutique en massothérapie : <strong>État + Structure + Influence</strong>.</p>
                      <Champ libelle="État" placeholder="ex. tension, contracture" valeur={a.htc.etat} surChangement={(v) => majAnalyse('htc', { etat: v })} />
                      <Champ libelle="Structure" placeholder="ex. trapèze supérieur D" valeur={a.htc.structure} surChangement={(v) => majAnalyse('htc', { structure: v })} />
                      <Champ libelle="Influence" placeholder="ex. posture assise à l'ordinateur" valeur={a.htc.influence} surChangement={(v) => majAnalyse('htc', { influence: v })} />
                      <Champ libelle="Objectifs du soin" multiligne valeur={a.objectifs} surChangement={(v) => maj({ analyse: { ...a, objectifs: v } })} />
                      <label className="case"><input type="checkbox" checked={a.objectifsValides} onChange={(e) => maj({ analyse: { ...a, objectifsValides: e.target.checked } })} /> Plan validé avec le client (besoins et attentes)</label>
                    </Repli>
                    <p className="info">Répartition AMS (60 min) : ~20 min détente du dos (routine du grand dos), max 20 min sur la zone prioritaire, ~20 min zones connexes. Outils dans l'ordre : HE → rubéfiant → brosse, puis vibromasseur et chaleur.</p>
                  </>
                )}
              </>
            )}
          </>
        )}

        {etape === 2 && (
          <section className="carte">
            <h2>Ta dictée</h2>
            <p className="info">Après la séance, dicte librement avec Wispr Flow : ce que tu as fait, ce que tu as constaté, ce que le client a dit. Ce texte est gardé tel quel, pour toujours.</p>
            {initial?.statut === 'validee' && <p className="info">🔒 La dictée d'une note validée ne se modifie plus (elle reste la trace originale).</p>}
            <textarea className="zone-dictee" rows={12} value={s.dictee} readOnly={initial?.statut === 'validee'}
              onChange={(e) => maj({ dictee: e.target.value })} placeholder="Touche ici, puis active Wispr Flow…" />
            <p className="info">{s.dictee.trim().split(/\s+/).filter(Boolean).length} mots</p>
            {initial?.statut !== 'validee' && (
              <button className="gros-bouton principal" disabled={remplissage.etat === 'en-cours' || s.dictee.trim().split(/\s+/).length < 8} onClick={remplirDepuisDictee}>
                {remplissage.etat === 'en-cours' ? 'Lecture de ta dictée…' : '✨ Remplir les cases à partir de ma dictée'}
              </button>
            )}
            {initial?.statut !== 'validee' && (
              <CoutEstime tache="cases" />
            )}
            {remplissage.etat === 'erreur' && <p className="message">{remplissage.message}</p>}
          </section>
        )}

        {etape === 3 && !ancienFormat && (
          <>
            {remplissage.etat === 'ok' && <p className="cout-ia">{remplissage.message}</p>}
            {(precedente || reglages.routinesSoin?.length > 0) && (
              <section className="carte">
                <p className="etiquette">— ⚡ Aller plus vite —</p>
                {precedente && <button className="gros-bouton secondaire" onClick={() => copierSoin(precedente)}>🔁 Reprendre le soin du {precedente.date}</button>}
                {reglages.routinesSoin?.length > 0 && (
                  <div className="puces">{reglages.routinesSoin.map((r) => <button key={r.nom} className="puce" onClick={() => copierSoin(r)}>⭐ {r.nom}</button>)}</div>
                )}
                <p className="info">Ça remplace le soin ci-dessous; ajuste ensuite ce qui a changé.</p>
              </section>
            )}
            {modeDetente && (
              <EditeurDetente detente={s.detente} surChangement={(d) => maj({ detente: d })}
                surDetailler={() => maj({ zones: zonesInitiales(s) })} />
            )}
            {!modeDetente && <p className="info centre">Ajoute les zones <strong>dans l'ordre</strong> où tu les as travaillées. Flèches ↑ ↓ pour changer l'ordre.</p>}
            {!modeDetente && zones.map((z, i) => (
              <EditeurZone key={z.id} zone={z} numero={i + 1} total={zones.length}
                listesPerso={reglages.manoeuvresDetailPerso} outilsDispo={[...OUTILS, ...reglages.outilsPerso]}
                surChangement={(nz) => majZone(i, nz)} surMonter={() => deplacerZone(i, -1)} surDescendre={() => deplacerZone(i, 1)}
                surRetirer={() => maj({ zones: zones.filter((_, j) => j !== i) })}
                surAjoutManoeuvre={(cat, v) => ajouterAListeParCle('manoeuvresDetailPerso', cat, v)}
                surAjoutOutil={(v) => ajouterAListe('outilsPerso', v)} />
            ))}
            {!modeDetente && <div className="ajout-zones">
              <button className="puce ajout" onClick={() => maj({ zones: [...zones, nouvelleZone('prioritaire', s.tensions?.zonePrioritaire || '')] })}>+ Zone prioritaire</button>
              <button className="puce ajout" onClick={() => maj({ zones: [...zones, nouvelleZone('connexe')] })}>+ Zone connexe</button>
              <button className="puce ajout" onClick={() => maj({ zones: [...zones, nouvelleZone('autre')] })}>+ Autre zone</button>
              {!zones.some((z) => z.type === 'grandDos') && (
                <button className="puce ajout" onClick={() => maj({ zones: [nouvelleZone('grandDos', 'dos'), ...zones] })}>+ Grand dos</button>
              )}
            </div>}
            {(zones.length > 0 || modeDetente) && <button className="lien centre" onClick={enregistrerRoutine}>⭐ Enregistrer ce soin comme routine</button>}
            {conflits.map((t) => <p key={t} className="alerte rouge">⚠️ {t}</p>)}
            {nomsOutils.includes('Huile essentielle') && (
              <section className="carte">
                <h2>Quelles huiles essentielles?</h2>
                <Puces choix={[...new Set([...HUILES_ESSENTIELLES.map((h) => h.nom), ...reglages.huilesEssentiellesConnues])]} choisis={s.huilesEssentielles}
                  surChangement={(l) => maj({ huilesEssentielles: l })} texteAjout="+ Autre HE" />
                {avertissementsHE(s.huilesEssentielles).map((t) => <p key={t} className="alerte jaune">⚠️ {t}</p>)}
              </section>
            )}
            <section className="carte">
              <h2>Huiles et produits</h2>
              <p className="info">Note chaque produit utilisé (pour retracer une réaction).</p>
              <Puces choix={reglages.produitsConnus} choisis={s.produits} surChangement={(l) => maj({ produits: l })} texteAjout="+ Produit" />
            </section>
          </>
        )}

        {etape === 3 && ancienFormat && (
          <>
            <section className="carte">
              <h2>Manœuvres</h2>
              <p className="sous-titre-carte">Procubitus (sur le ventre)</p>
              <Puces choix={[...MANOEUVRES, ...reglages.manoeuvresPerso]} choisis={s.manoeuvres.procubitus}
                surChangement={(l) => majDans('manoeuvres', { procubitus: l })} surAjoutChoix={(v) => ajouterAListe('manoeuvresPerso', v)} />
              {decrire('procubitus')}
              <p className="sous-titre-carte">Décubitus (sur le dos)</p>
              <Puces choix={[...MANOEUVRES, ...reglages.manoeuvresPerso]} choisis={s.manoeuvres.decubitus}
                surChangement={(l) => majDans('manoeuvres', { decubitus: l })} surAjoutChoix={(v) => ajouterAListe('manoeuvresPerso', v)} />
              {decrire('decubitus')}
            </section>
            <section className="carte">
              <h2>Outils</h2>
              <Puces choix={[...OUTILS, ...reglages.outilsPerso]} choisis={nomsOutils} surChangement={basculerOutils} surAjoutChoix={(v) => ajouterAListe('outilsPerso', v)} />
              {conflits.map((t) => <p key={t} className="alerte rouge">⚠️ {t}</p>)}
              {s.outils.map((o, i) => (
                <Champ key={o.nom} libelle={`${o.nom} : où?`} valeur={o.ou}
                  surChangement={(v) => maj({ outils: s.outils.map((x, j) => (j === i ? { ...x, ou: v } : x)) })} />
              ))}
              {nomsOutils.includes('Huile essentielle') && (
                <>
                  <p className="sous-titre-carte">Quelles huiles essentielles?</p>
                  <Puces choix={[...new Set([...HUILES_ESSENTIELLES.map((h) => h.nom), ...reglages.huilesEssentiellesConnues])]} choisis={s.huilesEssentielles}
                    surChangement={(l) => maj({ huilesEssentielles: l })} texteAjout="+ Autre HE" />
                  {avertissementsHE(s.huilesEssentielles).map((t) => <p key={t} className="alerte jaune">⚠️ {t}</p>)}
                </>
              )}
            </section>
            <section className="carte">
              <h2>Huiles et produits</h2>
              <p className="info">Note chaque produit utilisé (pour retracer une réaction).</p>
              <Puces choix={reglages.produitsConnus} choisis={s.produits} surChangement={(l) => maj({ produits: l })} texteAjout="+ Produit" />
            </section>
          </>
        )}

        {etape === 3 && <ApercuDescription s={s} />}

        {etape === 4 && (
          <>
            <section className="carte">
              <h2>Après la séance</h2>
              <Echelle libelle="Stress après" valeur={s.apres.stress} surChangement={(v) => majDans('apres', { stress: v })} />
              <Echelle libelle="Inconfort après" valeur={s.apres.inconfort} surChangement={(v) => majDans('apres', { inconfort: v })} />
              <Champ libelle="Tes constatations (ex. contractures, congestion tissulaire)" multiligne valeur={s.constatations} surChangement={(v) => maj({ constatations: v })} />
              <Champ libelle="Commentaire du client" valeur={s.commentaireClient} surChangement={(v) => maj({ commentaireClient: v })} />
              {(s.analyse?.tests?.pac || s.analyse?.tests?.specifiques || s.analyse?.observation?.alignement) && (
                <Champ libelle="Retest après le soin (mêmes tests et observations)" multiligne valeur={s.apres.retest} surChangement={(v) => majDans('apres', { retest: v })} />
              )}
            </section>
            <section className="carte">
              <h2>Conseils donnés</h2>
              <Puces choix={[...CONSEILS, ...reglages.conseilsPerso]} choisis={s.conseils} surChangement={(l) => maj({ conseils: l })} surAjoutChoix={(v) => ajouterAListe('conseilsPerso', v)} />
            </section>
            <section className="carte">
              <h2>Prochain rendez-vous</h2>
              <Champ libelle="Quand?" placeholder="ex. dans 7 jours" valeur={s.prochainRdv.quand} surChangement={(v) => majDans('prochainRdv', { quand: v })} />
              <Champ libelle="Pour travailler quoi?" valeur={s.prochainRdv.quoi} surChangement={(v) => majDans('prochainRdv', { quoi: v })} />
              <div className="champ">
                Référence à un autre professionnel?
                <div className="puces">
                  <button className={'puce' + (!s.reference.vers ? ' choisie' : '')} onClick={() => majDans('reference', { vers: null })}>Aucune</button>
                  {REFERENCES_PRO.map((r) => (
                    <button key={r} className={'puce' + (s.reference.vers === r ? ' choisie' : '')} onClick={() => majDans('reference', { vers: r })}>{r}</button>
                  ))}
                </div>
              </div>
              {s.reference.vers && <Champ libelle="Pourquoi?" valeur={s.reference.raison} surChangement={(v) => majDans('reference', { raison: v })} />}
            </section>
            <section className="carte">
              <h2>💬 À se rappeler</h2>
              <p className="info">Ce que le client t'a raconté (voyage, famille, projets), pour lui en reparler la prochaine fois. Reste respectueux : ça fait partie de son dossier.</p>
              <Champ libelle="" multiligne valeur={s.aSeRappeler} surChangement={(v) => maj({ aSeRappeler: v })} placeholder="ex. Part en voyage au Portugal le 15 décembre" />
            </section>
          </>
        )}

        {etape === 5 && <ApercuDescription s={s} />}
        {etape === 5 && (
          <section className="carte carte-ia">
            <h2>✨ Note rédigée par l'IA</h2>
            <p className="info">À partir de ta dictée et de tes cases cochées. Aucun nom n'est envoyé : seulement le code {client.code}, l'âge et le contenu clinique. Tu relis et tu corriges avant de valider.</p>
            <button className="gros-bouton principal" disabled={ia.etat === 'en-cours'} onClick={rediger}>
              {ia.etat === 'en-cours' ? 'Rédaction…' : s.noteIA ? '✨ Rédiger à nouveau' : "✨ Rédiger avec l'IA"}
            </button>
            <CoutEstime tache="note" />
            {ia.message && <p className={ia.etat === 'erreur' ? 'message' : 'cout-ia'}>{ia.message}</p>}
            {ia.question && <p className="alerte jaune">❓ {ia.question}</p>}
            {ia.reference && <p className="alerte orange">↪️ Référence suggérée : {ia.reference}</p>}
            {ia.rappel && (
              <div className="question">
                <p>💬 À se rappeler (trouvé dans ta dictée) : <em>{ia.rappel}</em></p>
                <button className="gros-bouton secondaire petit" onClick={() => { maj({ aSeRappeler: [s.aSeRappeler, ia.rappel].filter(Boolean).join(' · ') }); setIa({ ...ia, rappel: '' }) }}>Ajouter à « À se rappeler »</button>
              </div>
            )}
            {s.noteIA && (
              <>
                <label className="champ">
                  Note complète (modifiable)
                  <textarea rows={12} value={s.noteIA.structuree} onChange={(e) => maj({ noteIA: { ...s.noteIA, structuree: e.target.value } })} />
                </label>
                <label className="champ">
                  Note abrégée (abréviations AMS, va dans le PDF)
                  <textarea rows={5} value={s.noteIA.abregee} onChange={(e) => maj({ noteIA: { ...s.noteIA, abregee: e.target.value } })} />
                </label>
              </>
            )}
          </section>
        )}
        {etape === 5 && (
          <section className="carte">
            <h2>On vérifie</h2>
            <dl className="resume">
              <dt>Date</dt><dd>{s.date}</dd>
              <dt>Raison</dt><dd>{s.raison || '—'}</dd>
              <dt>Durée</dt><dd>{s.duree} min</dd>
              <dt>Stress</dt><dd>{s.avant.stress ?? '—'} → {s.apres.stress ?? '—'} /10</dd>
              <dt>Inconfort</dt><dd>{s.avant.inconfort ?? '—'} → {s.apres.inconfort ?? '—'} /10</dd>
              <dt>Conseils</dt><dd>{s.conseils.join(', ') || '—'}</dd>
              <dt>Prochain RDV</dt><dd>{[s.prochainRdv.quand, s.prochainRdv.quoi].filter(Boolean).join(' — ') || '—'}</dd>
              {s.reference.vers && <><dt>Référence</dt><dd>{s.reference.vers}{s.reference.raison && ` — ${s.reference.raison}`}</dd></>}
              <dt>Dictée</dt><dd>{s.dictee.trim() ? `${s.dictee.trim().split(/\s+/).length} mots` : '—'}</dd>
            </dl>
            {manque.length > 0
              ? <p className="alerte orange">Pour valider, il manque : {manque.join(', ')}.</p>
              : <p className="info succes">✅ Tous les éléments obligatoires du RMPQ sont là.</p>}
            {correction && (
              <Champ libelle="Pourquoi tu corriges? (gardé dans l'historique)" valeur={raisonCorrection} surChangement={setRaisonCorrection} />
            )}
            <p className="info">Une note validée est datée et verrouillée. Une correction restera possible, avec l'historique.</p>
          </section>
        )}

        <p className="message" role="alert">{erreur}</p>

        <div className="navigation">
          {etape > 1 && <button className="gros-bouton secondaire" onClick={() => allerA(etape - 1)}>← Retour</button>}
          {etape < 5 && <button className="gros-bouton principal" onClick={() => allerA(etape + 1)}>Suivant →</button>}
        </div>
        {etape < 5 && initial?.statut !== 'validee' && (
          <button className="gros-bouton secondaire" disabled={occupe} onClick={() => enregistrer(false, etape)}>💾 Finir plus tard (brouillon)</button>
        )}
        {etape === 5 && (
          <div className="navigation">
            {initial?.statut !== 'validee' && <button className="gros-bouton secondaire" disabled={occupe} onClick={() => enregistrer(false)}>Garder en brouillon</button>}
            <button className="gros-bouton principal" disabled={occupe} onClick={() => enregistrer(true)}>{occupe ? 'Un instant…' : '✅ Valider la note'}</button>
          </div>
        )}
      </main>
    </div>
  )
}
