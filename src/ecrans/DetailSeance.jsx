// Une note de séance : tout le contenu, la dictée brute intacte, corriger, historique.
import { useEffect, useState } from 'react'
import { decrites, historiqueSeance } from '../donnees/seances.js'
import { historiqueClient } from '../donnees/clients.js'
import { lireReglages } from '../donnees/reglages.js'

const dateFr = (iso) => new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' })
const liste = (l) => (l?.length ? l.join(', ') : '—')

export default function DetailSeance({ id, surCorriger, surRetour }) {
  const [versions, setVersions] = useState(null)
  const [voirDictee, setVoirDictee] = useState(false)
  const [pdfEnCours, setPdfEnCours] = useState(false)

  useEffect(() => {
    historiqueSeance(id).then(setVersions)
  }, [id])

  if (!versions) return <p className="info centre">Chargement…</p>
  const s = versions.at(-1).contenu
  const validee = s.statut === 'validee'

  async function telechargerPdf() {
    setPdfEnCours(true)
    const [{ pdfSeance }, client, reglages] = await Promise.all([
      import('../outils/pdf.js'),
      historiqueClient(s.clientId).then((v) => v.at(-1).contenu),
      lireReglages(),
    ])
    await pdfSeance(client, s, reglages)
    setPdfEnCours(false)
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Retour</button>
        <span className="titre-page">Séance du {dateFr(s.date)}</span>
      </header>

      <main className="contenu pile-cartes">
        <p className={'statut-note ' + (validee ? 'validee' : 'brouillon')}>
          {validee ? `🔒 Note validée le ${dateFr(s.valideeLe)}` : '📝 Brouillon (pas encore validée)'}
        </p>

        <section className="carte">
          <p className="etiquette">— Avant —</p>
          <dl className="resume">
            <dt>Raison</dt><dd>{s.raison} · {s.duree} min</dd>
            <dt>Stress</dt><dd>{s.avant.stress ?? '—'} → {s.apres.stress ?? '—'} /10</dd>
            <dt>Inconfort</dt><dd>{s.avant.inconfort ?? '—'} → {s.apres.inconfort ?? '—'} /10</dd>
            <dt>Zones à éviter</dt><dd>{s.avant.zonesAEviter || 'Aucune'}</dd>
            <dt>Pression</dt><dd>{s.avant.pression || '—'}</dd>
            {s.jour?.changement && <><dt>Changement santé</dt><dd>{s.jour.changement}</dd></>}
            {s.raison === 'Tensions musculaires' && <>
              <dt>Zone prioritaire</dt><dd>{s.tensions.zonePrioritaire || '—'}</dd>
              <dt>Depuis</dt><dd>{s.tensions.depuis || '—'} {s.tensions.moment && `· ${s.tensions.moment.toLowerCase()}`}</dd>
              <dt>Comment</dt><dd>{s.tensions.commentArrive || '—'}</dd>
              <dt>Mouvements</dt><dd>{s.tensions.mouvements || '—'}</dd>
              <dt>Zones connexes</dt><dd>{s.tensions.zonesConnexes.filter(Boolean).join(', ') || '—'}</dd>
            </>}
          </dl>
        </section>

        <section className="carte">
          <p className="etiquette">— Soins —</p>
          <dl className="resume">
            <dt>Procubitus</dt><dd>{decrites(s, 'procubitus')}</dd>
            <dt>Décubitus</dt><dd>{decrites(s, 'decubitus')}</dd>
            <dt>Outils</dt><dd>{s.outils.length ? s.outils.map((o) => o.nom + (o.ou ? ` (${o.ou})` : '')).join(', ') : '—'}</dd>
            {s.huilesEssentielles.length > 0 && <><dt>HE</dt><dd>{liste(s.huilesEssentielles)}</dd></>}
            <dt>Produits</dt><dd>{liste(s.produits)}</dd>
          </dl>
        </section>

        <section className="carte">
          <p className="etiquette">— Après —</p>
          <dl className="resume">
            <dt>Constatations</dt><dd>{s.constatations || '—'}</dd>
            <dt>Client</dt><dd>{s.commentaireClient || '—'}</dd>
            <dt>Conseils</dt><dd>{liste(s.conseils)}</dd>
            <dt>Prochain RDV</dt><dd>{[s.prochainRdv.quand, s.prochainRdv.quoi].filter(Boolean).join(' — ') || '—'}</dd>
            {s.reference.vers && <><dt>Référence</dt><dd>{s.reference.vers}{s.reference.raison && ` — ${s.reference.raison}`}</dd></>}
            {s.aSeRappeler && <><dt>💬 À se rappeler</dt><dd>{s.aSeRappeler}</dd></>}
          </dl>
        </section>

        {s.dictee?.trim() && (
          <section className="carte">
            <p className="etiquette">— Dictée originale (jamais modifiée) —</p>
            <button className="lien" onClick={() => setVoirDictee(!voirDictee)}>{voirDictee ? 'Cacher' : 'Voir'} la dictée ({s.dictee.trim().split(/\s+/).length} mots)</button>
            {voirDictee && <p className="texte-dictee">{s.dictee}</p>}
          </section>
        )}

        <button className="gros-bouton principal" disabled={pdfEnCours} onClick={telechargerPdf}>{pdfEnCours ? 'Préparation…' : '📄 PDF pour Medexa'}</button>
        {!validee && <p className="info centre">Le PDF d'un brouillon porte la mention « BROUILLON ».</p>}
        <button className="gros-bouton secondaire" onClick={() => surCorriger(s)}>{validee ? '✏️ Corriger (garde l\'historique)' : '✏️ Continuer / valider'}</button>

        {versions.length > 1 && (
          <section className="carte historique">
            <p className="etiquette">— Historique des versions —</p>
            <ol>
              {versions.map((v) => (
                <li key={v.version}>
                  <strong>Version {v.version}</strong> · {new Date(v.enregistreLe).toLocaleString('fr-CA')} · {v.contenu.statut === 'validee' ? 'validée' : 'brouillon'}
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
