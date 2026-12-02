// Échelle de 0 à 10 (stress, inconfort) : 11 petits boutons, un seul toucher.
export default function Echelle({ libelle, valeur, surChangement }) {
  return (
    <div className="champ">
      {libelle}{valeur != null && <strong> : {valeur}/10</strong>}
      <div className="echelle">
        {Array.from({ length: 11 }, (_, n) => (
          <button key={n} className={valeur === n ? 'choisi' : ''} onClick={() => surChangement(n)} aria-label={`${n} sur 10`}>{n}</button>
        ))}
      </div>
    </div>
  )
}
