// Assistant « + Dépense » en 4 petites étapes :
// 1. Reçu (photo)  2. Montant  3. Catégorie  4. Vérifier et enregistrer
// Sert aussi à CORRIGER une dépense existante (props « id » et « initial »).
import { useEffect, useMemo, useState } from 'react'
import { CATEGORIES, categorie } from '../donnees/categories.js'
import { ajouterDepense, corrigerDepense, listerDepenses, suggererCategorie } from '../donnees/depenses.js'
import { enregistrerPhoto, lirePhoto } from '../donnees/base.js'
import { aujourdhui, enCents, enDollars, taxesIncluses, versChamp } from '../outils/argent.js'
import { preparerFichierRecu } from '../outils/images.js'

const NOMS_ETAPES = ['Reçu', 'Montant', 'Catégorie', 'Vérifier']

export default function AssistantDepense({ id, initial, etapeDepart = 1, dateParDefaut, surTermine, surQuitter }) {
  const correction = Boolean(id)
  const [etape, setEtape] = useState(etapeDepart)
  const [autres, setAutres] = useState([]) // dépenses existantes (pour les suggestions)
  const [erreur, setErreur] = useState('')
  const [enregistrement, setEnregistrement] = useState(false)

  // --- Étape 1 : reçu ---
  const [nouveauFichier, setNouveauFichier] = useState(null)
  const [apercu, setApercu] = useState(null) // { url, type }
  const [recuManquant, setRecuManquant] = useState(initial?.recuManquant ?? false)

  // --- Étape 2 : montant ---
  const [montant, setMontant] = useState(initial ? versChamp(initial.montantCents) : '')
  const [date, setDate] = useState(initial?.date ?? dateParDefaut ?? aujourdhui())
  const [fournisseur, setFournisseur] = useState(initial?.fournisseur ?? '')
  const [avecTaxes, setAvecTaxes] = useState(initial ? initial.tpsCents + initial.tvqCents > 0 : true)
  // En correction : on garde les taxes tapées à la main seulement si elles différaient du calcul automatique
  const [ajusterTaxes, setAjusterTaxes] = useState(() => {
    if (!initial || initial.tpsCents + initial.tvqCents === 0) return false
    const auto = taxesIncluses(initial.montantCents)
    return auto.tpsCents !== initial.tpsCents || auto.tvqCents !== initial.tvqCents
  })
  const [tps, setTps] = useState(initial ? versChamp(initial.tpsCents) : '')
  const [tvq, setTvq] = useState(initial ? versChamp(initial.tvqCents) : '')

  // --- Étape 3 : catégorie + petites questions ---
  const [categorieId, setCategorieId] = useState(initial?.categorieId ?? null)
  const [voirToutes, setVoirToutes] = useState(false)
  const [meneATitre, setMeneATitre] = useState(initial?.formation?.meneATitre ?? null)
  const [remboursement, setRemboursement] = useState(initial?.formation?.remboursementRmpqCents ? versChamp(initial.formation.remboursementRmpqCents) : '')
  const [telecomType, setTelecomType] = useState(initial?.telecom?.type ?? null)
  const [pctAffaires, setPctAffaires] = useState(initial?.telecom?.pctAffaires != null ? String(initial.telecom.pctAffaires) : '')
  const [exclusif, setExclusif] = useState(initial?.telecom?.exclusif ?? null)

  // --- Étape 4 ---
  const [note, setNote] = useState(initial?.note ?? '')
  const [raison, setRaison] = useState('')

  // Au départ : charger les dépenses (suggestions) et la photo existante
  useEffect(() => {
    listerDepenses().then((liste) => setAutres(liste.filter((d) => d.id !== id)))
    if (initial?.photoId) lirePhoto(initial.photoId).then(setApercu)
  }, [id, initial])

  const montantCents = enCents(montant)
  const cat = categorie(categorieId)
  const sansTaxes = cat?.sansTaxes

  // Taxes : calculées automatiquement, ou ajustées à la main selon le reçu
  const taxes = useMemo(() => {
    if (!avecTaxes || sansTaxes || !montantCents) return { tpsCents: 0, tvqCents: 0 }
    if (ajusterTaxes) return { tpsCents: enCents(tps) ?? 0, tvqCents: enCents(tvq) ?? 0 }
    return taxesIncluses(montantCents)
  }, [avecTaxes, sansTaxes, montantCents, ajusterTaxes, tps, tvq])

  // Suggestions de fournisseurs (déjà utilisés) et de catégorie
  const fournisseursConnus = [...new Set(autres.map((d) => d.fournisseur).filter(Boolean))]
  const suggestion = suggererCategorie(autres, fournisseur)
  const principales = CATEGORIES.filter((c) => c.principale || c.id === suggestion || c.id === categorieId)
  const visibles = voirToutes ? CATEGORIES : principales
  const pctTelecomPrecedent = autres.find((d) => d.telecom?.type === 'forfait')?.telecom?.pctAffaires

  async function choisirFichier(e) {
    const fichier = e.target.files?.[0]
    if (!fichier) return
    const pret = await preparerFichierRecu(fichier)
    setNouveauFichier(pret)
    setApercu({ url: URL.createObjectURL(pret), type: pret.type })
    setRecuManquant(false)
    setErreur('')
  }

  function choisirCategorie(c) {
    setCategorieId(c.id)
    setErreur('')
    if (c.question === 'telecom' && pctAffaires === '' && pctTelecomPrecedent != null) setPctAffaires(String(pctTelecomPrecedent))
  }

  // Vérifie l'étape avant de passer à la suivante. Retourne un message d'erreur ou ''.
  function verifierEtape(n) {
    if (n === 1 && !apercu && !recuManquant) return 'Prends le reçu en photo, ou indique que tu ne l\'as pas.'
    if (n === 2) {
      if (!montantCents) return 'Entre le montant total payé (ex. 24,99).'
      if (!date) return 'Choisis la date.'
      if (ajusterTaxes && avecTaxes && !sansTaxes && (enCents(tps) === null || enCents(tvq) === null)) return 'Vérifie les montants de TPS et de TVQ.'
    }
    if (n === 3) {
      if (!cat) return 'Choisis une catégorie.'
      if (cat.question === 'formation' && meneATitre === null) return 'Réponds à la question sur la formation.'
      if (cat.question === 'formation' && remboursement && enCents(remboursement) === null) return 'Vérifie le montant remboursé.'
      if (cat.question === 'telecom') {
        if (!telecomType) return 'Est-ce le forfait ou l\'achat d\'un appareil?'
        const pct = Number(pctAffaires)
        if (telecomType === 'forfait' && (pctAffaires === '' || !(pct >= 0 && pct <= 100))) return 'Entre un pourcentage entre 0 et 100.'
        if (telecomType === 'achat' && exclusif === null) return 'Réponds à la question sur l\'appareil.'
      }
    }
    return ''
  }

  function suivant() {
    const probleme = verifierEtape(etape)
    if (probleme) return setErreur(probleme)
    setErreur('')
    setEtape(etape + 1)
  }

  async function enregistrer() {
    for (const n of [1, 2, 3]) {
      const probleme = verifierEtape(n)
      if (probleme) {
        setEtape(n)
        return setErreur(probleme)
      }
    }
    setEnregistrement(true)
    try {
      const photoId = nouveauFichier ? await enregistrerPhoto(nouveauFichier) : (initial?.photoId ?? null)
      const contenu = {
        date,
        fournisseur: fournisseur.trim(),
        montantCents,
        tpsCents: taxes.tpsCents,
        tvqCents: taxes.tvqCents,
        categorieId,
        note: note.trim(),
        photoId,
        recuManquant: !photoId,
        statut: initial?.statut ?? 'active',
        formation: cat.question === 'formation'
          ? { meneATitre, remboursementRmpqCents: enCents(remboursement) ?? 0 } : null,
        telecom: cat.question === 'telecom'
          ? { type: telecomType, pctAffaires: telecomType === 'forfait' ? Number(pctAffaires) : null, exclusif: telecomType === 'achat' ? exclusif : null } : null,
      }
      if (correction) await corrigerDepense(id, contenu, raison.trim())
      else await ajouterDepense(contenu)
      surTermine()
    } catch (e) {
      setErreur("Oups, l'enregistrement n'a pas marché : " + e.message)
      setEnregistrement(false)
    }
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={surQuitter}>← Annuler</button>
        <span className="titre-page">{correction ? 'Corriger la dépense' : 'Nouvelle dépense'}</span>
      </header>

      {/* Barre de progression */}
      <div className="progression" aria-label={`Étape ${etape} sur 4`}>
        {NOMS_ETAPES.map((nom, i) => (
          <div key={nom} className={'pas' + (i + 1 <= etape ? ' fait' : '')}>
            <span className="trait" />
            <span className="nom-pas">{nom}</span>
          </div>
        ))}
      </div>

      <main className="contenu">
        {etape === 1 && (
          <section className="carte">
            <h2>Le reçu</h2>
            {apercu && (apercu.type === 'application/pdf'
              ? <p className="info">📄 Reçu en PDF ajouté.</p>
              : <img className="apercu-recu" src={apercu.url} alt="Reçu" />)}
            <label className="gros-bouton principal">
              📷 {apercu ? 'Reprendre la photo' : 'Prendre le reçu en photo'}
              <input type="file" accept="image/*" capture="environment" hidden onChange={choisirFichier} />
            </label>
            <label className="gros-bouton secondaire">
              🖼️ Choisir une image ou un PDF
              <input type="file" accept="image/*,application/pdf" hidden onChange={choisirFichier} />
            </label>
            {!apercu && (
              <label className="case">
                <input type="checkbox" checked={recuManquant} onChange={(e) => setRecuManquant(e.target.checked)} />
                Je n'ai pas le reçu maintenant (je l'ajouterai plus tard)
              </label>
            )}
          </section>
        )}

        {etape === 2 && (
          <section className="carte">
            <h2>Le montant</h2>
            <label className="champ">
              Total payé (taxes incluses)
              <input className="gros-champ" inputMode="decimal" placeholder="0,00" value={montant}
                onChange={(e) => {
                  setMontant(e.target.value)
                  setAjusterTaxes(false) // nouveau montant → on recalcule les taxes
                }} autoFocus />
            </label>
            <label className="champ">
              Où? (fournisseur)
              <input list="fournisseurs" placeholder="ex. Pharmaprix, Académie…" value={fournisseur}
                onChange={(e) => setFournisseur(e.target.value)} />
              <datalist id="fournisseurs">
                {fournisseursConnus.map((f) => <option key={f} value={f} />)}
              </datalist>
            </label>
            <label className="champ">
              Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="case">
              <input type="checkbox" checked={avecTaxes} onChange={(e) => setAvecTaxes(e.target.checked)} />
              Le reçu contient de la TPS et de la TVQ
            </label>
            {avecTaxes && montantCents > 0 && (
              ajusterTaxes ? (
                <div className="ligne-deux">
                  <label className="champ">TPS<input inputMode="decimal" value={tps} onChange={(e) => setTps(e.target.value)} /></label>
                  <label className="champ">TVQ<input inputMode="decimal" value={tvq} onChange={(e) => setTvq(e.target.value)} /></label>
                </div>
              ) : (
                <p className="info">
                  TPS {enDollars(taxes.tpsCents)} · TVQ {enDollars(taxes.tvqCents)}{' '}
                  <button className="lien" onClick={() => {
                    setTps(versChamp(taxes.tpsCents)); setTvq(versChamp(taxes.tvqCents)); setAjusterTaxes(true)
                  }}>Pas pareil sur le reçu?</button>
                </p>
              )
            )}
          </section>
        )}

        {etape === 3 && (
          <section className="carte">
            <h2>La catégorie</h2>
            <div className="grille-categories">
              {visibles.map((c) => (
                <button key={c.id} className={'bouton-categorie' + (c.id === categorieId ? ' choisie' : '')} onClick={() => choisirCategorie(c)}>
                  <span className="icone-cat">{c.icone}</span>
                  <span>{c.nom}</span>
                  {c.id === suggestion && !categorieId && <span className="pastille">Suggestion</span>}
                </button>
              ))}
            </div>
            {!voirToutes && <button className="lien centre" onClick={() => setVoirToutes(true)}>Autres catégories ▾</button>}

            {cat?.exemples && <p className="info">Ex. : {cat.exemples}</p>}
            {cat?.note && <p className="info">ℹ️ {cat.note}</p>}

            {cat?.question === 'formation' && (
              <div className="question">
                <p>Cette formation mène-t-elle à un <strong>diplôme ou un nouveau titre professionnel</strong>?</p>
                <div className="choix">
                  <button className={meneATitre === false ? 'choisi' : ''} onClick={() => setMeneATitre(false)}>Non</button>
                  <button className={meneATitre === true ? 'choisi' : ''} onClick={() => setMeneATitre(true)}>Oui</button>
                </div>
                {meneATitre === true && (
                  <p className="info">Ce n'est pas une dépense courante. Elle sera notée à part (crédit pour frais de scolarité possible — à confirmer avec un comptable).</p>
                )}
                <label className="champ">
                  Montant remboursé par le RMPQ (s'il y a lieu)
                  <input inputMode="decimal" placeholder="0,00" value={remboursement} onChange={(e) => setRemboursement(e.target.value)} />
                </label>
              </div>
            )}

            {cat?.question === 'telecom' && (
              <div className="question">
                <p>C'est quoi?</p>
                <div className="choix">
                  <button className={telecomType === 'forfait' ? 'choisi' : ''} onClick={() => setTelecomType('forfait')}>Le forfait</button>
                  <button className={telecomType === 'achat' ? 'choisi' : ''} onClick={() => setTelecomType('achat')}>Achat d'un appareil</button>
                </div>
                {telecomType === 'forfait' && (
                  <label className="champ">
                    % du temps utilisé pour la masso
                    <input inputMode="numeric" placeholder="ex. 30" value={pctAffaires} onChange={(e) => setPctAffaires(e.target.value)} />
                  </label>
                )}
                {telecomType === 'achat' && (
                  <>
                    <p className="info">Le prix d'achat d'un téléphone n'est pas une dépense. Il peut être amorti seulement s'il sert <strong>uniquement</strong> à la masso.</p>
                    <p>Il sert uniquement à la masso?</p>
                    <div className="choix">
                      <button className={exclusif === false ? 'choisi' : ''} onClick={() => setExclusif(false)}>Non</button>
                      <button className={exclusif === true ? 'choisi' : ''} onClick={() => setExclusif(true)}>Oui</button>
                    </div>
                  </>
                )}
              </div>
            )}
          </section>
        )}

        {etape === 4 && (
          <section className="carte">
            <h2>On vérifie</h2>
            <dl className="resume">
              <dt>Montant</dt><dd>{enDollars(montantCents)}</dd>
              <dt>Taxes</dt><dd>{taxes.tpsCents + taxes.tvqCents > 0 ? `TPS ${enDollars(taxes.tpsCents)} · TVQ ${enDollars(taxes.tvqCents)}` : 'Aucune'}</dd>
              <dt>Où</dt><dd>{fournisseur || '—'}</dd>
              <dt>Date</dt><dd>{date}</dd>
              <dt>Catégorie</dt><dd>{cat?.icone} {cat?.nom}</dd>
              <dt>Reçu</dt><dd>{apercu ? '✅ Ajouté' : '⚠️ À ajouter plus tard'}</dd>
            </dl>
            <label className="champ">
              Note (facultatif)
              <input placeholder="ex. 2 bouteilles d'huile d'amande" value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            {correction && (
              <label className="champ">
                Pourquoi tu corriges? (gardé dans l'historique)
                <input placeholder="ex. mauvais montant" value={raison} onChange={(e) => setRaison(e.target.value)} />
              </label>
            )}
          </section>
        )}

        <p className="message" role="alert">{erreur}</p>

        <div className="navigation">
          {etape > 1 && <button className="gros-bouton secondaire" onClick={() => { setErreur(''); setEtape(etape - 1) }}>← Retour</button>}
          {etape < 4
            ? <button className="gros-bouton principal" onClick={suivant}>Suivant →</button>
            : <button className="gros-bouton principal" disabled={enregistrement} onClick={enregistrer}>
                {enregistrement ? 'Enregistrement…' : '✅ Enregistrer'}
              </button>}
        </div>
      </main>
    </div>
  )
}
