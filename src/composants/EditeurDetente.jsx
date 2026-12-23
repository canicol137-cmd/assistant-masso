// 🧘 Note de détente en quelques touchers : les segments massés, DANS L'ORDRE (routine de base AMS).
import { ORDRE, SEGMENTS } from '../donnees/routineDetente.js'

export default function EditeurDetente({ detente, surChangement, surDetailler }) {
  const maj = (champs) => surChangement({ ...detente, ...champs })
  const choisis = detente.segments
  const autres = ORDRE.filter((k) => !choisis.includes(k))
  const deplacer = (i, d) => {
    const l = [...choisis]
    const j = i + d
    if (j < 0 || j >= l.length) return
    ;[l[i], l[j]] = [l[j], l[i]]
    maj({ segments: l })
  }
  // Ajouter un segment : à sa place habituelle dans l'ordre AMS
  const ajouter = (k) => maj({ segments: ORDRE.filter((x) => x === k || choisis.includes(x)) })
  const dernierProcubitus = choisis.map((k) => SEGMENTS[k].position).lastIndexOf('procubitus')

  return (
    <section className="carte">
      <h2>🧘 Massage de détente</h2>
      <p className="info">Coche les segments massés <strong>dans l'ordre</strong>. Chaque segment = la routine de base AMS (effleurages, foulage, drainage).</p>
      <ol className="liste-segments">
        {choisis.map((k, i) => (
          <li key={k}>
            <span className="nom-segment">{i + 1}. {SEGMENTS[k].nom}</span>
            <span className="actions-zone">
              <button aria-label="Monter" disabled={i === 0} onClick={() => deplacer(i, -1)}>↑</button>
              <button aria-label="Descendre" disabled={i === choisis.length - 1} onClick={() => deplacer(i, 1)}>↓</button>
              <button aria-label="Retirer" onClick={() => maj({ segments: choisis.filter((x) => x !== k) })}>✕</button>
            </span>
            {i === dernierProcubitus && i < choisis.length - 1 && <p className="retournement">↻ Retournement du client</p>}
          </li>
        ))}
      </ol>
      {autres.length > 0 && (
        <div className="puces">
          {autres.map((k) => <button key={k} className="puce ajout" onClick={() => ajouter(k)}>+ {SEGMENTS[k].nom}</button>)}
        </div>
      )}
      <label className="case"><input type="checkbox" checked={detente.details} onChange={(e) => maj({ details: e.target.checked })} /> Écrire le détail des manœuvres dans la note</label>
      <label className="champ">Particularités (facultatif)
        <input value={detente.particularites} placeholder="ex. pression plus légère aux jambes, pas de visage" onChange={(e) => maj({ particularites: e.target.value })} />
      </label>
      <button className="lien" onClick={surDetailler}>Détailler par zones (manœuvres et outils précis)</button>
    </section>
  )
}
