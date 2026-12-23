// Un bloc « zone » de l'étape Soins : la région travaillée, la position, le côté,
// les catégories → manœuvres cochées, et les outils. Flèches pour changer l'ordre.
import Puces from './Puces.jsx'
import { CATALOGUE, COTES, rappelsTMO } from '../donnees/manoeuvres.js'
import { TYPES_ZONE } from '../donnees/zonesSoin.js'
import { ordonnerCategories } from '../donnees/ordreManoeuvres.js'

const CATEGORIES = Object.keys(CATALOGUE)

export default function EditeurZone({ zone, numero, total, listesPerso, outilsDispo, surChangement, surMonter, surDescendre, surRetirer, surAjoutManoeuvre, surAjoutOutil }) {
  const maj = (champs) => surChangement({ ...zone, ...champs })
  const categoriesChoisies = ordonnerCategories(Object.keys(zone.categories || {})) // drainage toujours en dernier

  function basculerCategories(liste) {
    const categories = {}
    for (const c of liste) categories[c] = zone.categories?.[c] ?? []
    maj({ categories })
  }

  return (
    <section className={'carte zone zone-' + zone.type}>
      <div className="entete-zone">
        <span className="numero-zone">{numero}</span>
        <span className="type-zone">{TYPES_ZONE[zone.type]}</span>
        <span className="actions-zone">
          <button aria-label="Monter" disabled={numero === 1} onClick={surMonter}>↑</button>
          <button aria-label="Descendre" disabled={numero === total} onClick={surDescendre}>↓</button>
          <button aria-label="Retirer cette zone" onClick={surRetirer}>✕</button>
        </span>
      </div>

      <label className="champ">
        Région
        <input value={zone.nom} placeholder="ex. trapèze supérieur droit" onChange={(e) => maj({ nom: e.target.value })} />
      </label>

      <div className="puces">
        {[['procubitus', 'Procubitus'], ['decubitus', 'Décubitus'], ['lateral', 'Latéral']].map(([v, t]) => (
          <button key={v} className={'puce petite' + (zone.position === v ? ' choisie' : '')} onClick={() => maj({ position: v })}>{t}</button>
        ))}
        <span className="separateur" />
        {COTES.map((c) => (
          <button key={c} className={'puce petite' + (zone.cote === c ? ' choisie' : '')} onClick={() => maj({ cote: c })}>{c}</button>
        ))}
      </div>

      {zone.type === 'grandDos' && (
        <label className="case">
          <input type="checkbox" checked={zone.routine} onChange={(e) => maj({ routine: e.target.checked })} />
          Routine du grand dos (activation du parasympathique)
        </label>
      )}

      <p className="sous-titre-carte">Catégories de manœuvres</p>
      <Puces choix={CATEGORIES} choisis={categoriesChoisies} surChangement={basculerCategories} texteAjout="+ Autre catégorie" />

      {categoriesChoisies.map((cat) => (
        <div key={cat} className="bloc-categorie">
          <p className="titre-categorie">{cat}</p>
          <Puces choix={[...(CATALOGUE[cat] || []), ...(listesPerso?.[cat] || [])]} choisis={zone.categories[cat]}
            surChangement={(l) => maj({ categories: { ...zone.categories, [cat]: l } })}
            surAjoutChoix={(v) => surAjoutManoeuvre(cat, v)} texteAjout="+ Autre manœuvre" />
        </div>
      ))}

      {rappelsTMO(zone).map((t) => <p key={t} className={t.startsWith('⚠️') ? 'alerte jaune' : 'info'}>{t.startsWith('⚠️') ? t : '💡 ' + t}</p>)}

      <p className="sous-titre-carte">Outils sur cette zone</p>
      <Puces choix={outilsDispo} choisis={zone.outils || []} surChangement={(l) => maj({ outils: l })} surAjoutChoix={surAjoutOutil} />
    </section>
  )
}
