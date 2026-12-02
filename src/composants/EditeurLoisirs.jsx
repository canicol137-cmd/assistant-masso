// Liste de loisirs / sports, chacun avec sa fréquence (menu déroulant).
// Plus tard (Phase 5), l'IA pourra s'en servir pour suggérer des zones à vérifier.

export const FREQUENCES = [
  "Moins d'une fois par mois",
  '1 à 3 fois par mois',
  '1 fois par semaine',
  '2 à 3 fois par semaine',
  '4 à 6 fois par semaine',
  'Tous les jours',
]

// Suggestions pour aller plus vite (on peut écrire n'importe quoi d'autre)
const SUGGESTIONS = [
  'Hockey', 'Course à pied', 'Vélo', 'Natation', 'Musculation', 'Yoga', 'Pilates', 'Ski alpin', 'Ski de fond',
  'Golf', 'Tennis', 'Pickleball', 'Soccer', 'Basketball', 'Volleyball', 'Badminton', 'Danse', 'Escalade',
  'Randonnée', 'CrossFit', 'Arts martiaux', 'Patin', 'Baseball', 'Football', 'Jardinage', 'Musique (instrument)',
]

export default function EditeurLoisirs({ liste, surChangement }) {
  const changer = (i, champs) => surChangement(liste.map((l, j) => (j === i ? { ...l, ...champs } : l)))

  return (
    <div className="champ">
      Loisirs et sports
      {liste.map((l, i) => (
        <div key={i} className="ligne-loisir">
          <input list="suggestions-loisirs" placeholder="ex. Hockey" value={l.nom} onChange={(e) => changer(i, { nom: e.target.value })} />
          <select value={l.frequence} onChange={(e) => changer(i, { frequence: e.target.value })}>
            <option value="">Fréquence…</option>
            {FREQUENCES.map((f) => <option key={f} value={f}>{f}</option>)}
            {l.frequence && !FREQUENCES.includes(l.frequence) && <option value={l.frequence}>{l.frequence}</option>}
          </select>
          <button className="retirer" aria-label={`Retirer ${l.nom || 'ce loisir'}`} onClick={() => surChangement(liste.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      <datalist id="suggestions-loisirs">{SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
      <button className="lien" onClick={() => surChangement([...liste, { nom: '', frequence: '' }])}>+ Ajouter un loisir ou un sport</button>
    </div>
  )
}
