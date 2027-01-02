import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import GlobalStyles from '@mui/material/GlobalStyles'
import Typography from '@mui/material/Typography'
import type { Analyse, Etat } from '../etat'
import { GESTES, type GesteRecap, type LigneRecap, type RecapUnivers } from '../recap'
import { court, gestes, phrase, rangsDe, total, type Ligne, type Rang } from '../etages'
import { Barres, Bilan, gains, nomCourt, plafond, vers } from './Changements'
import { Petit, Repli, eur, jourMois, pc, s } from '../ui'

// La fiche d'un univers (Joseph, 31/12/2026, 14 h 03) : ce qu'il faut faire et pourquoi, dans le même ordre et avec les mêmes chiffres que « Ma
// gamme ». Une seule pour l'écran et le PDF ; à l'écran les familles se replient, sur le papier tout est ouvert.
const VERBES: Record<GesteRecap, string> = { arreter: 'Arrêter', ecarter: 'Ne pas recommander', remplacer: 'Remplacer', doubler: 'Doubler', ajouter: 'Ajouter', recommander: 'Recommander', baisser: 'Faire baisser' }
const TONS: Record<GesteRecap, string> = { arreter: 'warning.dark', ecarter: 'warning.dark', remplacer: 'text.primary', doubler: 'success.dark', ajouter: 'success.dark', recommander: 'success.dark', baisser: 'text.primary' }
const GRAS = { fontWeight: 700, breakAfter: 'avoid' } as const

// « Trop de références : 37 % des références pour 27 % des ventes »
const ecart = (x: Rang) => (x.part ? `${pc(x.part.pr)} des références pour ${pc(x.part.pc)} des ventes` : '')
const raison = (x: Rang) => (x.sens ? `${x.sens === 'trop' ? 'Trop de références' : 'Pas assez de références'} : ${ecart(x)}${x.suite}` : x.avis && x.part && x.part.pr < 1 ? `${x.avis} : ${ecart(x)}` : '')
const Pourquoi = ({ x }: { x: Rang }) => raison(x) ? <Typography sx={{ fontSize: '0.9375rem', fontWeight: x.sens ? 700 : 400, color: x.sens === 'trop' ? 'warning.dark' : x.sens === 'peu' ? 'success.dark' : 'text.secondary', breakAfter: 'avoid' }}>{raison(x)}</Typography> : null

