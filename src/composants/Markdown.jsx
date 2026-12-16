// Affiche un petit texte Markdown (titres, listes, tableaux, gras, liens) — sans HTML brut (sécuritaire).
const enLigne = (texte, cle = 'x') => {
  const morceaux = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s)|]+)/g
  let dernier = 0, m, i = 0
  while ((m = re.exec(texte))) {
    if (m.index > dernier) morceaux.push(texte.slice(dernier, m.index))
    const t = m[0]
    const k = `${cle}-${i++}`
    if (t.startsWith('**')) morceaux.push(<strong key={k}>{t.slice(2, -2)}</strong>)
    else if (t.startsWith('`')) morceaux.push(<code key={k}>{t.slice(1, -1)}</code>)
    else if (t.startsWith('[')) {
      const [, txt, url] = t.match(/\[([^\]]+)\]\(([^)]+)\)/)
      morceaux.push(<a key={k} href={url} target="_blank" rel="noreferrer">{txt}</a>)
    } else morceaux.push(<a key={k} href={t} target="_blank" rel="noreferrer">{t}</a>)
    dernier = m.index + t.length
  }
  if (dernier < texte.length) morceaux.push(texte.slice(dernier))
  return morceaux
}

export default function Markdown({ texte }) {
  const lignes = texte.replace(/\r/g, '').split('\n')
  const blocs = []
  let i = 0
  while (i < lignes.length) {
    const l = lignes[i]
    const k = `b${i}`
    if (!l.trim()) { i++; continue }
    if (/^---+$/.test(l.trim())) { blocs.push(<hr key={k} />); i++; continue }
    const titre = l.match(/^(#{1,3})\s+(.*)/)
    if (titre) {
      const T = ['h2', 'h3', 'h4'][titre[1].length - 1]
      blocs.push(<T key={k}>{enLigne(titre[2], k)}</T>); i++; continue
    }
    if (l.startsWith('|')) {
      const rangs = []
      while (i < lignes.length && lignes[i].startsWith('|')) { rangs.push(lignes[i]); i++ }
      const cellules = (r) => r.split('|').slice(1, -1).map((c) => c.trim())
      const [entete, , ...corps] = rangs
      blocs.push(
        <div key={k} className="defile-horizontal">
          <table className="tableau-doc">
            <thead><tr>{cellules(entete).map((c, j) => <th key={j}>{enLigne(c, `${k}h${j}`)}</th>)}</tr></thead>
            <tbody>{corps.map((r, n) => <tr key={n}>{cellules(r).map((c, j) => <td key={j}>{enLigne(c, `${k}${n}${j}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      )
      continue
    }
    if (/^(\s*[-*]|\s*\d+\.)\s+/.test(l)) {
      const numerote = /^\s*\d+\./.test(l)
      const items = []
      while (i < lignes.length && /^(\s*[-*]|\s*\d+\.)\s+/.test(lignes[i])) { items.push(lignes[i].replace(/^(\s*[-*]|\s*\d+\.)\s+/, '')); i++ }
      const L = numerote ? 'ol' : 'ul'
      blocs.push(<L key={k} className="liste-doc">{items.map((t, j) => <li key={j}>{enLigne(t, `${k}${j}`)}</li>)}</L>)
      continue
    }
    if (l.startsWith('>')) {
      const cit = []
      while (i < lignes.length && lignes[i].startsWith('>')) { cit.push(lignes[i].replace(/^>\s?/, '')); i++ }
      blocs.push(<p key={k} className="info">{cit.map((c, j) => <span key={j}>{enLigne(c, `${k}${j}`)}<br /></span>)}</p>)
      continue
    }
    const para = []
    while (i < lignes.length && lignes[i].trim() && !/^(#|\||>|---|\s*[-*]\s|\s*\d+\.\s)/.test(lignes[i])) { para.push(lignes[i]); i++ }
    blocs.push(<p key={k}>{enLigne(para.join(' '), k)}</p>)
  }
  return <div className="document">{blocs}</div>
}
