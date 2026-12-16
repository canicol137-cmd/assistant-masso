// 🧾 Déclaration TPS/TVQ du trimestre, pas à pas (méthode régulière — à confirmer).
// 1 Trimestre · 2 Revenus · 3 Clinique · 4 Dépenses · 5 À recopier
import { useEffect, useMemo, useState } from 'react'
import { listerRevenus } from '../donnees/revenus.js'
import { listerDepenses } from '../donnees/depenses.js'
import { METHODE, calculerTrimestre, listerDeclarations, marquerDejaProduite, marquerProduite, trimestreDe, trimestresTermines } from '../donnees/taxes.js'
import { aujourdhui, dateLisible, enCents, enDollars, versChamp } from '../outils/argent.js'

const NOMS = ['Trimestre', 'Revenus', 'Clinique', 'Dépenses', 'À recopier']

function Ligne({ libelle, valeur, fort }) {
  return <><dt>{libelle}</dt><dd>{fort ? <strong>{valeur}</strong> : valeur}</dd></>
}

export default function AssistantTaxes({ ecran = {}, surRetour, naviguer }) {
  const [revenus, setRevenus] = useState(null)
  const [depenses, setDepenses] = useState(null)
  const [declarations, setDeclarations] = useState([])
  // L'étape et le trimestre sont gardés dans l'écran : en revenant d'un ajout de revenu, on reprend au même endroit
  const [etape, setEtapeEtat] = useState(ecran.etape ?? 1)
  const setEtape = (n) => { ecran.etape = n; setEtapeEtat(n) }
  // Le trimestre EN COURS (pour suivre où tu en es) + les trimestres terminés
  const enCours = useMemo(() => trimestreDe(aujourdhui()), [])
  const trimestres = useMemo(() => [enCours, ...trimestresTermines(aujourdhui())], [enCours])
  const [idTrimestre, setIdTrimestreEtat] = useState(ecran.idTrimestre ?? null)
  const setIdTrimestre = (id) => { ecran.idTrimestre = id; setIdTrimestreEtat(id) }
  const [rapport, setRapport] = useState({ frais: '', tps: '', tvq: '' }) // rapport trimestriel de la clinique
  const [fini, setFini] = useState(false)

  useEffect(() => {
    listerRevenus().then(setRevenus)
    listerDepenses().then(setDepenses)
    listerDeclarations().then((d) => {
      setDeclarations(d)
      const faites = new Set(d.map((x) => x.trimestre))
      if (!ecran.idTrimestre) setIdTrimestre((trimestres.filter((t) => t.id !== enCours.id && !faites.has(t.id)).at(-1) ?? trimestres[0])?.id ?? null)
    })
  }, [trimestres])

  const t = trimestres.find((x) => x.id === idTrimestre)
  const rapportCents = rapport.tps !== '' || rapport.tvq !== ''
    ? { fraisCents: enCents(rapport.frais) ?? 0, tpsCents: enCents(rapport.tps) ?? 0, tvqCents: enCents(rapport.tvq) ?? 0 }
    : null
  const c = t && revenus && depenses ? calculerTrimestre(t, revenus, depenses, rapportCents) : null
  const dejaFaite = declarations.find((d) => d.trimestre === idTrimestre)

  async function produite() {
    await marquerProduite(t, c, rapportCents)
    setFini(true)
  }

  if (!trimestres.length) {
    return (
      <div className="page">
        <header className="barre-haut"><button className="bouton-retour" onClick={surRetour}>← Retour</button><span className="titre-page">TPS/TVQ</span></header>
        <main className="contenu"><p className="info centre">Aucun trimestre terminé pour l'instant.</p></main>
      </div>
    )
  }
  if (!c) return <p className="info centre">Chargement…</p>

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Retour</button>
        <span className="titre-page">Déclaration TPS/TVQ</span>
      </header>

      <div className="progression" aria-label={`Étape ${etape} sur 5`}>
        {NOMS.map((nom, i) => (
          <div key={nom} className={'pas' + (i + 1 <= etape ? ' fait' : '')}><span className="trait" /><span className="nom-pas">{nom}</span></div>
        ))}
      </div>

      <main className="contenu pile-cartes">
        {etape === 1 && (
          <section className="carte">
            <h2>1. Quel trimestre?</h2>
            <div className="liste-choix">
              {trimestres.map((x) => {
                const faite = declarations.find((d) => d.trimestre === x.id)
                return (
                  <button key={x.id} className={'gros-bouton ' + (x.id === idTrimestre ? 'principal' : 'secondaire')} onClick={() => setIdTrimestre(x.id)}>
                    {x.nom} {x.id === enCours.id ? '· en cours' : faite ? '✅' : `· avant le ${dateLisible(x.echeance)}`}
                  </button>
                )
              })}
            </div>
            <p className="info">Date limite affichée : un mois après la fin du trimestre (vérifie-la dans ton dossier en ligne de Revenu Québec).</p>
            {dejaFaite && <p className="alerte jaune">Déjà produite{dejaFaite.montants ? ` : total remis ${enDollars(dejaFaite.montants.totalCents)}` : " (avant l'app)"}. Tu peux quand même revoir les chiffres.</p>}
            {t.id === enCours.id && <p className="info">Trimestre en cours : tu vois où tu en es. La déclaration se fera après le {dateLisible(t.fin)}.</p>}
            {!dejaFaite && t.id !== enCours.id && (
              <button className="lien centre" onClick={async () => { await marquerDejaProduite(t); setDeclarations(await listerDeclarations()) }}>
                Je l'ai déjà produite (avant l'app ou ailleurs)
              </button>
            )}
          </section>
        )}

        {etape === 2 && (
          <section className="carte">
            <h2>2. Tes revenus ({t.nom})</h2>
            <dl className="resume">
              <Ligne libelle="Revenus inscrits" valeur={`${c.nbRevenus} (${c.nbClients} clients)`} />
              <Ligne libelle="Ventes avant taxes" valeur={enDollars(c.ventesCents)} />
              <Ligne libelle="TPS perçue" valeur={enDollars(c.tpsPercueCents)} />
              <Ligne libelle="TVQ perçue" valeur={enDollars(c.tvqPercueCents)} />
            </dl>
            {c.nbRevenus === 0 && <p className="alerte jaune">Aucun revenu dans ce trimestre. Est-ce normal?</p>}
            <p className="info">Il manque un virement? Ajoute-le avant de continuer.</p>
            <button className="lien" onClick={() => naviguer({ nom: 'revenu', dateParDefaut: t.fin, retourApres: true })}>+ Ajouter un revenu de ce trimestre</button>
          </section>
        )}

        {etape === 3 && (
          <section className="carte">
            <h2>3. Les frais de location de la clinique</h2>
            <p className="info">Les taxes payées sur la location te reviennent (CTI/RTI). Calcul de l'app à partir de tes virements :</p>
            <dl className="resume">
              <Ligne libelle="Frais avant taxes" valeur={enDollars(c.cliniqueApp.fraisCents)} />
              <Ligne libelle="TPS payée" valeur={enDollars(c.cliniqueApp.tpsCents)} />
              <Ligne libelle="TVQ payée" valeur={enDollars(c.cliniqueApp.tvqCents)} />
            </dl>
            <p className="sous-titre-carte">Tu as le rapport trimestriel de la clinique? (facultatif)</p>
            <p className="info">Entre ses totaux : ce sont eux qui seront utilisés.</p>
            <div className="navigation">
              <label className="champ">Frais<input inputMode="decimal" placeholder={versChamp(c.cliniqueApp.fraisCents)} value={rapport.frais} onChange={(e) => setRapport({ ...rapport, frais: e.target.value })} /></label>
              <label className="champ">TPS<input inputMode="decimal" placeholder={versChamp(c.cliniqueApp.tpsCents)} value={rapport.tps} onChange={(e) => setRapport({ ...rapport, tps: e.target.value })} /></label>
              <label className="champ">TVQ<input inputMode="decimal" placeholder={versChamp(c.cliniqueApp.tvqCents)} value={rapport.tvq} onChange={(e) => setRapport({ ...rapport, tvq: e.target.value })} /></label>
            </div>
            {rapportCents && (Math.abs(rapportCents.tpsCents - c.cliniqueApp.tpsCents) > 100 || Math.abs(rapportCents.tvqCents - c.cliniqueApp.tvqCents) > 100) && (
              <p className="alerte jaune">⚠️ Écart de plus de 1 $ avec tes virements : un revenu est peut-être manquant ou en trop.</p>
            )}
          </section>
        )}

        {etape === 4 && (
          <section className="carte">
            <h2>4. Tes dépenses</h2>
            <dl className="resume">
              <Ligne libelle="Dépenses inscrites" valeur={c.nbDepenses} />
              <Ligne libelle="TPS payée (CTI)" valeur={enDollars(c.ctiDepensesCents)} />
              <Ligne libelle="TVQ payée (RTI)" valeur={enDollars(c.rtiDepensesCents)} />
            </dl>
            {c.recusManquants > 0 && <p className="alerte jaune">📷 {c.recusManquants} dépense{c.recusManquants > 1 ? 's' : ''} sans photo du reçu : garde tes reçus (6 ans).</p>}
            <p className="info">Il manque un achat? Ajoute-le avant de continuer.</p>
            <button className="lien" onClick={() => naviguer({ nom: 'depense', dateParDefaut: t.fin, retourApres: true })}>+ Ajouter une dépense de ce trimestre</button>
          </section>
        )}

        {etape === 5 && (
          <>
            <section className="carte">
              <h2>5. À recopier dans ta déclaration</h2>
              <p className="info">{t.nom} · méthode {METHODE} · avant le {dateLisible(t.echeance)}</p>
              <p className="sous-titre-carte">TPS</p>
              <dl className="resume">
                <Ligne libelle="Ventes et autres revenus" valeur={enDollars(c.ventesCents)} />
                <Ligne libelle="TPS perçue" valeur={enDollars(c.tpsPercueCents)} />
                <Ligne libelle="CTI (TPS payée)" valeur={enDollars(c.ctiCents)} />
                <Ligne libelle="TPS nette" valeur={enDollars(c.tpsNetteCents)} fort />
              </dl>
              <p className="sous-titre-carte">TVQ</p>
              <dl className="resume">
                <Ligne libelle="Ventes et autres revenus" valeur={enDollars(c.ventesCents)} />
                <Ligne libelle="TVQ perçue" valeur={enDollars(c.tvqPercueCents)} />
                <Ligne libelle="RTI (TVQ payée)" valeur={enDollars(c.rtiCents)} />
                <Ligne libelle="TVQ nette" valeur={enDollars(c.tvqNetteCents)} fort />
              </dl>
              <p className="gros-chiffre">{c.totalCents >= 0 ? `À payer : ${enDollars(c.totalCents)}` : `Remboursement : ${enDollars(-c.totalCents)}`}</p>
              <p className="info">Frais de clinique : {c.sourceClinique}. Mis de côté par l'app pour les taxes : {enDollars(c.misDeCoteTaxesCents)}.</p>
              <p className="alerte jaune">Méthode {METHODE} : vérifie dans ton dossier Revenu Québec que tu n'as pas choisi la méthode rapide (les calculs seraient différents).</p>
            </section>
            {t.id === enCours.id ? (
              <p className="info">Trimestre en cours : ces montants vont encore changer.</p>
            ) : fini || dejaFaite ? (
              <p className="cout-ia">✅ Déclaration notée comme produite.</p>
            ) : (
              <button className="gros-bouton principal" onClick={produite}>✅ J'ai produit ma déclaration</button>
            )}
          </>
        )}

        <div className="navigation">
          {etape > 1 && <button className="gros-bouton secondaire" onClick={() => setEtape(etape - 1)}>← Retour</button>}
          {etape < 5 && <button className="gros-bouton principal" onClick={() => setEtape(etape + 1)}>Suivant →</button>}
          {etape === 5 && (fini || dejaFaite) && <button className="gros-bouton principal" onClick={surRetour}>Terminer</button>}
        </div>
      </main>
    </div>
  )
}
