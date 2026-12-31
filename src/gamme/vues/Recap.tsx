import { useEffect, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import DownloadOutlined from '@mui/icons-material/DownloadOutlined'
import EuroOutlined from '@mui/icons-material/EuroOutlined'
import LiquorOutlined from '@mui/icons-material/LiquorOutlined'
import PrintOutlined from '@mui/icons-material/PrintOutlined'
import SavingsOutlined from '@mui/icons-material/SavingsOutlined'
import VerifiedOutlined from '@mui/icons-material/VerifiedOutlined'
import { LigneVide } from '../../components/Section'
import { moteur as E, type Analyse } from '../etat'
import { telechargerRecap } from '../exportsExcel'
import { GESTES, recap, type GesteRecap, type LigneRecap, type RecapUnivers } from '../recap'
import type { Gamme } from '../useGamme'
import { nomCourt, PeriodeCourte } from './Changements'
import { Carte, Liste, Petit, Repli, Suite, Tableau, Tuile, eur, grilleTuiles, n0, s, signe } from '../ui'

// Le récap (Joseph, 31/12/2026) : la trésorerie, la marge et les références gagnées, puis la liste à imprimer ou à regarder. Rien à cocher.
const plus = (x: number) => (x > 0 ? '+' : x < 0 ? '−' : '') + n0(Math.abs(x))
const TOUT = 'tout'

export function Recap({ g, A, magasin }: { g: Gamme; A: Analyse; magasin: string }) {
  const e = g.calcul.etat, l = useMemo(() => recap(A, e, Object.keys(E.UNIV).filter((u) => A.un[u] && u !== 'Épicerie')), [A, e]), [papier, setPapier] = useState<string | null>(null)
  // Impression : la liste ouverte en entier, puis la fenêtre d'impression
  useEffect(() => {
    if (!papier) return
    const id = window.setTimeout(() => { window.print(); setPapier(null) }, 100)
    return () => window.clearTimeout(id)
  }, [papier])
  return (
    <Stack spacing={2}>
      <PeriodeCourte A={A} e={e} univers={l.map((x) => x.un)} />
      {(!papier || papier === TOUT) && <Gains l={l} />}
      <Carte titre="Ma liste" action={(
        <Box className="pas-a-l-impression" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button variant="contained" startIcon={<PrintOutlined />} onClick={() => setPapier(TOUT)} sx={{ minHeight: 48 }}>Imprimer</Button>
          <Button variant="outlined" startIcon={<DownloadOutlined />} onClick={() => telechargerRecap(A, l, magasin)} sx={{ minHeight: 48 }}>Excel</Button>
        </Box>
      )}>
        {l.filter((x) => !papier || papier === TOUT || papier === x.un).map((x) => (
          <Repli key={x.un} titre={x.un} fin={x.lignes.length ? `${n0(x.lignes.length)} ligne${s(x.lignes.length)}` : 'Rien'} force={!!papier}>
            {x.lignes.length ? <Gestes x={x} papier={!!papier} /> : <LigneVide>Rien à changer.</LigneVide>}
            {x.lignes.length > 0 && <Button className="pas-a-l-impression" startIcon={<PrintOutlined />} onClick={() => setPapier(x.un)} sx={{ minHeight: 48, mt: 1 }}>Imprimer {x.un}</Button>}
          </Repli>
        ))}
      </Carte>
    </Stack>
  )
}

function Gains({ l }: { l: RecapUnivers[] }) {
  const T = (k: 'tresorerie' | 'marge' | 'ca' | 'refs' | 'refsApres' | 'coeur' | 'coeurApres' | 'sort' | 'trop' | 'rachat') => l.reduce((t, x) => t + x[k], 0), ton = (x: number) => (x >= 0 ? 'vert' : 'orange')
  return (
    <Carte titre="Ce que tu gagnes" aide="gammeGains">
      <Box sx={{ ...grilleTuiles, '& > :first-of-type': { gridColumn: { xs: '1 / -1', md: 'auto' } }, '& > :nth-of-type(2)': { gridColumn: { xs: '1 / -1', md: 'auto' } } }}>
        <Tuile icone={<SavingsOutlined />} ton={ton(T('tresorerie'))} valeur={signe(T('tresorerie'))} libelle="de trésorerie, une fois" />
        <Tuile icone={<EuroOutlined />} ton={ton(T('marge'))} valeur={signe(T('marge'))} libelle={Math.round(T('ca')) > 0 ? `de marge par an, ${signe(T('ca'))} de ventes` : 'de marge par an'} />
        <Tuile icone={<LiquorOutlined />} valeur={plus(T('refsApres') - T('refs'))} libelle={`référence${s(Math.abs(T('refsApres') - T('refs')))}, ${n0(T('refsApres'))} au total`} />
        <Tuile icone={<VerifiedOutlined />} ton="vert" valeur={plus(T('coeurApres') - T('coeur'))} libelle={`cœur de gamme, ${n0(T('coeurApres'))} au total`} />
      </Box>
      <Box sx={{ mt: 2 }}>
        <Tableau label="Gains par univers" colonnes={['Univers', 'Trésorerie', 'Marge par an', 'Références', 'Dont cœur de gamme']} lignes={l.map((x) => ({ cle: x.un, cases: [<b key="u">{x.un}</b>, signe(x.tresorerie) || eur(0), signe(x.marge) || eur(0), `${n0(x.refs)}\u00a0→\u00a0${n0(x.refsApres)}`, `${n0(x.coeur)}\u00a0→\u00a0${n0(x.coeurApres)}`] }))} />
      </Box>
      <Repli titre="D’où vient la trésorerie">
        <Box component="dl" sx={{ m: 0, maxWidth: 560, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 1, '& dd': { m: 0, textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' } }}>
          {([['Produits arrêtés et remplacés', T('sort')], ['Stock au-dessus du maximum', T('trop')], ['Nouveaux produits et rayons à remplir', -T('rachat')], ['Total', T('tresorerie')]] as const).map(([k, v]) => <Box key={k} sx={{ display: 'contents' }}><Box component="dt" sx={{ fontWeight: k === 'Total' ? 700 : 400 }}>{k}</Box><dd>{signe(v) || eur(0)}</dd></Box>)}
        </Box>
      </Repli>
    </Carte>
  )
}

const TONS: Record<GesteRecap, string> = { arreter: 'warning.main', remplacer: 'primary.main', doubler: 'success.main', ajouter: 'success.main', recommander: 'success.main', baisser: 'text.disabled' }
function Gestes({ x, papier }: { x: RecapUnivers; papier: boolean }) {
  return (
    <Stack spacing={2.5} sx={{ '@media print': { display: 'block', columnCount: 3, columnGap: '8mm', '& h3': { mt: 1 } } }}>
      {(Object.keys(GESTES) as GesteRecap[]).map((k) => {
        const l = x.lignes.filter((y) => y.geste === k), lignes = l.map((y) => <Ligne key={y.cle} y={y} />)
        return l.length > 0 && (
          <Box key={k}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', pb: 0.75, borderBottom: '4px solid', borderColor: TONS[k], breakAfter: 'avoid' }}>
              <Typography component="h3" sx={{ fontWeight: 800, fontSize: '1.125rem' }}>{GESTES[k]}</Typography><Box component="span" sx={{ fontWeight: 800, fontSize: '1.125rem' }}>{n0(l.length)}</Box>
            </Box>
            {papier ? <Liste label={`${GESTES[k]} : ${x.un}`}>{lignes}</Liste> : <Suite label={`${GESTES[k]} : ${x.un}`} lignes={lignes} />}
          </Box>
        )
      })}
    </Stack>
  )
}
// Une case vide sur le papier, pour le stylo ; rien à l'écran
const Ligne = ({ y }: { y: LigneRecap }) => (
  <Box component="li" sx={{ py: 1, display: 'flex', gap: 1.5, alignItems: 'flex-start', breakInside: 'avoid', '@media print': { py: 0.5, fontSize: '9pt', '& p, & div': { fontSize: '9pt' } } }}>
    <Box aria-hidden sx={{ display: 'none', '@media print': { display: 'block', width: 12, height: 12, mt: 0.25, border: '1px solid #000', flexShrink: 0 } }} />
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{nomCourt(y.nom)}</Typography>
      {y.vers && <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>→ {y.geste === 'remplacer' ? nomCourt(y.vers) : y.vers}</Typography>}
      <Petit>{y.rayon}{y.stock !== undefined ? `, ${n0(y.stock)}\u00a0en\u00a0stock` : ''}</Petit>
    </Box>
    {y.valeur !== undefined && y.geste !== 'doubler' && <Box component="span" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{eur(y.valeur)}</Box>}
  </Box>
)
