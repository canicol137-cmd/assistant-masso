// Une note de séance, présentée pour être lue en 10 secondes :
// tuiles (motif, stress, inconfort) → soin en tableau → après la séance.
// Seules les informations remplies sont affichées. La dictée brute reste intacte.
import { useEffect, useState } from 'react'
import { conseilsAvecDetails, historiqueSeance, lignesAnalyse, seancesDuClient } from '../donnees/seances.js'
import { structureSoin } from '../donnees/manoeuvres.js'
import { historiqueClient } from '../donnees/clients.js'
import { lireReglages } from '../donnees/reglages.js'
import TableauSoin from '../composants/TableauSoin.jsx'
import VisionneusePdf from '../composants/VisionneusePdf.jsx'
import MessageSuivi from '../composants/MessageSuivi.jsx'

const dateFr = (iso) => new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' })

// Une ligne « libellé : valeur », affichée seulement si la valeur existe
function Ligne({ libelle, valeur }) {
  if (!valeur || (Array.isArray(valeur) && !valeur.length)) return null
  return <><dt>{libelle}</dt><dd>{Array.isArray(valeur) ? valeur.join(', ') : valeur}</dd></>
}

// Tuile « avant → après » sur 10
function TuileScore({ nom, avant, apres }) {
  const baisse = avant != null && apres != null ? avant - apres : null
  return (
    <div className="tuile">
      <span className="valeur">{avant ?? '—'} <small>→</small> {apres ?? '—'}</span>
      <span className="libelle">{nom} /10{baisse > 0 ? ` (−${baisse})` : ''}</span>
    </div>
  )
}

export default function DetailSeance({ id, surCorriger, surRetour }) {
  const [versions, setVersions] = useState(null)
  const [voirDictee, setVoirDictee] = useState(false)
  const [pdfEnCours, setPdfEnCours] = useState(false)
  const [pdfOuvert, setPdfOuvert] = useState(null) // PDF affiché dans la visionneuse

  const [client, setClient] = useState(null)

  useEffect(() => {
    historiqueSeance(id).then(setVersions)
  }, [id])

  const clientId = versions?.at(-1)?.contenu.clientId
  useEffect(() => {
    if (clientId) historiqueClient(clientId).then((v) => setClient(v.at(-1).contenu))
  }, [clientId])

  if (!versions) return <p className="info centre">Chargement…</p>
  const s = versions.at(-1).contenu
  const validee = s.statut === 'validee'
  const t = s.tensions || {}

  // Fabrique le PDF (sans le télécharger), puis le montre ou le télécharge
  async function preparerPdf(action) {
    setPdfEnCours(true)
    const [{ pdfSeance }, client, reglages, toutes] = await Promise.all([
      import('../outils/pdf.js'),
      historiqueClient(s.clientId).then((v) => v.at(-1).contenu),
      lireReglages(),
      seancesDuClient(s.clientId),
    ])
    const pdf = await pdfSeance(client, s, reglages, toutes)
    setPdfEnCours(false)
    if (action === 'voir') setPdfOuvert(pdf)
    else pdf.telecharger()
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

        <div className="tuiles">
          <div className="tuile">
            <span className="valeur petite">{s.raison || '—'}</span>
            <span className="libelle">{s.duree} min</span>
          </div>
          <TuileScore nom="Stress" avant={s.avant.stress} apres={s.apres.stress} />
          <TuileScore nom="Inconfort" avant={s.avant.inconfort} apres={s.apres.inconfort} />
        </div>

        <section className="carte">
          <p className="etiquette">— Avant le soin —</p>
          <dl className="resume">
            <Ligne libelle="Zones à éviter" valeur={s.avant.zonesAEviter || 'Aucune'} />
            <Ligne libelle="Pression" valeur={s.avant.pression} />
            <Ligne libelle="Changement santé" valeur={s.jour?.changement} />
          </dl>
        </section>

        {lignesAnalyse({ ...s, tensions: t }).length > 0 && (
          <section className="carte">
            <p className="etiquette">— 🔎 Analyse —</p>
            <dl className="resume">
              {lignesAnalyse({ ...s, tensions: t }).map(([libelle, valeur]) => <Ligne key={libelle} libelle={libelle} valeur={valeur} />)}
              <Ligne libelle="Retest après le soin" valeur={s.apres?.retest} />
            </dl>
          </section>
        )}

        {s.noteIA?.structuree && (
          <section className="carte">
            <p className="etiquette">— Note —</p>
            <p className="texte-dictee">{s.noteIA.structuree}</p>
            {s.noteIA.abregee && <><p className="etiquette">— Note abrégée —</p><p className="texte-dictee">{s.noteIA.abregee}</p></>}
          </section>
        )}

        <section className="carte">
          <p className="etiquette">— Le soin —</p>
          <TableauSoin sections={s.soinStructure ?? structureSoin(s)} />
        </section>

        {[s.constatations, s.commentaireClient, s.conseils?.length, s.prochainRdv?.quand, s.prochainRdv?.quoi, s.reference?.vers, s.aSeRappeler].some(Boolean) && <section className="carte">
          <p className="etiquette">— Après le soin —</p>
          <dl className="resume">
            <Ligne libelle="Constatations" valeur={s.constatations} />
            <Ligne libelle="Client" valeur={s.commentaireClient} />
            <Ligne libelle="Conseils" valeur={conseilsAvecDetails(s)} />
            <Ligne libelle="Prochain RDV" valeur={[s.prochainRdv.quand, s.prochainRdv.quoi].filter(Boolean).join(' — ')} />
            <Ligne libelle="Référence" valeur={s.reference.vers && [s.reference.vers, s.reference.raison].filter(Boolean).join(' — ')} />
            <Ligne libelle="💬 À se rappeler" valeur={s.aSeRappeler} />
          </dl>
        </section>}

        {s.dictee?.trim() && (
          <section className="carte">
            <p className="etiquette">— Dictée originale (jamais modifiée) —</p>
            <button className="lien" onClick={() => setVoirDictee(!voirDictee)}>{voirDictee ? 'Cacher' : 'Voir'} la dictée ({s.dictee.trim().split(/\s+/).length} mots)</button>
            {voirDictee && <p className="texte-dictee">{s.dictee}</p>}
          </section>
        )}

        {validee && client && <MessageSuivi client={client} seance={s} />}

        <div className="navigation">
          <button className="gros-bouton principal" disabled={pdfEnCours} onClick={() => preparerPdf('voir')}>{pdfEnCours ? 'Préparation…' : '👁️ Voir le PDF'}</button>
          <button className="gros-bouton secondaire" disabled={pdfEnCours} onClick={() => preparerPdf('telecharger')}>⬇️ Télécharger</button>
        </div>
        {pdfOuvert && <VisionneusePdf pdf={pdfOuvert} surFermer={() => setPdfOuvert(null)} />}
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
