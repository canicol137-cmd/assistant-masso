// 🔐 Registres Loi 25 : incidents, plaintes, demandes d'accès et de rectification.
import { useEffect, useState } from 'react'
import { REGISTRES, ajouterEntree, estOuverte, listerEntrees, modifierEntree } from '../donnees/registresLoi25.js'
import { aujourdhui, dateLisible } from '../outils/argent.js'

function Champ({ c, valeur, surChangement }) {
  if (c.type === 'texte') return <label className="champ">{c.libelle}<textarea rows={3} value={valeur ?? ''} onChange={(e) => surChangement(e.target.value)} /></label>
  if (c.type === 'date') return <label className="champ">{c.libelle}<input type="date" value={valeur ?? ''} onChange={(e) => surChangement(e.target.value)} /></label>
  if (c.type === 'ouiNon' || c.type === 'choix') {
    const choix = c.type === 'ouiNon' ? ['Oui', 'Non'] : c.choix
    return (
      <div className="champ">{c.libelle}
        <div className="puces">{choix.map((x) => <button key={x} className={'puce' + (valeur === x ? ' choisie' : '')} onClick={() => surChangement(x)}>{x}</button>)}</div>
      </div>
    )
  }
  return <label className="champ">{c.libelle}<input value={valeur ?? ''} onChange={(e) => surChangement(e.target.value)} /></label>
}

export default function RegistresLoi25({ surRetour }) {
  const [entrees, setEntrees] = useState(null)
  const [registre, setRegistre] = useState('incident')
  const [edition, setEdition] = useState(null) // { actuel?, contenu }
  const recharger = () => listerEntrees().then(setEntrees)
  useEffect(() => { recharger() }, [])

  const def = REGISTRES[registre]
  const liste = (entrees || []).filter((e) => e.registre === registre)

  async function enregistrer() {
    if (edition.actuel) await modifierEntree(edition.actuel, edition.contenu)
    else await ajouterEntree(registre, edition.contenu)
    setEdition(null)
    recharger()
  }

  return (
    <div className="page">
      <header className="barre-haut">
        <button className="bouton-retour" onClick={edition ? () => setEdition(null) : surRetour}>← Retour</button>
        <span className="titre-page">Registres Loi 25</span>
      </header>
      <main className="contenu pile-cartes">
        {!edition && (
          <>
            <div className="puces">
              {Object.entries(REGISTRES).map(([k, r]) => {
                const ouvertes = (entrees || []).filter((e) => e.registre === k && estOuverte(e)).length
                return <button key={k} className={'puce' + (k === registre ? ' choisie' : '')} onClick={() => setRegistre(k)}>{r.icone} {r.titre}{ouvertes ? ` (${ouvertes} à répondre)` : ''}</button>
              })}
            </div>
            <section className="carte">
              <h2>{def.icone} {def.titre}</h2>
              <p className="info">{def.aide}</p>
              <button className="gros-bouton principal" onClick={() => setEdition({ contenu: { [def.champs[0].cle]: aujourdhui() } })}>+ Ajouter</button>
            </section>
            {entrees && liste.length === 0 && <p className="info centre">Aucune entrée. C'est normal : le registre doit exister, même vide.</p>}
            {liste.map((e) => (
              <section key={e.id} className="carte">
                <button className="ligne-rencontre" onClick={() => setEdition({ actuel: e, contenu: { ...e } })}>
                  <strong>{e.description || e.objet || e.nature || 'Entrée'}{estOuverte(e) ? ' · ⏳ à répondre' : ''}</strong>
                  <small>{dateLisible(e[def.champs[0].cle] || e.creeLe.slice(0, 10))}{e.de ? ` · ${e.de}` : ''}</small>
                </button>
              </section>
            ))}
          </>
        )}
        {edition && (
          <section className="carte">
            <h2>{def.icone} {edition.actuel ? 'Modifier' : 'Nouvelle entrée'}</h2>
            {def.champs.map((c) => (
              <Champ key={c.cle} c={c} valeur={edition.contenu[c.cle]} surChangement={(v) => setEdition({ ...edition, contenu: { ...edition.contenu, [c.cle]: v } })} />
            ))}
            {registre === 'incident' && edition.contenu.risqueSerieux === 'Oui' && (
              <p className="alerte jaune">Risque sérieux : avise la Commission d'accès à l'information et les personnes concernées, puis note les dates ci-dessus.</p>
            )}
            <button className="gros-bouton principal" onClick={enregistrer}>✅ Enregistrer</button>
            {edition.actuel && <p className="info">Une modification ajoute une version : l'ancienne reste dans l'historique.</p>}
          </section>
        )}
      </main>
    </div>
  )
}
