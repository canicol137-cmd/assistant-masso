// Détail d'un revenu : calcul complet, les 2 virements, corriger, annuler, historique.
import { Fragment, useEffect, useState } from 'react'
import { historiqueRevenu, modifierRevenu } from '../donnees/revenus.js'
import { lireReglages } from '../donnees/reglages.js'
import { calculerRepartition } from '../outils/calculs.js'
import { dateLisible, enDollars } from '../outils/argent.js'

export default function DetailRevenu({ id, surCorriger, surRetour }) {
  const [versions, setVersions] = useState(null)
  const [pctReserve, setPctReserve] = useState(null) // pour les revenus enregistrés avant la répartition

  const charger = () => historiqueRevenu(id).then(setVersions)
  useEffect(() => {
    charger()
    lireReglages().then((rg) => setPctReserve(rg.pctReserveEntreprise))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (!versions) return <p className="info centre">Chargement…</p>
  const r = versions.at(-1).contenu
  const annule = r.statut === 'annule'
  const rep = r.repartition ?? (pctReserve !== null ? calculerRepartition(r.montantRecuCents, r.miseDeCote, pctReserve) : null)
  const persoFait = r.virementPersoFait || r.miseDeCoteFaite

  async function changer(changements, raison) {
    await modifierRevenu(id, r, changements, raison)
    charger()
  }
  async function basculerStatut() {
    if (annule) return changer({ statut: 'actif' }, 'Rétabli')
    const raison = window.prompt("Pourquoi annuler ce revenu? (il restera dans l'historique)")
    if (raison !== null) changer({ statut: 'annule' }, raison)
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Retour</button>
        <span className="titre-page">Revenu</span>
      </header>

      <main className="contenu pile-cartes">
        <section className={'carte' + (annule ? ' annulee' : '')}>
          {annule && <p className="badge">Annulé</p>}
          <p className="gros-chiffre">{enDollars(r.montantRecuCents)}</p>
          <p className="info centre">{r.source === 'clinique' ? '🏥 Virement de la clinique' : `📍 ${r.lieu || 'Ailleurs'}`} · {dateLisible(r.date)}</p>
          <dl className="resume">
            <dt>Clients</dt><dd>{r.nbClients}</dd>
            {r.lignes?.map((l, i) => <Fragment key={i}><dt>Rendez-vous</dt><dd>{l.nombre} × {enDollars(l.tarifCents)}</dd></Fragment>)}
            <dt>Honoraires (TP-80 l. 110)</dt><dd>{enDollars(r.honorairesCents)}</dd>
            <dt>Avant taxes</dt><dd>{enDollars(r.avantTaxesCents)}</dd>
            <dt>TPS / TVQ perçues</dt><dd>{enDollars(r.tpsCents)} / {enDollars(r.tvqCents)}</dd>
            {r.source === 'clinique' && <>
              <dt>Frais de location ({r.pctFraisClinique} %)</dt><dd>{enDollars(r.fraisCents)}</dd>
              <dt>TPS / TVQ sur les frais</dt><dd>{enDollars(r.tpsFraisCents)} / {enDollars(r.tvqFraisCents)}</dd>
              <dt>Virement attendu</dt><dd>{enDollars(r.netAttenduCents)}</dd>
              {r.ecartCents !== 0 && <><dt>Écart</dt><dd>{enDollars(r.ecartCents)}</dd></>}
            </>}
            {r.note && <><dt>Note</dt><dd>{r.note}</dd></>}
          </dl>
        </section>

        {!annule && rep && (
          <section className="carte">
            <p className="etiquette">— ① Compte d'entreprise → compte perso —</p>
            <p className="gros-chiffre">{enDollars(rep.versPersoCents)}</p>
            <p className="info centre">
              Il reste {enDollars(rep.reserveCents)} dans ton compte d'entreprise (réserve {rep.pctReserve} %).
            </p>
            {persoFait
              ? <p className="info centre succes">✅ Viré dans ton compte perso</p>
              : <button className="gros-bouton principal" onClick={() => changer({ virementPersoFait: true })}>✅ C'est fait, je l'ai viré</button>}
          </section>
        )}

        {!annule && (
          <section className="carte">
            <p className="etiquette">— ② Compte perso → « Taxes et impôts masso » —</p>
            <p className="gros-chiffre">{enDollars(r.miseDeCote.totalCents)}</p>
            <p className="info centre">
              Taxes {enDollars(r.miseDeCote.taxesCents)} + impôt/RRQ/RQAP {enDollars(r.miseDeCote.impotCents)} ({r.miseDeCote.pctImpot} %)
            </p>
            {rep && <p className="info centre">Ton salaire : <strong>{enDollars(rep.salaireCents)}</strong> (reste dans ton compte perso)</p>}
            {r.miseDeCoteFaite
              ? <p className="info centre succes">✅ Virée dans « Taxes et impôts masso »</p>
              : <button className="gros-bouton principal" onClick={() => changer({ virementPersoFait: true, miseDeCoteFaite: true })}>✅ C'est fait, je l'ai virée</button>}
          </section>
        )}

        <div className="navigation">
          {!annule && <button className="gros-bouton secondaire" onClick={() => surCorriger(r)}>✏️ Corriger</button>}
          <button className="gros-bouton secondaire" onClick={basculerStatut}>{annule ? '↩️ Rétablir' : '🚫 Annuler'}</button>
        </div>

        {versions.length > 1 && (
          <section className="carte historique">
            <p className="etiquette">— Historique des versions —</p>
            <ol>
              {versions.map((v) => (
                <li key={v.version}>
                  <strong>Version {v.version}</strong> · {new Date(v.enregistreLe).toLocaleString('fr-CA')}
                  <br />
                  {enDollars(v.contenu.montantRecuCents)} · {v.contenu.nbClients} client(s)
                  {v.contenu.statut === 'annule' && ' · annulé'}
                  {v.contenu.virementPersoFait && !v.contenu.miseDeCoteFaite && ' · virement perso fait'}
                  {v.contenu.miseDeCoteFaite && ' · mise de côté faite'}
                  {v.contenu.raisonCorrection && <em> — « {v.contenu.raisonCorrection} »</em>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>
    </div>
  )
}
