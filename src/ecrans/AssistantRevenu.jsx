// Assistant « + Revenu » :
//  Clinique : 1. Source  2. Rendez-vous  3. Virement reçu  4. Vérifier  → mise de côté
//  Ailleurs : 1. Source  2. Montant      3. Vérifier                    → mise de côté
// Après l'enregistrement : deux virements, un à la fois (PPPP) :
//  ① compte d'entreprise → compte perso, puis ② compte perso → « Taxes et impôts masso ».
// Sert aussi à CORRIGER un revenu (props « id » et « initial »).
import { useEffect, useMemo, useState } from 'react'
import { ajouterRevenu, corrigerRevenu, modifierRevenu } from '../donnees/revenus.js'
import { enregistrerReglages, lireReglages } from '../donnees/reglages.js'
import { calculerMiseDeCote, calculerRepartition, calculerRevenuAutre, calculerRevenuClinique } from '../outils/calculs.js'
import { aujourdhui, enCents, enDollars, versChamp } from '../outils/argent.js'

export default function AssistantRevenu({ id, initial, dateParDefaut, surTermine, surQuitter }) {
  const correction = Boolean(id)
  const [reglages, setReglages] = useState(null)
  const [etape, setEtape] = useState(initial ? 2 : 1)
  const [source, setSource] = useState(initial?.source ?? null) // 'clinique' | 'autre'
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [enregistre, setEnregistre] = useState(null) // { id, contenu } après l'enregistrement
  // Virement à faire après l'enregistrement : 1 = entreprise → perso, 2 = perso → « Taxes et impôts masso »
  const [pasVirement, setPasVirement] = useState(initial?.virementPersoFait || initial?.miseDeCoteFaite ? 2 : 1)

  // Clinique : lignes de rendez-vous (tarif + nombre)
  const [lignes, setLignes] = useState(initial?.lignes?.map((l) => ({ tarif: versChamp(l.tarifCents), nombre: l.nombre })) ?? null)
  const [montantRecu, setMontantRecu] = useState(initial?.source === 'clinique' ? versChamp(initial.montantRecuCents) : '')
  // Ailleurs
  const [montant, setMontant] = useState(initial?.source === 'autre' ? versChamp(initial.honorairesCents) : '')
  const [lieu, setLieu] = useState(initial?.lieu ?? '')
  const [nbClientsAutre, setNbClientsAutre] = useState(initial?.source === 'autre' ? initial.nbClients : 1)
  const [avecTaxes, setAvecTaxes] = useState(initial?.source === 'autre' ? initial.tpsCents > 0 : true)
  // Commun
  const [date, setDate] = useState(initial?.date ?? dateParDefaut ?? aujourdhui())
  const [note, setNote] = useState(initial?.note ?? '')
  const [raison, setRaison] = useState('')
  const [pctImpot, setPctImpot] = useState('')

  useEffect(() => {
    lireReglages().then((r) => {
      setReglages(r)
      setLignes((l) => l ?? [{ tarif: versChamp(r.tarifCents), nombre: 1 }])
      setPctImpot(r.pctImpot == null ? '' : String(r.pctImpot))
    })
  }, [])

  // ---- Calcul en direct ----
  const calcul = useMemo(() => {
    if (!reglages || !source) return null
    if (source === 'clinique') {
      const ok = lignes?.map((l) => ({ tarifCents: enCents(l.tarif), nombre: l.nombre }))
      if (!ok || ok.some((l) => !l.tarifCents)) return null
      return calculerRevenuClinique(ok.filter((l) => l.nombre > 0), reglages.pctFraisClinique)
    }
    const m = enCents(montant)
    return m ? { ...calculerRevenuAutre(m, avecTaxes), nbClients: nbClientsAutre } : null
  }, [reglages, source, lignes, montant, avecTaxes, nbClientsAutre])

  const recuCents = source === 'clinique' ? enCents(montantRecu) : calcul?.honorairesCents
  const ecartCents = calcul && recuCents != null ? recuCents - calcul.netAttenduCents : null
  const pctImpotNombre = pctImpot.trim() === '' ? null : Number(pctImpot.replace(',', '.'))
  const pctImpotValide = pctImpotNombre !== null && !Number.isNaN(pctImpotNombre) && pctImpotNombre >= 0 && pctImpotNombre <= 100
  const miseDeCote = calcul ? calculerMiseDeCote(calcul, pctImpotNombre) : null
  const repartition = miseDeCote && recuCents != null ? calculerRepartition(recuCents, miseDeCote, reglages?.pctReserveEntreprise) : null

  const noms = source === 'autre' ? ['Source', 'Montant', 'Vérifier'] : ['Source', 'Rendez-vous', 'Virement', 'Vérifier']
  const derniere = noms.length

  function choisirSource(s) {
    setSource(s)
    setErreur('')
    setEtape(2)
  }

  function changerLigne(i, champs) {
    setLignes((ls) => ls.map((l, j) => (j === i ? { ...l, ...champs } : l)))
  }

  function verifierEtape(n) {
    if (n === 2 && source === 'clinique') {
      if (lignes.some((l) => !enCents(l.tarif))) return 'Vérifie le tarif.'
      if (!calcul || calcul.nbClients === 0) return 'Indique au moins un rendez-vous.'
    }
    if (n === 2 && source === 'autre') {
      if (!enCents(montant)) return 'Entre le montant encaissé.'
      if (!date) return 'Choisis la date.'
    }
    if (n === 3 && source === 'clinique') {
      if (enCents(montantRecu) === null) return 'Entre le montant du virement reçu.'
      if (!date) return 'Choisis la date du virement.'
    }
    if (n === derniere && !pctImpotValide) return 'Choisis le % à mettre de côté pour l\'impôt.'
    return ''
  }

  function suivant() {
    const p = verifierEtape(etape)
    if (p) return setErreur(p)
    setErreur('')
    setEtape(etape + 1)
  }

  async function enregistrer() {
    for (let n = 2; n <= derniere; n++) {
      const p = verifierEtape(n)
      if (p) {
        setEtape(n)
        return setErreur(p)
      }
    }
    setOccupe(true)
    try {
      if (pctImpotNombre !== reglages.pctImpot) await enregistrerReglages({ pctImpot: pctImpotNombre })
      const contenu = {
        date,
        source,
        lieu: source === 'autre' ? lieu.trim() : 'Clinique',
        lignes: source === 'clinique' ? lignes.filter((l) => l.nombre > 0).map((l) => ({ tarifCents: enCents(l.tarif), nombre: l.nombre })) : null,
        pctFraisClinique: source === 'clinique' ? reglages.pctFraisClinique : 0,
        ...calcul,
        montantRecuCents: recuCents,
        ecartCents,
        miseDeCote,
        repartition,
        virementPersoFait: initial?.virementPersoFait ?? initial?.miseDeCoteFaite ?? false,
        miseDeCoteFaite: initial?.miseDeCoteFaite ?? false,
        note: note.trim(),
        statut: initial?.statut ?? 'actif',
      }
      let idFinal = id
      if (correction) await corrigerRevenu(id, contenu, raison.trim())
      else idFinal = await ajouterRevenu(contenu)
      setEnregistre({ id: idFinal, contenu })
    } catch (e) {
      setErreur("Oups, l'enregistrement n'a pas marché : " + e.message)
    }
    setOccupe(false)
  }

  async function virementPersoFait() {
    const contenu = { ...enregistre.contenu, virementPersoFait: true }
    await modifierRevenu(enregistre.id, enregistre.contenu, { virementPersoFait: true })
    setEnregistre({ ...enregistre, contenu })
    setPasVirement(2)
  }

  async function miseDeCoteFaite() {
    await modifierRevenu(enregistre.id, enregistre.contenu, { virementPersoFait: true, miseDeCoteFaite: true })
    surTermine()
  }

  // ---- Écrans finaux : les deux virements, un à la fois ----
  if (enregistre) {
    const c = enregistre.contenu
    const rep = c.repartition
    return (
      <div className="page">
        <main className="contenu">
          {pasVirement === 1 && rep ? (
            <section className="carte-pas">
              <p className="etiquette">— Virement 1 sur 2 —</p>
              <p className="grand-emoji" aria-hidden="true">🏢</p>
              <h2>Vire {enDollars(rep.versPersoCents)}</h2>
              <p>de ton compte d'entreprise vers ton compte perso</p>
              <dl className="resume petit">
                <dt>Virement reçu</dt><dd>{enDollars(c.montantRecuCents)}</dd>
                <dt>Réserve d'entreprise ({rep.pctReserve} %), reste dans le compte d'entreprise</dt><dd>{enDollars(rep.reserveCents)}</dd>
              </dl>
              <button className="gros-bouton principal" onClick={virementPersoFait}>✅ C'est fait</button>
              <button className="gros-bouton secondaire" onClick={surTermine}>Plus tard (je te le rappellerai)</button>
            </section>
          ) : (
            <section className="carte-pas">
              <p className="etiquette">— Virement 2 sur 2 —</p>
              <p className="grand-emoji" aria-hidden="true">🏦</p>
              <h2>Vire {enDollars(c.miseDeCote.totalCents)}</h2>
              <p>de ton compte perso vers « Taxes et impôts masso »</p>
              <dl className="resume petit">
                <dt>Taxes à remettre</dt><dd>{enDollars(c.miseDeCote.taxesCents)}</dd>
                <dt>Impôt, RRQ, RQAP ({c.miseDeCote.pctImpot} %)</dt><dd>{enDollars(c.miseDeCote.impotCents)}</dd>
                {rep && <><dt>Ton salaire (reste dans ton compte perso)</dt><dd>{enDollars(rep.salaireCents)}</dd></>}
              </dl>
              {c.miseDeCoteFaite ? (
                <button className="gros-bouton principal" onClick={surTermine}>Terminé</button>
              ) : (
                <>
                  <button className="gros-bouton principal" onClick={miseDeCoteFaite}>✅ C'est fait</button>
                  <button className="gros-bouton secondaire" onClick={surTermine}>Plus tard (je te le rappellerai)</button>
                </>
              )}
            </section>
          )}
        </main>
      </div>
    )
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surQuitter}>← Annuler</button>
        <span className="titre-page">{correction ? 'Corriger le revenu' : 'Nouveau revenu'}</span>
      </header>

      <div className="progression" aria-label={`Étape ${etape} sur ${derniere}`}>
        {noms.map((nom, i) => (
          <div key={nom} className={'pas' + (i + 1 <= etape ? ' fait' : '')}>
            <span className="trait" />
            <span className="nom-pas">{nom}</span>
          </div>
        ))}
      </div>

      <main className="contenu">
        {etape === 1 && (
          <section className="carte">
            <h2>D'où vient ce revenu?</h2>
            <button className="gros-bouton principal" onClick={() => choisirSource('clinique')}>🏥 Virement de la clinique</button>
            <button className="gros-bouton secondaire" onClick={() => choisirSource('autre')}>📍 Ailleurs (ex. Thetford)</button>
          </section>
        )}

        {etape === 2 && source === 'clinique' && lignes && (
          <section className="carte">
            <h2>Combien de rendez-vous?</h2>
            <p className="info">Ceux que ce virement paie (regarde Medexa ou ton agenda).</p>
            {lignes.map((l, i) => (
              <div key={i} className="ligne-rdv">
                <div className="compteur">
                  <button aria-label="Un de moins" onClick={() => changerLigne(i, { nombre: Math.max(0, l.nombre - 1) })}>−</button>
                  <span className="nombre">{l.nombre}</span>
                  <button aria-label="Un de plus" onClick={() => changerLigne(i, { nombre: l.nombre + 1 })}>+</button>
                </div>
                <label className="champ tarif">
                  à (taxes incl.)
                  <input inputMode="decimal" value={l.tarif} onChange={(e) => changerLigne(i, { tarif: e.target.value })} />
                </label>
              </div>
            ))}
            <button className="lien" onClick={() => setLignes([...lignes, { tarif: '', nombre: 1 }])}>+ Un autre tarif (ex. 90 min)</button>
            {calcul && (
              <dl className="resume petit">
                <dt>Honoraires</dt><dd>{enDollars(calcul.honorairesCents)}</dd>
                <dt>Frais clinique ({reglages.pctFraisClinique} % + taxes)</dt><dd>− {enDollars(calcul.fraisCents + calcul.tpsFraisCents + calcul.tvqFraisCents)}</dd>
                <dt>Virement attendu</dt><dd>{enDollars(calcul.netAttenduCents)}</dd>
              </dl>
            )}
          </section>
        )}

        {etape === 2 && source === 'autre' && (
          <section className="carte">
            <h2>Combien as-tu encaissé?</h2>
            <label className="champ">
              Total encaissé
              <input className="gros-champ" inputMode="decimal" placeholder="0,00" value={montant} onChange={(e) => setMontant(e.target.value)} />
            </label>
            <label className="case">
              <input type="checkbox" checked={avecTaxes} onChange={(e) => setAvecTaxes(e.target.checked)} />
              Ce montant inclut la TPS et la TVQ
            </label>
            <label className="champ">
              Où?
              <input placeholder="ex. Thetford Mines" value={lieu} onChange={(e) => setLieu(e.target.value)} />
            </label>
            <div className="champ">
              Nombre de clients
              <div className="compteur">
                <button aria-label="Un de moins" onClick={() => setNbClientsAutre(Math.max(0, nbClientsAutre - 1))}>−</button>
                <span className="nombre">{nbClientsAutre}</span>
                <button aria-label="Un de plus" onClick={() => setNbClientsAutre(nbClientsAutre + 1)}>+</button>
              </div>
            </div>
            <label className="champ">
              Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <p className="info">💡 La location de la salle se note comme une dépense (catégorie « Location de salle »).</p>
          </section>
        )}

        {etape === 3 && source === 'clinique' && calcul && (
          <section className="carte">
            <h2>Le virement reçu</h2>
            <label className="champ">
              Montant arrivé dans ton compte d'entreprise
              <input className="gros-champ" inputMode="decimal" placeholder={versChamp(calcul.netAttenduCents)} value={montantRecu}
                onChange={(e) => setMontantRecu(e.target.value)} />
            </label>
            <button className="lien" onClick={() => setMontantRecu(versChamp(calcul.netAttenduCents))}>
              C'est exactement {enDollars(calcul.netAttenduCents)}
            </button>
            <label className="champ">
              Date du virement
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            {ecartCents !== null && enCents(montantRecu) !== null && (
              ecartCents === 0
                ? <p className="info succes">✅ Ça balance avec tes {calcul.nbClients} rendez-vous.</p>
                : <p className="info alerte">
                    {Math.abs(ecartCents) <= 100 ? 'Petit écart' : '⚠️ Écart'} de {enDollars(Math.abs(ecartCents))} ({ecartCents > 0 ? 'reçu de plus' : 'reçu de moins'}).
                    {Math.abs(ecartCents) <= 100 ? ' Probablement un arrondi.' : ' Vérifie le nombre de rendez-vous, ou demande le détail à la clinique.'}
                  </p>
            )}
          </section>
        )}

        {etape === derniere && calcul && (
          <section className="carte">
            <h2>On vérifie</h2>
            <dl className="resume">
              <dt>Source</dt><dd>{source === 'clinique' ? '🏥 Clinique' : `📍 ${lieu || 'Ailleurs'}`}</dd>
              <dt>Date</dt><dd>{date}</dd>
              <dt>Clients</dt><dd>{calcul.nbClients}</dd>
              <dt>Honoraires</dt><dd>{enDollars(calcul.honorairesCents)}</dd>
              <dt>TPS / TVQ perçues</dt><dd>{enDollars(calcul.tpsCents)} / {enDollars(calcul.tvqCents)}</dd>
              {source === 'clinique' && <><dt>Frais de location</dt><dd>{enDollars(calcul.fraisCents)} + taxes {enDollars(calcul.tpsFraisCents + calcul.tvqFraisCents)}</dd></>}
              <dt>Reçu</dt><dd>{enDollars(recuCents)}</dd>
            </dl>
            <label className="champ">
              % à mettre de côté pour l'impôt, la RRQ et le RQAP
              <input inputMode="decimal" placeholder="%" value={pctImpot} onChange={(e) => setPctImpot(e.target.value)} />
            </label>
            {reglages?.pctImpot == null && (
              <p className="info">Première fois : choisis un % prudent (mieux vaut trop que pas assez). Il sera gardé pour les prochaines fois et modifiable dans ⚙️ Réglages. Un comptable peut t'aider à l'ajuster.</p>
            )}
            <label className="champ">
              Note (facultatif)
              <input value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            {correction && (
              <label className="champ">
                Pourquoi tu corriges? (gardé dans l'historique)
                <input placeholder="ex. oublié un rendez-vous" value={raison} onChange={(e) => setRaison(e.target.value)} />
              </label>
            )}
          </section>
        )}

        <p className="message" role="alert">{erreur}</p>

        {etape > 1 && (
          <div className="navigation">
            <button className="gros-bouton secondaire" onClick={() => { setErreur(''); setEtape(etape - 1) }}>← Retour</button>
            {etape < derniere
              ? <button className="gros-bouton principal" onClick={suivant}>Suivant →</button>
              : <button className="gros-bouton principal" disabled={occupe} onClick={enregistrer}>{occupe ? 'Enregistrement…' : '✅ Enregistrer'}</button>}
          </div>
        )}
      </main>
    </div>
  )
}
