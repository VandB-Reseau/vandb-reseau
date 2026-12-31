import { useMemo, useRef, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import BalanceOutlined from '@mui/icons-material/BalanceOutlined'
import EuroOutlined from '@mui/icons-material/EuroOutlined'
import FavoriteOutlined from '@mui/icons-material/FavoriteOutlined'
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined'
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined'
import SavingsOutlined from '@mui/icons-material/SavingsOutlined'
import VerifiedOutlined from '@mui/icons-material/VerifiedOutlined'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import { Pastille } from '../../components/Social'
import { MIXTE, cartesDe, mix, type CarteBesoin } from '../detail'
import { moteur as E, estSignature, garderAncien, nomRef, retirerSignature, signer, type Analyse, type Etat, type Produit } from '../etat'
import { penche, surDeux } from '../reequilibre'
import { AU_BAR, GRANDS_CRUS, NIVEAUX, dire, horsRayon } from '../ub'
import type { Gamme } from '../useGamme'
import { Carte, Mesure, Motif, Petit, Repli, Suite, Tuile, eur, grilleTuiles, n0, pc, rythmeVentes, dureeVentes, gainCa, s, signe } from '../ui'

// Ce qui change dans la gamme, en une page (Joseph, 30/12/2026) : les barres références, stock et ventes à chaque étage, du magasin à
// l'unité de besoin, les changements écrits à côté, puis la liste des références. Ni étapes, ni dessins, ni blocs de couleur.
type Geste = 'arreter' | 'ecarter' | 'remplacer' | 'doubler' | 'ajouter'
const ORDRE: Geste[] = ['arreter', 'ecarter', 'remplacer', 'doubler', 'ajouter'], TITRES: Record<Geste, string> = { arreter: 'À arrêter', ecarter: 'À ne pas recommander', remplacer: 'À remplacer', doubler: 'À doubler', ajouter: 'À ajouter' }
export interface Ligne { un: string; c: CarteBesoin }
const nombre = (c: CarteBesoin, k: Geste) => (k === 'ajouter' ? c.ajouter : c[k].length)
const accorde = (n: number, un: string) => `${n0(n)} ${un}${s(n)}`
export const vers = (a: number, b: number) => (a === b ? n0(a) : `${n0(a)}\u00a0→\u00a0${n0(b)}`)
const Nom = ({ children }: { children: ReactNode }) => <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{children}</Typography>
const rang = { py: 1.25, display: 'flex', gap: 1.5, alignItems: 'center' } as const
const DEUX = '2 places en linéaire'
// Les changements s'écrivent, en une ligne
export const phrase = (C: CarteBesoin[]) => ORDRE.map((k) => [k, somme(C, (c) => nombre(c, k))] as const).filter(([, n]) => n).map(([k, n]) => `${n0(n)} ${TITRES[k].toLowerCase()}`).join(', ')
const somme = <T,>(l: T[], f: (x: T) => number) => l.reduce((t, x) => t + f(x), 0)
// Ce qu'on y gagne, à chaque étage : la somme des lignes d'en dessous
export const gains = (m: Total) => [Math.round(m.gca) > 0 && gainCa(m.gca, m.ca), Math.round(m.marge) && `${signe(m.marge)} de marge par an`, Math.round(m.rendu) > 0 && `${eur(m.rendu)} de stock récupéré`].filter(Boolean).join(', ')
const liste = { listStyle: 'none', m: 0, p: 0, '& > li + li': { borderTop: '1px solid', borderColor: 'divider' } } as const

const ARTICLES: Record<string, string> = { Bière: 'la bière', Vin: 'le vin', Spiritueux: 'les spiritueux', 'Sans alcool et softs': 'le sans alcool et les softs' }
// Une période courte trompe (Joseph, 31/12/2026) : on propose quand même, et on dit que c'est à confirmer
export function PeriodeCourte({ A, e, univers }: { A: Analyse; e: Etat; univers: string[] }) {
  const courts = univers.map((u) => [u, E.aJuger(u === 'Vin' ? 'vin' : u === 'Spiritueux' ? 'spi' : u === 'Bière' ? 'biere' : 'sa', e)] as const).filter(([u, j]) => u !== 'Épicerie' && A.un[u] && A.jours < j)
  if (!courts.length) return null
  const debut = `Tes ventes couvrent ${dureeVentes(A.jours)}.`
  return <Alert severity="warning">{A.jours < 28 ? `${debut} Il en faut au moins un mois pour proposer des changements.` : `${debut} Propositions à confirmer pour ${courts.map(([u, j]) => `${ARTICLES[u]} (${n0(j / 30)} mois conseillés)`).join(', ')}.`}</Alert>
}
export function Changements({ g, A, univers }: { g: Gamme; A: Analyse; univers: string[] }) {
  const e = g.calcul.etat, L = useMemo(() => univers.flatMap((un) => cartesDe(A, e, un).map((c): Ligne => ({ un, c }))), [A, e, univers])
  return (
    <>
      <PeriodeCourte A={A} e={e} univers={univers} />
      <Explorer g={g} A={A} univers={univers} L={L} />
    </>
  )
}

// L'analyse : un étage à la fois, dans l'arbre des unités de besoin (Joseph, 31/12/2026, 12 h 41 et 12 h 49) : univers, rayon, famille,
// sous-famille, format ou niveau de prix, produits. À chaque étage la part des références se compare à celle des ventes, et une ligne montre
// d'avance les lignes que l'on trouve en l'ouvrant, avec les mêmes chiffres. Un étage où il n'y a qu'un choix se passe.
interface Total { places: number; apres: number; refs: number; refsApres: number; stock: number; ca: number; marge: number; gca: number; rendu: number; coeur: number; coeurApres: number }
export const total = (l: Ligne[]): Total => { const t = (f: (c: CarteBesoin) => number) => somme(l, (x) => f(x.c)); return { places: t((c) => c.avant), apres: t((c) => c.apres), refs: t((c) => c.refs), refsApres: t((c) => c.refsApres), stock: t((c) => somme(c.produits, (p) => p.val)), ca: t((c) => c.ca), marge: t((c) => c.marge), gca: t((c) => c.gca), rendu: t((c) => c.stock), coeur: t((c) => c.coeur), coeurApres: t((c) => c.coeurApres) } }
export interface Rang { cle: string; nom: string; detail: string; m: Total; C: CarteBesoin[]; l: Ligne[]; part: { pr: number; pa: number; ps: number; pc: number } | null; sens: 'trop' | 'peu' | null; avis: string; cave: boolean }
type Chemin = (string | null)[]
const ETAGES: ((x: Ligne) => string)[] = [(x) => x.un, (x) => (x.un === 'Bière' ? x.c.zone : ''), (x) => x.c.famille, (x) => x.c.besoin, (x) => String(x.c.niveau)]
const FEUILLE = ETAGES.length, nomEtage = (i: number, cle: string) => (i === 4 ? NIVEAUX[Number(cle)] : cle)
const ORDRE_PRIX = [0, 1, 2, 4, 3] // de l'entrée de gamme aux grands crus
// Descendre tant qu'il n'y a qu'un choix ; un choix qui n'existe plus (produit gardé, fichier remplacé) ramène à l'étage d'au-dessus
function suivre(l: Ligne[], de: number, voulu: Chemin): [number, Ligne[], [number, string][]] {
  const pas: [number, string][] = []
  let ici = l, i = de
  for (; i < FEUILLE; i++) {
    const v = voulu[i], cles = new Set(ici.map(ETAGES[i]))
    if (v != null && cles.has(v)) { ici = ici.filter((x) => ETAGES[i](x) === v); pas.push([i, v]) } else if (cles.size > 1 || v != null) break
  }
  return [i, ici, pas]
}
// Les lignes d'un étage. Les univers et les rayons de la bière ne se prennent pas de place entre eux : ni trop, ni pas assez
export function rangsDe(ici: Ligne[], etage: number, dessus: string): Rang[] {
  const meubles = ici.filter((x) => !horsRayon(x.c.zone)), T = total(meubles.length ? meubles : ici)
  const l = [...new Set(ici.map(ETAGES[etage]))].map((cle): Rang => {
    const G = ici.filter((x) => ETAGES[etage](x) === cle), C = G.map((x) => x.c), m = total(G), un = G[0].un, cru = etage === 2 && horsRayon(cle), compare = etage > 1 && !cru && T.ca > 0
    const sens = compare && !horsRayon(C[0].zone) ? penche(m.places, T.places, m.ca / T.ca) : null, d = m.apres - m.places, D = T.apres - T.places
    const avis = !compare || horsRayon(C[0].zone) ? '' : sens === 'trop' ? `Trop de références pour ses ventes${phrase(C) ? '' : ', toutes à garder'}` : sens === 'peu' ? `Pas assez de références pour ses ventes${phrase(C) ? '' : ', faute de place'}` : d && Math.sign(d) === Math.sign(D) ? `Bonne part, suit « ${dessus} »` : 'Bonne part'
    return {
      cle, nom: nomEtage(etage, cle), m, C, l: G, sens, avis, cave: un === MIXTE, detail: [cru && (cle === AU_BAR ? 'Jamais vendu à la cave' : 'Hors meubles vin'), etage === 4 && C[0].prix].filter(Boolean).join(', '),
      part: cru ? null : { pr: m.places / (T.places || 1), pa: m.apres / (T.apres || 1), ps: m.stock / (T.stock || 1), pc: m.ca / (T.ca || 1) },
    }
  })
  if (etage === 4) return l.sort((a, b) => ORDRE_PRIX.indexOf(Number(a.cle)) - ORDRE_PRIX.indexOf(Number(b.cle)))
  // Ce qui change le plus d'abord ; les grands crus, à part, après les meubles
  return etage ? l.sort((a, b) => Number(horsRayon(a.cle)) - Number(horsRayon(b.cle)) || Math.abs(b.m.apres - b.m.places) - Math.abs(a.m.apres - a.m.places) || gestes(b.C) - gestes(a.C) || b.m.ca - a.m.ca) : l
}
// Ce qu'on trouve en ouvrant une ligne : les 5 premières lignes qui changent, telles quelles ; au dernier étage, les produits
export const gestes = (C: CarteBesoin[]) => somme(ORDRE, (k) => somme(C, (c) => nombre(c, k)))
export const court = (C: CarteBesoin[]) => { const n = gestes(C); return ORDRE.some((k) => somme(C, (c) => nombre(c, k)) === n) ? phrase(C) : accorde(n, 'changement') }
interface Apercu { nom: string; par?: string; fin: string; geste?: Geste }
function apercu(r: Rang, etage: number): Apercu[] {
  const [e, ici, pas] = suivre(r.l, etage + 1, [])
  if (e < FEUILLE) return rangsDe(ici, e, pas.length ? nomEtage(...pas.at(-1)!) : r.nom).filter((x) => phrase(x.C)).map((x) => ({ nom: x.nom, fin: x.m.refs === x.m.refsApres ? court(x.C) : vers(x.m.refs, x.m.refsApres) }))
  return r.C.flatMap((c): Apercu[] => [...c.arreter.map((p) => ({ geste: 'arreter' as const, nom: nomBref(p.nom), fin: eur(p.val) })), ...c.ecarter.map((p) => ({ geste: 'ecarter' as const, nom: nomBref(p.nom), fin: '' })), ...c.remplacer.map((x) => ({ geste: 'remplacer' as const, nom: nomBref(x.p.nom), par: nomBref(x.par), fin: '' })), ...c.doubler.map((p) => ({ geste: 'doubler' as const, nom: nomBref(p.nom), fin: '' })),
    ...c.idees.map((x) => ({ geste: 'ajouter' as const, nom: nomBref(nomRef(x.c)), fin: '' })), ...(c.ajouter > c.idees.length ? [{ geste: 'ajouter' as const, nom: `${accorde(c.ajouter - c.idees.length, 'référence')} à ton choix`, fin: '' }] : [])])
}
const VERBES: Record<Geste, string> = { arreter: 'Arrêter', ecarter: 'Ne pas recommander', remplacer: 'Remplacer', doubler: 'Doubler', ajouter: 'Ajouter' }
// Le nom d'un produit en une ligne : ni degré, ni étui
const nomBref = (nom: string) => nomCourt(nomCourt(nom).replace(/\s*\+\s*(é|e)?(tui|tube)\b/gi, '').replace(/\s*\d+([.,]\d+)?\s?%/g, ''))

// Un écart entre les références et les ventes se voit à la couleur (Joseph, 30/12/2026) : orange, trop de références ; vert, pas assez
export const Barres = ({ x, max }: { x: Rang; max: number }) => x.part && (
  <Box component="span" sx={{ display: 'grid', gap: 0.5 }}>
    <Mesure nom="Références" part={x.part.pr} vers={x.part.pa} max={max} ton={x.sens === 'trop' ? 'warning.main' : 'text.disabled'} /><Mesure nom={x.cave ? 'Ventes cave (€)' : 'Ventes (€)'} part={x.part.pc} max={max} ton={x.sens === 'peu' ? 'success.main' : 'text.secondary'} /><Mesure nom="Stock (€)" part={x.part.ps} max={max} ton="text.primary" />
    {x.avis && <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: x.sens ? 700 : 400, color: x.sens === 'trop' ? 'warning.dark' : x.sens === 'peu' ? 'success.dark' : 'text.secondary' }}>{x.avis}</Box>}
  </Box>
)
export const plafond = (l: Rang[]) => Math.max(0.01, ...l.flatMap((x) => (x.part ? [x.part.pr, x.part.pa, x.part.ps, x.part.pc] : [])))
function Rangee({ x, etage, max, onClick }: { x: Rang; etage: number; max: number; onClick: () => void }) {
  const a = apercu(x, etage), gain = gains(x.m)
  return (
    <ButtonBase onClick={onClick} aria-label={x.nom} sx={{ width: '100%', py: 2, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 24px', gap: 1, alignItems: 'center', textAlign: 'left', fontFamily: 'inherit', fontSize: '1rem' }}>
      <Box component="span" sx={{ display: 'grid', columnGap: 4, rowGap: 1, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1.2fr)' } }}>
        <span>
          <Box component="span" sx={{ display: 'block', fontWeight: 700, fontSize: '1.0625rem' }}>{x.nom}</Box>
          <Box component="span" sx={{ display: 'block', fontWeight: 600 }}>{vers(x.m.refs, x.m.refsApres)} référence{s(x.m.refsApres)}</Box>
          {x.detail && <Box component="span" sx={{ display: 'block', fontSize: '0.875rem', color: 'text.secondary' }}>{x.detail}</Box>}
          {gain && <Box component="span" sx={{ display: 'block', fontSize: '0.9375rem' }}>{gain}</Box>}
        </span>
        <Barres x={x} max={max} />
        {a.length > 0 && (
          <Box component="span" sx={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: a[0].geste ? '96px minmax(0, 1fr) auto' : 'minmax(0, 1fr) auto', maxWidth: 560, columnGap: 1.5, rowGap: 0.5, pl: 1.5, borderLeft: '3px solid', borderColor: 'divider', lineHeight: 1.5, fontSize: '0.9375rem' }}>
            {a.slice(0, 5).map((y, i) => <Box component="span" key={i} sx={{ display: 'contents' }}>{y.geste && <Box component="span" sx={{ color: 'text.secondary' }}>{VERBES[y.geste]}</Box>}<Box component="span" sx={{ minWidth: 0 }}><Box component="span" sx={uneLigne}>{y.nom}</Box>{y.par && <Box component="span" sx={{ ...uneLigne, fontSize: '0.875rem', color: 'text.secondary' }}>→ {y.par}</Box>}</Box><Box component="span" sx={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>{y.fin}</Box></Box>)}
            {a.length > 5 && <Box component="span" sx={{ gridColumn: '1 / -1', color: 'text.secondary' }}>et {accorde(a.length - 5, 'autre')}</Box>}
          </Box>
        )}
      </Box>
      <ChevronRightOutlined aria-hidden sx={{ color: 'text.secondary' }} />
    </ButtonBase>
  )
}
const Fleche = ({ a, b }: { a: string; b: string }) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{a === b ? a : `${a}\u00a0→\u00a0${b}`}</Box>
export function Bilan({ m, C }: { m: Total; C: CarteBesoin[] }) {
  const avant = mix(C, 'avant'), apres = mix(C, 'apres')
  return (
    <Box className="tuiles" sx={{ ...grilleTuiles, my: 1.5, '& > .large': { gridColumn: { xs: '1 / -1', md: 'auto' } } }}>
      {C.length > 1 && avant !== null && apres !== null && <Box className="large" sx={{ display: 'grid' }}><Tuile icone={<BalanceOutlined />} ton="vert" valeur={<Fleche a={pc(avant)} b={pc(apres)} />} libelle="de la gamme suit les ventes" /></Box>}
      <Tuile icone={<EuroOutlined />} ton={m.marge >= -0.5 ? 'vert' : 'orange'} valeur={signe(m.marge) || eur(0)} libelle={Math.round(m.gca) > 0 ? `de marge par an, ${gainCa(m.gca, m.ca)}` : 'de marge par an'} />
      <Tuile icone={<SavingsOutlined />} ton="vert" valeur={eur(m.rendu)} libelle="de stock récupéré" />
      <Box className="large" sx={{ display: 'grid' }}><Tuile icone={<VerifiedOutlined />} ton="vert" valeur={<Fleche a={n0(m.coeur)} b={n0(m.coeurApres)} />} libelle="références cœur de gamme" /></Box>
    </Box>
  )
}
function Explorer({ g, A, univers, L }: { g: Gamme; A: Analyse; univers: string[]; L: Ligne[] }) {
  const [chemin, setChemin] = useState<Chemin>(univers.length === 1 ? [univers[0]] : []), [tout, setTout] = useState(false), haut = useRef<HTMLDivElement>(null)
  const aller = (n: Chemin) => { setChemin(n); setTout(false); requestAnimationFrame(() => { haut.current?.scrollIntoView({ block: 'start' }); haut.current?.focus({ preventScroll: true }) }) }
  const [etage, ici, pas] = suivre(L, 0, chemin), feuille = etage === FEUILLE
  const jusqua = (i: number, v?: string) => { const n: Chemin = Array(i).fill(null); for (const [k, x] of pas) if (k < i) n[k] = x; return v === undefined ? n : [...n, v] }
  const racine = univers.length > 1, nommes = pas.filter(([, v]) => v), noms = nommes.map(([i, v]) => nomEtage(i, v)), titre = noms.at(-1) ?? 'Tout le magasin', dessus = noms.length > 1 ? noms.at(-2)! : racine && noms.length ? 'Tout le magasin' : null
  const rangs = feuille ? [] : rangsDe(ici, etage, titre), m = total(ici), max = plafond(rangs), vus = tout || rangs.length < 8 ? rangs : rangs.slice(0, 6), C = ici.map((x) => x.c), crus = etage < 3 ? somme(C, (c) => (c.zone === GRANDS_CRUS ? c.refs : 0)) : 0
  // Au dernier étage, la même ligne que celle qu'on vient d'ouvrir
  const [dernier, choisi] = nommes.at(-1) ?? [0, ''], ligne = feuille && dernier > 1 ? rangsDe(suivre(L, 0, jusqua(dernier))[1], dernier, dessus ?? '').find((x) => x.cle === choisi) : undefined
  const remplaces = new Map(C.flatMap((c) => c.remplacer.map((x) => [x.p.key, x.par] as const))), cles = (k: 'arreter' | 'ecarter' | 'doubler') => new Set(C.flatMap((c) => c[k].map((p) => p.key))), arretes = cles('arreter'), ecartes = cles('ecarter'), doubles = cles('doubler'), produits = C.flatMap((c) => c.produits).sort((a, b) => b.cg - a.cg || b.val - a.val)
  return (
    <Box ref={haut} tabIndex={-1} sx={{ scrollMarginTop: 72, outline: 'none' }}>
      <Carte titre="Ma gamme" aide="gammeAnalyse">
        {dessus && <ButtonBase onClick={() => aller(jusqua(nommes.at(-1)![0]))} aria-label={`Revenir à ${dessus}`} sx={{ minHeight: 48, gap: 0.5, fontFamily: 'inherit', fontSize: '1rem', fontWeight: 600 }}><ArrowBackOutlined aria-hidden fontSize="small" />{dessus}</ButtonBase>}
        <Typography component="h3" sx={{ fontWeight: 800, fontSize: '1.375rem', lineHeight: 1.25 }}>{titre}</Typography>
        {noms.length > 2 && <Petit>{noms.slice(1, -1).join(', ')}</Petit>}
        {feuille && C[0]?.prix && <Petit>{C[0].prix}</Petit>}
        <Typography sx={{ fontWeight: 600 }}>{vers(m.refs, m.refsApres)} référence{s(m.refsApres)}{crus > 0 && titre !== GRANDS_CRUS ? `, dont ${accorde(crus, 'grand cru').replace('grand ', crus > 1 ? 'grands ' : 'grand ')} à part` : ''}</Typography>
        <Petit>{phrase(C) || (etage ? 'Aucun changement proposé' : 'Ta gamme est bien dosée. Rien à changer.')}</Petit>
        {phrase(C) && <Bilan m={m} C={C} />}
        {ligne?.part && <Box sx={{ maxWidth: 560, mt: 1 }}><Barres x={ligne} max={plafond([ligne])} /></Box>}
        {rangs.length > 0 && <Box component="ul" aria-label={titre} sx={liste}>{vus.map((x) => <li key={x.cle}><Rangee x={x} etage={etage} max={max} onClick={() => aller(jusqua(etage, x.cle))} /></li>)}</Box>}
        {rangs.length > 7 && <ButtonBase onClick={() => setTout((t) => !t)} sx={{ minHeight: 48, fontWeight: 700, fontFamily: 'inherit', fontSize: '1rem' }}>{tout ? 'Voir moins' : `Voir les ${n0(rangs.length - 6)} autres`}</ButtonBase>}
        {feuille && ([[TITRES.arreter, 'warning.main', (p) => arretes.has(p.key)], [TITRES.ecarter, 'warning.main', (p) => ecartes.has(p.key)], [TITRES.remplacer, 'primary.main', (p) => remplaces.has(p.key)], [TITRES.doubler, 'success.main', (p) => doubles.has(p.key)], [TITRES.ajouter, 'success.main', null], ['À garder', '', (p) => !arretes.has(p.key) && !ecartes.has(p.key) && !remplaces.has(p.key) && !doubles.has(p.key)]] as [string, string, ((p: Produit) => boolean) | null][]).map(([nom, ton, est]) => {
          const l = est ? produits.filter(est) : [], n = est ? l.length : somme(C, (c) => c.ajouter)
          const L = est && <Suite label={`${nom} : ${titre}`} lignes={l.map((p) => <Reference key={p.key} g={g} A={A} p={p} par={remplaces.get(p.key)} arrete={arretes.has(p.key)} double={doubles.has(p.key)} />)} />
          // Ce qui reste ne demande rien : une ligne repliée, le détail si besoin (Joseph, 30/12/2026)
          if (nom === 'À garder') return n > 0 && <Box key={nom} sx={{ pt: 3 }}><Repli titre={`${nom} (${n0(n)})`}>{L}</Repli></Box>
          return n > 0 && <Box key={nom} sx={{ pt: 3 }}><Section nom={nom} n={n} ton={ton} />{L || <Ajouts C={C} />}</Box>
        })}
      </Carte>
    </Box>
  )
}

// Le titre d'une liste de produits, qui se voit en faisant défiler : grand, compté, souligné de la couleur du geste
const Section = ({ nom, n, ton }: { nom: string; n: number; ton: string }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', pb: 0.75, borderBottom: '4px solid', borderColor: ton }}>
    <Typography component="h4" sx={{ fontWeight: 800, fontSize: '1.25rem', lineHeight: 1.3 }}>{nom}</Typography><Box component="span" sx={{ fontWeight: 800, fontSize: '1.25rem' }}>{n0(n)}</Box>
  </Box>
)
function Ajouts({ C }: { C: CarteBesoin[] }) {
  const libres = C.reduce((t, c) => t + c.ajouter - c.idees.length, 0), quand = C[0].quand
  return (
    <>
      {quand && <Box sx={{ pt: 1 }}><Pastille ton="gris">{`À faire en ${quand}`}</Pastille></Box>}
      <Suite label={`À ajouter : ${dire(C[0].famille, C[0].besoin)}`} lignes={[...C.flatMap((c) => c.idees).map((x) => <Box component="li" key={x.c.code} sx={rang}><Box><Nom>{nomCourt(nomRef(x.c))}</Nom><Petit>Cœur de gamme, {eur(x.c.pvc)}</Petit></Box></Box>), ...(libres > 0 ? [<Box component="li" key="libres" sx={rang}><Nom>{accorde(libres, 'référence')} à ton choix</Nom></Box>] : [])]} />
    </>
  )
}
// Le nom sans ce qui l'alourdit : appellation, millésime, majuscules ; le nom complet s'ouvre au toucher
const PETITS = /^(de|du|des|la|le|les|et|en|sur|d|l)$/i
export function nomCourt(nom: string): string {
  const x = nom.replace(/\b(AOP|AOC|IGP|VDF|NM|CB|19\d\d|20\d\d(\*\d\d)?)\b/gi, ' ').replace(/\s\+\s*$/, '').replace(/\s+-\s*$/, '').replace(/\s{2,}/g, ' ').replace(/ - (?=- )/g, ' ').replace(/^[\s-]+|[\s+-]+$/g, '')
  if (!x) return nom
  return (x === x.toUpperCase() ? x.toLowerCase().replace(/[\p{L}\d]+/gu, (m, k: number) => (k && PETITS.test(m) ? m : m[0].toUpperCase() + m.slice(1))) : x)
}
const uneLigne = { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const

// Un whisky dont ni le nom ni le code ne disent le pays : le magasin le dit, une fois
const SANS_ORIGINE = 'Whisky Origine non précisée', ORIGINES = ['Écosse', 'France', 'Irlande', 'Japon', 'États-Unis', 'Reste du monde']
// Une référence : une ligne ; ouverte, ses ventes, son remplaçant en entier, et le dernier mot au magasin
function Reference({ g, A, p, par, arrete, double }: { g: Gamme; A: Analyse; p: Produit; par?: string; arrete?: boolean; double?: boolean }) {
  const [ouvert, setOuvert] = useState(false), signee = estSignature(g.calcul.etat, p.key), deux = surDeux(g.calcul.etat, p)
  const garder = (m: string) => g.agir((n) => { if (m === 'Ta signature') signer(A, n, p); else if (p.bas && ['now', 'tour', 'ecoule'].includes(p.bas.st)) garderAncien(A, n, p.bas, m); else n.destNon[p.key] = { m, d: A.auj } }, { message: `${nomCourt(p.nom)} reste dans ta gamme.` })
  return (
    <Box component="li">
      <ButtonBase onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} aria-label={p.nom} sx={{ width: '100%', minHeight: 60, py: 1, gap: 1.5, justifyContent: 'flex-start', textAlign: 'left', fontFamily: 'inherit', fontSize: '1rem' }}>
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
          <Box component="span" sx={{ ...uneLigne, fontWeight: 600 }}>{nomCourt(p.nom)}</Box>
          {par && <Box component="span" sx={{ ...uneLigne, fontSize: '0.875rem', color: 'text.secondary' }}>→ {nomCourt(par)}</Box>}
          {(double || deux) && <Box component="span" sx={{ display: 'block', fontSize: '0.875rem', color: 'text.secondary' }}>{double ? '→ ' : ''}{DEUX}{double ? `, ${n0(p.stk)} en stock` : ''}</Box>}
        </Box>
        {signee ? <FavoriteOutlined aria-label="Ta signature" color="success" fontSize="small" /> : <Box component="span" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{eur(p.val)}</Box>}
      </ButtonBase>
      {ouvert && (
        <Box sx={{ pb: 1.5, pl: 0 }}>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{p.nom}</Typography>
          <Petit>{p.q > 0 ? rythmeVentes(p.q, p.jours) : `Aucune vente en ${dureeVentes(p.jours)}`}, {n0(p.stk)} en stock</Petit>
          {!p.cdg && (p.recent ? <Petit>Arrivé récemment, trop tôt pour le juger</Petit> : (arrete || par) && !A.sur(p) && <Petit>À confirmer avec plus de mois de ventes</Petit>)}
          {par && <Typography variant="body2" sx={{ overflowWrap: 'anywhere', mt: 0.5 }}>Remplacé par <b>{par}</b></Typography>}
          {g.ecriture && p.ub === SANS_ORIGINE && <TextField select size="small" label="Origine" value="" onChange={(x) => { const v = x.target.value; g.agir((n) => { n.over[p.key] = v }, { message: `${nomCourt(p.nom)} : ${v.replace('Whisky ', '')}.` }) }} sx={{ minWidth: 200, my: 1 }}>{ORIGINES.map((o) => <MenuItem key={o} value={`Whisky ${o}`}>{o}</MenuItem>)}</TextField>}
          {g.ecriture && double && <Button variant="outlined" size="small" onClick={() => g.agir((n) => { n.empl[p.key] = 2 }, { message: `${nomCourt(p.nom)} : ${DEUX}.` })} sx={{ minHeight: 48, mt: 1 }}>Déjà 2 places</Button>}
          {g.ecriture && deux && <Button size="small" onClick={() => g.agir((n) => { delete n.empl[p.key] }, { message: `${nomCourt(p.nom)} : 1 place.` })} sx={{ minHeight: 48 }}>Revenir à une place</Button>}
          {g.ecriture && !double && !p.cdg && (signee ? <Button size="small" onClick={() => g.agir((n) => retirerSignature(n, p.key))} sx={{ minHeight: 48 }}>Retirer de mes signatures</Button>
            : <Box sx={{ ml: -1 }}><Motif libelle="Garder" nom={p.nom} motifs={['Ta signature', 'Je veux le garder', 'Mes clients le demandent', 'Vient d’arriver']} onChoisir={garder} /></Box>)}
        </Box>
      )}
    </Box>
  )
}
