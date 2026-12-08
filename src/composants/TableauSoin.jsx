// Le soin présenté comme un petit tableau facile à lire :
//   PROCUBITUS
//   Effleurages     général · en éventail
//                   📍 dos, trapèzes supérieurs · bilatéral
export default function TableauSoin({ sections }) {
  if (!sections?.length) return <p className="info">Coche des manœuvres et des régions : le soin apparaîtra ici.</p>
  return (
    <div className="tableau-soin">
      {sections.map((sec) => (
        <div key={sec.titre} className="soin-section">
          <p className="soin-titre">{sec.titre}</p>
          {sec.lignes.map((l, i) => (
            <div key={i} className="soin-ligne">
              <span className="soin-quoi">{l.quoi}</span>
              <span className="soin-detail">
                {l.comment && <span className="soin-comment">{l.comment}</span>}
                {(l.ou || l.cote) && (
                  <span className="soin-ou">📍 {[l.ou, l.cote].filter(Boolean).join(' · ')}</span>
                )}
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
