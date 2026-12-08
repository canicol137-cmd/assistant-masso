// Une question de santé : Oui / Non + précisions si Oui
export default function QuestionSante({ q, reponse = {}, surChangement }) {
  const changer = (champs) => surChangement({ ...reponse, ...champs })
  return (
    <div className={'question-sante' + (reponse.oui === true ? ' oui' : '')}>
      <p>{q.texte}</p>
      <div className="choix petit">
        <button className={reponse.oui === false ? 'choisi' : ''} onClick={() => changer({ oui: false })}>Non</button>
        <button className={reponse.oui === true ? 'choisi' : ''} onClick={() => changer({ oui: true })}>Oui</button>
      </div>
      {reponse.oui === true && (
        <div className="precisions">
          {q.details?.map((d) => (
            <label key={d.id} className="case">
              <input type="checkbox" checked={reponse.details?.[d.id] === true}
                onChange={(e) => changer({ details: { ...reponse.details, [d.id]: e.target.checked } })} />
              {d.texte}
            </label>
          ))}
          {q.precision && (
            <label className="champ">
              {q.precision}
              <input value={reponse.precision ?? ''} onChange={(e) => changer({ precision: e.target.value })} />
            </label>
          )}
          {q.nombre && (
            <label className="champ">
              {q.nombre}
              <input inputMode="numeric" value={reponse.nombre ?? ''} onChange={(e) => changer({ nombre: e.target.value })} />
            </label>
          )}
        </div>
      )}
    </div>
  )
}

