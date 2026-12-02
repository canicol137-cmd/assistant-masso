// Bloc d'alertes de sécurité, en gros, groupées par niveau de gravité.
import { NIVEAUX } from '../donnees/alertes.js'

export default function BlocAlertes({ alertes }) {
  if (alertes.length === 0)
    return <section className="alertes vide">✅ Aucune alerte de sécurité dans le questionnaire.</section>

  // Regroupe par niveau (déjà triées du plus grave au moins grave)
  const groupes = []
  for (const a of alertes) {
    const dernier = groupes.at(-1)
    if (dernier?.niveau === a.niveau) dernier.textes.push(a.texte)
    else groupes.push({ niveau: a.niveau, textes: [a.texte] })
  }

  return (
    <section className="alertes" aria-label="Alertes de sécurité">
      {groupes.map((g) => (
        <div key={g.niveau} className={'alerte ' + NIVEAUX[g.niveau].couleur}>
          <p className="titre-alerte">{NIVEAUX[g.niveau].titre}</p>
          <ul>{g.textes.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      ))}
    </section>
  )
}
