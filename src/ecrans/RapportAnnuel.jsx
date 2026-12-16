// 📊 Rapport annuel : TP-80 ligne par ligne, prêt à recopier ou à remettre à un comptable (PDF).
import { Fragment, useEffect, useState } from 'react'
import { listerRevenus } from '../donnees/revenus.js'
import { listerDepenses } from '../donnees/depenses.js'
import { listerDeplacements, lireOdometres, resumeAnnee } from '../donnees/deplacements.js'
import { lireReglages } from '../donnees/reglages.js'
import { calculerRapport } from '../donnees/rapportAnnuel.js'
import { aujourdhui, enDollars } from '../outils/argent.js'
import VisionneusePdf from '../composants/VisionneusePdf.jsx'

export default function RapportAnnuel({ surRetour }) {
  const anneeCourante = Number(aujourdhui().slice(0, 4))
  // De janvier à juin, on prépare surtout l'année précédente
  const [annee, setAnnee] = useState(Number(aujourdhui().slice(5, 7)) <= 6 ? anneeCourante - 1 : anneeCourante)
  const [donnees, setDonnees] = useState(null)
  const [pdf, setPdf] = useState(null)

  useEffect(() => {
    Promise.all([listerRevenus(), listerDepenses(), listerDeplacements(), lireOdometres(), lireReglages()])
      .then(([revenus, depenses, deplacements, odometres, reglages]) => setDonnees({ revenus, depenses, deplacements, odometres, reglages }))
  }, [])

  if (!donnees) return <p className="info centre">Chargement…</p>
  const km = resumeAnnee(annee, donnees.deplacements, donnees.odometres)
  const r = calculerRapport(annee, donnees.revenus, donnees.depenses, km.pctAffaires)

  async function voirPdf(action) {
    const { pdfRapportAnnuel } = await import('../outils/pdf.js')
    const p = await pdfRapportAnnuel(r, donnees.reglages)
    if (action === 'voir') setPdf(p)
    else p.telecharger()
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surRetour}>← Accueil</button>
        <span className="titre-page">Rapport annuel</span>
      </header>
      <main className="contenu pile-cartes">
        <div className="puces">
          {[anneeCourante - 1, anneeCourante].map((a) => (
            <button key={a} className={'puce' + (a === annee ? ' choisie' : '')} onClick={() => setAnnee(a)}>{a}</button>
          ))}
        </div>

        <section className="carte">
          <h2>Revenus {annee} (TP-80)</h2>
          <dl className="resume">
            <dt>110 Honoraires (taxes incluses)</dt><dd>{enDollars(r.l110)}</dd>
            <dt>114 TPS/TVQ incluses</dt><dd>− {enDollars(r.l114)}</dd>
            <dt>120 Revenus sans taxes</dt><dd><strong>{enDollars(r.l120)}</strong></dd>
          </dl>
          <p className="info">{r.nbRevenus} revenus inscrits. Ligne 110 = 100 % de tes honoraires, avant la part de la clinique.</p>
        </section>

        <section className="carte">
          <h2>Dépenses {annee}</h2>
          <p className="info">Montants sans la TPS/TVQ, puisque tu la récupères (CTI/RTI).</p>
          <dl className="resume">
            {r.lignes.filter((l) => l.cents).map((l) => (
              <Fragment key={l.ligne}><dt>{l.ligne} {l.nom}{l.aConfirmer && <small> · {l.aConfirmer}</small>}</dt><dd>{enDollars(l.cents)}</dd></Fragment>
            ))}
            <dt><strong>Total</strong></dt><dd><strong>{enDollars(r.totalDepenses)}</strong></dd>
          </dl>
          {r.vehiculeBrut > 0 && (
            <p className={km.pctAffaires == null ? 'alerte jaune' : 'info'}>
              🚗 Véhicule : {enDollars(r.vehiculeBrut)} × {km.pctAffaires != null ? `${String(km.pctAffaires).replace('.', ',')} % d'affaires` : '% inconnu : entre ton odomètre dans Kilométrage'}
            </p>
          )}
          {r.exclues.length > 0 && <p className="info">Non déduites (ex. formation menant à un titre) : {r.exclues.length}.</p>}
        </section>

        <section className="carte">
          <h2>Bénéfice net estimé</h2>
          <p className="gros-chiffre">{enDollars(r.beneficeNet)}</p>
          <p className="alerte jaune">À valider avec un comptable : méthode régulière de TPS/TVQ, partie déductible des repas (218), amortissement (240) et lignes du fédéral (T2125).</p>
        </section>

        <div className="navigation">
          <button className="gros-bouton principal" onClick={() => voirPdf('voir')}>👁️ Voir le PDF</button>
          <button className="gros-bouton secondaire" onClick={() => voirPdf('telecharger')}>⬇️ Télécharger</button>
        </div>
        {pdf && <VisionneusePdf pdf={pdf} surFermer={() => setPdf(null)} texteTelecharger="Télécharger" />}
      </main>
    </div>
  )
}
