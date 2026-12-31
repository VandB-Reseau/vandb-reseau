import { useMemo } from 'react'
import Button from '@mui/material/Button'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Pastille } from '../../components/Social'
import { verifies, type Analyse } from '../etat'
import { aVerifier, pointer, ruptures } from '../rayon'
import type { Gamme } from '../useGamme'
import { Element, Petit, Repli, Suite, eur, n0 } from '../ui'
import { nomCourt } from './Changements'

// Avant l'analyse (Joseph, 31/12/2026) : les ruptures, puis les produits à vérifier en rayon. Deux lignes repliées, qui se passent et se
// reprennent où l'on en était.
const grand = { minHeight: 48 }
export function Ruptures({ g, A, univers, commander }: { g: Gamme; A: Analyse; univers: string[]; commander: () => void }) {
  const e = g.calcul.etat, l = useMemo(() => ruptures(A, e, univers), [A, e, univers])
  if (!l.length) return null
  return (
    <Repli carte titre={<Box component="span" sx={{ color: 'warning.dark' }}>En rupture ou presque ({n0(l.length)})</Box>} fin={`${eur(l.reduce((t, x) => t + x.ca, 0))} par mois`}>
      <Petit>Ventes hors taxes à perdre en 30 jours</Petit>
      <Suite label="En rupture ou presque" lignes={l.map(({ p, ca }) => (
        <Element key={p.key} titre={nomCourt(p.nom)} detail={`${n0(p.stk)} en stock, ${n0(p.p30)} ventes prévues en 30 jours`} fin={eur(ca)} />
      ))} />
      <Button variant="contained" onClick={commander} sx={{ ...grand, mt: 1.5 }}>Voir la commande</Button>
    </Repli>
  )
}

export function AVerifier({ g, A, univers }: { g: Gamme; A: Analyse; univers: string[] }) {
  const e = g.calcul.etat, l = useMemo(() => aVerifier(A, e, g.exports, univers), [A, e, g.exports, univers])
  const faits = useMemo(() => verifies(e, g.exports).filter(([, v]) => univers.includes(v.u)).sort((a, b) => Number(a[1].la) - Number(b[1].la)), [e, g.exports, univers]), absents = faits.filter(([, v]) => !v.la)
  if (!l.length && !faits.length) return null
  return (
    <Repli carte titre={l.length ? `À vérifier en rayon (${n0(l.length)})` : 'Rayon vérifié'} fin={l.length ? eur(l.reduce((t, p) => t + p.val, 0)) : undefined}>
      {l.length > 0 && <Petit>1 ou 2 bouteilles en stock, aucune vente</Petit>}
      <Suite label="À vérifier en rayon" lignes={l.map((p) => (
        <Element key={p.key} titre={nomCourt(p.nom)} detail={`${n0(p.stk - p.stb)} en stock, ${eur(p.val)}, ${p.ub}`}
          fin={g.ecriture && <Box sx={{ display: 'flex', gap: 1 }}>{([['Présent', true], ['Absent', false]] as const).map(([nom, la]) => <Button key={nom} variant="outlined" aria-label={`${nom} : ${p.nom}`} onClick={() => g.agir((n) => pointer(n, p, la), { message: `${nomCourt(p.nom)} : ${nom.toLowerCase()}.` })} sx={grand}>{nom}</Button>)}</Box>} />
      ))} />
      {faits.length > 0 && (
        <Repli titre={`Déjà vérifiés (${n0(faits.length)})`}>
          {absents.length > 0 && <Typography sx={{ fontWeight: 600 }}>{n0(absents.length)} à corriger dans la caisse, {eur(absents.reduce((t, [, v]) => t + v.v, 0))}</Typography>}
          <Suite label="Déjà vérifiés" lignes={faits.map(([k, v]) => (
            <Element key={k} titre={nomCourt(v.n)} detail={<Pastille ton={v.la ? 'vert' : 'orange'}>{v.la ? 'Présent' : 'Absent'}</Pastille>}
              fin={g.ecriture && <Button size="small" aria-label={`Revenir dessus : ${v.n}`} onClick={() => g.agir((n) => { delete n.rayon[k] })} sx={grand}>Revenir dessus</Button>} />
          ))} />
        </Repli>
      )}
    </Repli>
  )
}