export function Fiche({ x, papier }: { x: RecapUnivers; papier?: boolean }) {
  const L = x.cartes.map((c): Ligne => ({ un: x.un, c })), rayons = [...new Set(L.map((y) => y.c.zone))]
  const familles = rayons.map((z) => ({ z, l: rangsDe(L.filter((y) => y.c.zone === z), 2, x.un) })).map((r) => ({ ...r, bouge: r.l.filter((f) => gestes(f.C)), max: plafond(r.l) })), dites = familles.flatMap((r) => r.l), rien = familles.map((r) => ({ z: r.z, noms: r.l.filter((f) => !gestes(f.C)).map((f) => f.nom).join(', ') })).filter((r) => r.noms)
  const reste = x.lignes.filter((y) => !y.carte), m = total(L), noms = (sens: 'trop' | 'peu') => dites.filter((f) => f.sens === sens).map((f) => `${f.nom} (${ecart(f)})`).join(', ')
  return (
    <Box>
      {papier && <Typography component="h2" sx={{ fontWeight: 800, fontSize: '1.625rem', lineHeight: 1.2, borderBottom: '4px solid', borderColor: 'secondary.main', pb: 0.5, mb: 1 }}>{x.un}</Typography>}
      <Typography sx={{ fontWeight: 700 }}>{vers(m.refs, m.refsApres)} référence{s(m.refsApres)}</Typography>
      {phrase(x.cartes) && <><Petit>{phrase(x.cartes)}</Petit><Bilan m={m} C={x.cartes} /></>}
      {phrase(x.cartes) && (
        <Box sx={{ mb: 1.5 }}>
          <Typography component="h3" sx={GRAS}>Pourquoi changer</Typography>
          <Typography variant="body2">{noms('trop') || noms('peu') ? 'Pour que la part des références suive la part des ventes.' : 'Les familles ont leur bonne part. On change des produits, pas l’équilibre.'}</Typography>
          {noms('trop') && <Typography variant="body2"><b>Trop de références</b> : {noms('trop')}.</Typography>}
          {noms('peu') && <Typography variant="body2"><b>Pas assez de références</b> : {noms('peu')}.</Typography>}
        </Box>
      )}
      {familles.map((r) => r.bouge.length > 0 && (
        <Box key={r.z}>
          {rayons.length > 1 && r.z !== x.un && <Typography component="h3" sx={{ ...GRAS, fontWeight: 800, fontSize: '1.25rem', mt: 2 }}>{r.z}</Typography>}
          {r.bouge.map((f) => papier ? (
            <Box key={f.cle} component="section" aria-label={f.nom} sx={{ mt: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2, borderBottom: '2px solid', borderColor: 'text.primary', breakAfter: 'avoid' }}><Typography component="h3" sx={{ fontWeight: 800, fontSize: '1.25rem' }}>{f.nom}</Typography><Typography sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{vers(f.m.refs, f.m.refsApres)} référence{s(f.m.refsApres)}</Typography></Box>
              <Famille f={f} x={x} max={r.max} papier />
            </Box>
          ) : <Repli key={f.cle} titre={f.nom} fin={f.m.refs === f.m.refsApres ? court(f.C) : vers(f.m.refs, f.m.refsApres)}><Famille f={f} x={x} max={r.max} /></Repli>)}
        </Box>
      ))}
      {(['ajouter', 'recommander', 'baisser'] as GesteRecap[]).map((k) => {
        const l = reste.filter((y) => y.geste === k), titre = k === 'ajouter' ? 'Cœur de gamme à faire revenir' : GESTES[k]
        if (!l.length) return null
        return papier ? <Box key={k} component="section" aria-label={titre} sx={{ mt: 2.5 }}><Typography component="h3" sx={{ ...GRAS, fontWeight: 800, fontSize: '1.25rem', borderBottom: '2px solid', borderColor: 'text.primary' }}>{titre}</Typography><Lignes l={l} rayon papier deux /></Box>
          : <Repli key={k} titre={titre} fin={`${l.length}`}><Lignes l={l} rayon /></Repli>
      })}
      {rien.length > 0 && <Box sx={{ mt: 2, breakInside: 'avoid' }}><Typography component="h3" sx={GRAS}>Rien à changer</Typography>{rien.map((r) => <Typography key={r.z} variant="body2">{rayons.length > 1 && r.noms !== r.z ? `${r.z} : ` : ''}{r.noms}</Typography>)}</Box>}
    </Box>
  )
}

// Sur le papier, le titre et sa raison tiennent sur une ligne
const Tete = ({ papier, children }: { papier?: boolean; children: ReactNode }) => <Box sx={papier ? { display: 'flex', flexWrap: 'wrap', columnGap: 1.5, alignItems: 'baseline', breakAfter: 'avoid', breakInside: 'avoid' } : undefined}>{children}</Box>

function Famille({ f, x, max, papier }: { f: Rang; x: RecapUnivers; max: number; papier?: boolean }) {
  const besoins = rangsDe(f.l, 3, f.nom), gain = gains(f.m)
  return (
    <>
      {gain && <Typography sx={{ fontSize: '0.9375rem', mb: 0.5, breakAfter: 'avoid', ...(papier && { float: 'right', width: '26%', mt: 0.5, textAlign: 'right' }) }}>{papier ? gain.split(', ').map((g) => <Box component="span" key={g} sx={{ display: 'block' }}>{g}</Box>) : gain}</Typography>}
      <Box sx={{ maxWidth: 560, mt: papier ? 0.75 : 0, breakInside: 'avoid', breakAfter: 'avoid', '& *': { printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } }}><Barres x={f} max={max} /></Box>
      {besoins.filter((b) => gestes(b.C)).map((b) => {
        const niveaux = rangsDe(b.l, 4, b.nom).filter((n) => gestes(n.C)), seul = b.l.length === 1
        return (
          <Box key={b.cle} sx={{ mt: 1.5 }}>
            {(besoins.length > 1 || b.nom !== f.nom) && <Tete papier={papier}><Typography component="h4" sx={{ ...GRAS, fontSize: '1.0625rem' }}>{b.nom}, {vers(b.m.refs, b.m.refsApres)} référence{s(b.m.refsApres)}</Typography>{besoins.length > 1 && <Pourquoi x={b} />}</Tete>}
            {niveaux.map((n) => (
              <Box key={n.cle} sx={{ mt: 0.75 }}>
                <Tete papier={papier}>{!(seul && !n.detail) && <Typography component="h5" sx={{ ...GRAS, fontSize: '0.9375rem' }}>{n.nom}{n.detail && ` (${n.detail.replace(/^(Moins|De)/, (t) => t.toLowerCase())})`}{!seul && `, ${vers(n.m.refs, n.m.refsApres)}`}</Typography>}
                {!seul && n.sens && <Pourquoi x={n} />}</Tete>
                <Lignes l={x.lignes.filter((y) => n.C.some((c) => c.cle === y.carte))} papier={papier} />
              </Box>
            ))}
          </Box>
        )
      })}
    </>
  )
}

