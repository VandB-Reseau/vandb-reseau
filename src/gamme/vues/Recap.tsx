import { useEffect, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import DownloadOutlined from '@mui/icons-material/DownloadOutlined'
import EuroOutlined from '@mui/icons-material/EuroOutlined'
import LiquorOutlined from '@mui/icons-material/LiquorOutlined'
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined'
import SavingsOutlined from '@mui/icons-material/SavingsOutlined'
import VerifiedOutlined from '@mui/icons-material/VerifiedOutlined'
import { LigneVide } from '../../components/Section'
import { moteur as E, type Analyse } from '../etat'
import { telechargerRecap } from '../exportsExcel'
import { recap, type RecapUnivers } from '../recap'
import type { Gamme } from '../useGamme'
import { PeriodeCourte } from './Changements'
import { Fiche, Papier } from './Fiche'
import { Carte, Repli, Tableau, Tuile, eur, gainCa, grilleTuiles, jourMois, n0, s, signe } from '../ui'

// Le récap (Joseph, 31/12/2026) : la trésorerie, la marge et les références gagnées, puis la liste à imprimer ou à regarder. Rien à cocher.
const plus = (x: number) => (x > 0 ? '+' : x < 0 ? '−' : '') + n0(Math.abs(x))
const TOUT = 'tout'

export function Recap({ g, A, magasin }: { g: Gamme; A: Analyse; magasin: string }) {
  const e = g.calcul.etat, l = useMemo(() => recap(A, e, Object.keys(E.UNIV).filter((u) => A.un[u] && u !== 'Épicerie')), [A, e]), [papier, setPapier] = useState<{ un: string } | null>(null)
  // Le PDF : la même fiche que l'écran, ouverte en entier, mise en page A4. Elle reste cachée à l'écran : au téléphone, l'aperçu se dessine
  // après l'appel à print, et la retirer tout de suite donnerait une page blanche
  useEffect(() => {
    if (!papier) return
    const avant = document.title, nom = papier.un === TOUT ? '' : ` ${papier.un}`
    document.title = `Gamme ${magasin}${nom} ${jourMois(A.auj, true)}`
    const remettre = () => { document.title = avant; window.removeEventListener('afterprint', remettre) }
    window.addEventListener('afterprint', remettre)
    const id = window.setTimeout(() => window.print(), 100)
    return () => { window.clearTimeout(id); remettre() }
  }, [papier, magasin, A.auj])
  const vus = papier && papier.un !== TOUT ? l.filter((x) => x.un === papier.un) : l
  return (
    <>
      <Stack spacing={2} className={papier ? 'pas-a-l-impression' : undefined}>
        <PeriodeCourte A={A} e={e} univers={l.map((x) => x.un)} />
        <Gains l={l} />
        <Carte titre="Ma liste" action={(
          <Box className="pas-a-l-impression" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="contained" startIcon={<PictureAsPdfOutlined />} onClick={() => setPapier({ un: TOUT })} sx={{ minHeight: 48 }}>Télécharger en PDF</Button>
            <Button variant="outlined" startIcon={<DownloadOutlined />} onClick={() => telechargerRecap(A, l, magasin)} sx={{ minHeight: 48 }}>Excel</Button>
          </Box>
        )}>
          {l.map((x) => (
            <Repli key={x.un} titre={x.un} fin={x.lignes.length ? `${n0(x.lignes.length)} ligne${s(x.lignes.length)}` : 'Rien'}>
              {x.lignes.length ? <Fiche x={x} /> : <LigneVide>Rien à changer.</LigneVide>}
              {x.lignes.length > 0 && <Button className="pas-a-l-impression" startIcon={<PictureAsPdfOutlined />} onClick={() => setPapier({ un: x.un })} sx={{ minHeight: 48, mt: 1 }}>{x.un} en PDF</Button>}
            </Repli>
          ))}
        </Carte>
      </Stack>
      {papier && <Papier l={vus} magasin={magasin} A={A} e={e}>{papier.un === TOUT && <Gains l={l} />}</Papier>}
    </>
  )
}

const base = (x: RecapUnivers) => x.cartes.reduce((t, c) => t + c.ca, 0)
function Gains({ l }: { l: RecapUnivers[] }) {
  const T = (k: 'tresorerie' | 'marge' | 'ca' | 'refs' | 'refsApres' | 'coeur' | 'coeurApres' | 'sort' | 'trop' | 'rachat') => l.reduce((t, x) => t + x[k], 0), ton = (x: number) => (x >= 0 ? 'vert' : 'orange')
  return (
    <Carte titre="Ce que tu gagnes" aide="gammeGains">
      <Box className="tuiles" sx={{ ...grilleTuiles, '& > :first-of-type': { gridColumn: { xs: '1 / -1', md: 'auto' } }, '& > :nth-of-type(2)': { gridColumn: { xs: '1 / -1', md: 'auto' } } }}>
        <Tuile icone={<SavingsOutlined />} ton={ton(T('tresorerie'))} valeur={signe(T('tresorerie'))} libelle="de trésorerie, une fois" />
        <Tuile icone={<EuroOutlined />} ton={ton(T('marge'))} valeur={signe(T('marge'))} libelle={Math.round(T('ca')) > 0 ? `de marge par an, ${gainCa(T('ca'), l.reduce((t, x) => t + base(x), 0))}` : 'de marge par an'} />
        <Tuile icone={<LiquorOutlined />} valeur={plus(T('refsApres') - T('refs'))} libelle={`référence${s(Math.abs(T('refsApres') - T('refs')))}, ${n0(T('refsApres'))} au total`} />
        <Tuile icone={<VerifiedOutlined />} ton="vert" valeur={plus(T('coeurApres') - T('coeur'))} libelle={`cœur de gamme, ${n0(T('coeurApres'))} au total`} />
      </Box>
      <Box sx={{ mt: 2 }}>
        <Tableau label="Gains par univers" colonnes={['Univers', 'Trésorerie', 'CA par an', 'Marge par an', 'Références', 'Dont cœur de gamme']} lignes={l.map((x) => ({ cle: x.un, cases: [<b key="u">{x.un}</b>, signe(x.tresorerie) || eur(0), gainCa(x.ca, base(x)).replace(' de CA', ''), signe(x.marge) || eur(0), `${n0(x.refs)}\u00a0→\u00a0${n0(x.refsApres)}`, `${n0(x.coeur)}\u00a0→\u00a0${n0(x.coeurApres)}`] }))} />
      </Box>
      <Repli titre="D’où vient la trésorerie">
        <Box component="dl" sx={{ m: 0, maxWidth: 560, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: 1, '& dd': { m: 0, textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' } }}>
          {([['Produits arrêtés et remplacés', T('sort')], ['Stock au-dessus du maximum', T('trop')], ['Nouveaux produits et rayons à remplir', -T('rachat')], ['Total', T('tresorerie')]] as const).map(([k, v]) => <Box key={k} sx={{ display: 'contents' }}><Box component="dt" sx={{ fontWeight: k === 'Total' ? 700 : 400 }}>{k}</Box><dd>{signe(v) || eur(0)}</dd></Box>)}
        </Box>
      </Repli>
    </Carte>
  )
}