// Une ligne : quoi faire, sur quel produit, pourquoi ; sur le papier, une case pour le stylo
function Lignes({ l, rayon, papier, deux }: { l: LigneRecap[]; rayon?: boolean; papier?: boolean; deux?: boolean }) {
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, ...(deux && { columnCount: 2, columnGap: 3 }) }}>
      {l.map((y) => (
        <Box component="li" key={y.cle} sx={{ py: papier ? 0.5 : 0.75, borderBottom: '1px solid', borderColor: 'divider', breakInside: 'avoid', display: 'grid', columnGap: 1.5, alignItems: 'baseline', gridTemplateColumns: deux ? '12px minmax(0, 1fr)' : papier ? '12px 92px minmax(0, 1.15fr) minmax(0, 1fr)' : { xs: '96px minmax(0, 1fr)', md: '112px minmax(0, 1.15fr) minmax(0, 1fr)' } }}>
          {papier && <Box aria-hidden sx={{ width: 12, height: 12, border: '1px solid #000', alignSelf: 'start', mt: 0.5 }} />}
          {!deux && <Box component="span" sx={{ fontWeight: 700, fontSize: '0.875rem', color: TONS[y.geste] }}>{VERBES[y.geste]}</Box>}
          <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <Typography component="span" sx={{ display: 'block', fontWeight: 600, fontSize: '0.9375rem', lineHeight: 1.35 }}>{nomCourt(y.nom)}</Typography>
            {y.vers && <Typography component="span" sx={{ display: 'block', fontSize: '0.9375rem', lineHeight: 1.35 }}>→ {y.geste === 'remplacer' ? <b>{nomCourt(y.vers)}</b> : y.vers}</Typography>}
          </Box>
          <Typography component="span" sx={{ gridColumn: deux ? '2' : papier ? 'auto' : { xs: '2', md: 'auto' }, fontSize: '0.875rem', lineHeight: 1.35, color: 'text.secondary' }}>{rayon ? `${y.rayon}. ` : ''}{y.pourquoi}{y.geste === 'baisser' && y.valeur ? `, ${eur(y.valeur)} de trop` : ''}</Typography>
        </Box>
      ))}
    </Box>
  )
}

const A4 = <GlobalStyles styles={{ '@page': { size: 'A4', margin: '12mm' }, '@media print': { 'body, main': { background: '#fff !important', padding: '0 !important', margin: '0 !important' }, '.impression-seule': { display: 'none !important' } } }} />
export function Papier({ l, magasin, A, e, children }: { l: RecapUnivers[]; magasin: string; A: Analyse; e: Etat; children?: ReactNode }) {
  return (
    <Box data-papier sx={{ display: 'none', '@media print': { display: 'block', color: '#1d1d1b', zoom: 0.85, '& .tuiles': { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', '& > *': { gridColumn: 'auto !important' }, '& .MuiTypography-root:first-of-type': { fontSize: '1.125rem' } }, '& .MuiButtonBase-root': { display: 'none' }, '& .MuiCard-root': { boxShadow: 'none', border: 0, p: 0 } } }}>
      {A4}
      <Typography component="p" sx={{ fontWeight: 800, fontSize: '1.5rem', lineHeight: 1.2 }}>{magasin}</Typography>
      <Typography sx={{ mb: 2 }}>Ma gamme au {jourMois(A.auj, true)}, ventes du {jourMois(+new Date(e.deb), true)} au {jourMois(+new Date(e.fin), true)}</Typography>
      {children}
      {l.filter((x) => x.lignes.length).map((x, i) => <Box key={x.un} sx={{ breakBefore: i || children ? 'page' : 'auto' }}><Fiche x={x} papier /></Box>)}
    </Box>
  )
}
