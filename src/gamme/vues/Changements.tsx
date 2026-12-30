import { useMemo, useRef, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Checkbox from '@mui/material/Checkbox'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined'
import RadioButtonUncheckedOutlined from '@mui/icons-material/RadioButtonUncheckedOutlined'
import FavoriteOutlined from '@mui/icons-material/FavoriteOutlined'
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined'
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined'
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined'
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined'
import { Pastille } from '../../components/Social'
import { MIXTE, cartesDe, type CarteBesoin } from '../detail'
import { bilan, estSignature, garderAncien, nomRef, periode, retirerSignature, signer, type Analyse, type Etat, type Produit } from '../etat'
import { reequilibre } from '../reequilibre'
import { NIVEAUX, dire } from '../ub'
import type { Gamme } from '../useGamme'
import { Carte, Mesure, Motif, Petit, Repli, Suite, eur, n0, pc, rythmeVentes, s, signe } from '../ui'

// Ce qui change dans la gamme, en une page (Joseph, 30/12/2026) : les barres références, stock et ventes à chaque étage, du magasin à
// l'unité de besoin, les changements écrits à côté, puis la liste des références. Ni étapes, ni dessins, ni blocs de couleur.
type Geste = 'arreter' | 'remplacer' | 'ajouter'
const ORDRE: Geste[] = ['arreter', 'remplacer', 'ajouter'], TITRES: Record<Geste, string> = { arreter: 'À arrêter', remplacer: 'À remplacer', ajouter: 'À ajouter' }
interface Ligne { un: string; c: CarteBesoin }
interface Parts { pr: number; ps: number; pc: number }
const nombre = (c: CarteBesoin, k: Geste) => (k === 'ajouter' ? c.ajouter : c[k].length)
const accorde = (n: number, un: string) => `${n0(n)} ${un}${s(n)}`
const Nom = ({ children }: { children: ReactNode }) => <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{children}</Typography>
const rang = { py: 1.25, display: 'flex', gap: 1.5, alignItems: 'center' } as const
const plafond = (l: Parts[]) => Math.max(0.01, ...l.flatMap((x) => [x.pr, x.ps, x.pc]))
// Un gros écart entre les références et les ventes se voit à la couleur (Joseph, 30/12/2026) : orange, ça vend moins que sa part de
// références ; vert, ça vend plus. Ailleurs les barres restent neutres. Une ou deux références ne font pas un écart.
type Ecart = 'moins' | 'plus' | null
const ecart = (x: Parts, refs: number, points = 0.03): Ecart => (refs < 3 || Math.abs(x.pr - x.pc) < points ? null : x.pr >= 1.25 * x.pc ? 'moins' : x.pc >= 1.25 * x.pr ? 'plus' : null)
const Barres = ({ x, max, cave, e }: { x: Parts; max: number; cave?: boolean; e: Ecart }) => (
  <Box component="span" sx={{ display: 'grid', gap: 0.5 }}>
    <Mesure nom="Références" part={x.pr} max={max} ton={e === 'moins' ? 'warning.main' : 'text.disabled'} /><Mesure nom="Stock (€)" part={x.ps} max={max} ton="text.primary" /><Mesure nom={cave ? 'Ventes cave (€)' : 'Ventes (€)'} part={x.pc} max={max} ton={e === 'plus' ? 'success.main' : 'text.secondary'} />
    {e && <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 700, color: e === 'moins' ? 'warning.dark' : 'success.dark' }}>{e === 'moins' ? 'Vend moins que sa part de références' : 'Vend plus que sa part de références'}</Box>}
  </Box>
)
// Les changements s'écrivent, en une ligne
const phrase = (n: (k: Geste) => number, empl = 0) => [...ORDRE.filter((k) => n(k)).map((k) => `${n0(n(k))} ${TITRES[k].toLowerCase()}`), ...(empl ? [`${empl > 0 ? '+' : '−'}${accorde(Math.abs(empl), 'emplacement')}`] : [])].join(', ')

// Une ligne : le nom et ce qui change, puis les trois barres
function Rangee({ nom, detail, change, x, max, cave, onClick }: { nom: string; detail?: string; change: string; x: Rang; max: number; cave?: boolean; onClick: () => void }) {
  return (
    <ButtonBase onClick={onClick} aria-label={nom} sx={{ width: '100%', py: 2, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 24px', gap: 1, alignItems: 'center', textAlign: 'left', fontFamily: 'inherit', fontSize: '1rem' }}>
      <Box component="span" sx={{ display: 'grid', columnGap: 4, rowGap: 1, alignItems: 'center', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1.2fr)' } }}>
        <span>
          <Box component="span" sx={{ display: 'block', fontWeight: 700, fontSize: '1.0625rem' }}>{nom}</Box>
          {detail && <Box component="span" sx={{ display: 'block', fontSize: '0.875rem', color: 'text.secondary' }}>{detail}</Box>}
          {change && <Box component="span" sx={{ display: 'block', fontSize: '0.9375rem', fontWeight: 600 }}>{change}</Box>}
        </span>
        {x.pr > 0 ? <Barres x={x} max={max} cave={cave} e={x.e} /> : <span />}
      </Box>
      <ChevronRightOutlined aria-hidden sx={{ color: 'text.secondary' }} />
    </ButtonBase>
  )
}
const liste = { listStyle: 'none', m: 0, p: 0, '& > li + li': { borderTop: '1px solid', borderColor: 'divider' } } as const

// Ce que le franchisé a à faire (Joseph, 30/12/2026 : « trop compliqué pour expliquer au franchisé ») : cinq actions au plus, une phrase
// chacune, le pourquoi et le gain. Les deux plus gros arrêts, les deux plus gros ajouts, le plus gros remplacement, dits par région ou
// type : « c'est d'abord un bordeaux avant d'être haut ou bas de gamme ». Le prix suit quand tout est au même niveau.
const VERBES: Record<Geste, string> = { arreter: 'Arrête', remplacer: 'Remplace', ajouter: 'Ajoute' }
function quoiFaire(C: CarteBesoin[], k: Geste) {
  const c = C[0], n = C.reduce((t, x) => t + nombre(x, k), 0), prix = C.length > 1 ? '' : c.prix, quoi = dire(c.famille, c.besoin)
  const combien = /^Moins de/.test(prix) ? ` à ${prix[0].toLowerCase()}${prix.slice(1)}` : /et plus$/.test(prix) ? ` à ${prix}` : /^De /.test(prix) ? ` ${prix.replace(/^De (\d+) à/, 'entre $1 et')}` : ''
  return n === 1 ? `${VERBES[k]} 1 référence : ${quoi}${combien}` : `${VERBES[k]} ${n0(n)} ${quoi}${combien}`
}
const MOT: Record<string, string> = { Bière: 'bière', Vin: 'vin', Spiritueux: 'spiritueux', 'Sans alcool et softs': 'sans alcool' }
interface Action extends Parts { cle: string; k: Geste; un: string; C: CarteBesoin[]; gain: number; n: number }
function AFaire({ g, A, l, seul }: { g: Gamme; A: Analyse; l: Ligne[]; seul: boolean }) {
  const e = g.calcul.etat, [ouvert, setOuvert] = useState<string | null>(null)
  const actions = useMemo(() => {
    // Une action par région ou type ; un ajout garde son niveau de prix, il dit quoi acheter
    const de = (k: Geste, max: number) => {
      const G = new Map<string, Ligne[]>()
      for (const x of l) if (nombre(x.c, k)) { const cle = k === 'ajouter' ? x.c.cle : [x.c.zone, x.c.famille, x.c.besoin].join('|'); G.set(cle, [...(G.get(cle) ?? []), x]) }
      return [...G].map(([cle, L]): Action => {
        const C = L.map((x) => x.c), ici = C.flatMap((c) => c.produits), zone = l.filter((x) => x.c.zone === C[0].zone).flatMap((x) => x.c.produits), [p] = parts([total(ici), total(zone)], total(zone))
        return { ...p, cle: `gamme|${k}|${cle}`, k, un: L[0].un, C, n: C.reduce((t, c) => t + nombre(c, k), 0), gain: k === 'ajouter' ? C[0].gain : C.flatMap((c) => (k === 'arreter' ? c.arreter : c.remplacer.map((r) => r.p))).reduce((t, p) => t + p.val, 0) }
      }).sort((a, b) => b.gain - a.gain).slice(0, max)
    }
    const tout = [...de('arreter', 2), ...de('ajouter', 2), ...de('remplacer', 1)].sort((a, b) => b.gain - a.gain), gros = tout.filter((a) => a.n > 1)
    return gros.length ? gros : tout // une référence isolée ne fait pas une action, sauf s'il n'y a que ça
  }, [l])
  const cleFait = periode(e), faites = actions.filter((a) => e.fait[a.cle] === cleFait).length
  if (!actions.length) return <Carte titre="À faire"><Typography>Ta gamme est bien dosée. Rien à changer.</Typography></Carte>
  return (
    <Carte titre={`${n0(actions.length)} chose${s(actions.length)} à faire`} aide="gammeAFaire" action={faites > 0 && <Typography sx={{ fontWeight: 700 }}>{n0(faites)} sur {n0(actions.length)}</Typography>}>
      <Box component="ol" aria-label="À faire" sx={liste}>
        {actions.map(({ cle, k, un, C, gain, pr, pc: ventes }) => {
          const fait = e.fait[cle] === cleFait, titre = quoiFaire(C, k), P = C.flatMap((c) => (k === 'remplacer' ? c.remplacer.map((r) => r.p) : c.arreter)), muets = P.filter((p) => p.q <= 0).length, quand = C[0].quand
          const rayon = `${pc(pr)} des références${seul ? '' : ` ${MOT[un] ?? un.toLowerCase()}`}`, sansVente = `aucune vente en ${n0(Math.round(A.jours / 30.4))} mois`
          const invendus = muets === P.length ? `${sansVente[0].toUpperCase()}${sansVente.slice(1)}.` : muets ? `${n0(muets)} sans ${sansVente}.` : P.length > 1 ? 'Se vendent peu.' : 'Se vend peu.'
          const pourquoi = k === 'ajouter' ? `${pc(ventes)} des ventes, avec seulement ${rayon}.` : k === 'arreter' && pr >= 1.25 * ventes ? `${rayon}, ${ventes < 0.005 ? 'et presque aucune vente' : `mais seulement ${pc(ventes)} des ventes`}.` : invendus
          return (
            <Box component="li" key={cle} sx={{ py: 1.5, display: 'grid', gridTemplateColumns: '48px minmax(0, 1fr)', columnGap: 1 }}>
              <Checkbox checked={fait} disabled={!g.ecriture} onChange={() => g.agir((n) => { if (fait) delete n.fait[cle]; else n.fait[cle] = cleFait })} icon={<RadioButtonUncheckedOutlined />} checkedIcon={<CheckCircleOutlined />} slotProps={{ input: { 'aria-label': `Fait : ${titre}` } }} sx={{ p: 1.5, width: 48, height: 48, '& svg': { fontSize: 28 } }} />
              <Box sx={{ minWidth: 0, opacity: fait ? 0.6 : 1 }}>
                <Typography component="h3" sx={{ fontWeight: 800, fontSize: '1.125rem', lineHeight: 1.3, pt: 1.25, textDecoration: fait ? 'line-through' : 'none' }}>{titre}</Typography>
                <Typography sx={{ mt: 0.25 }}>{pourquoi}</Typography>
                <Typography sx={{ mt: 0.25, fontWeight: 700, color: 'success.main' }}>{k === 'ajouter' ? `Environ ${eur(gain)} de ventes en plus par an${quand ? `, à faire en ${quand}` : ''}` : `${eur(gain)} de stock à récupérer`}</Typography>
                <ButtonBase onClick={() => setOuvert(ouvert === cle ? null : cle)} aria-expanded={ouvert === cle} sx={{ minHeight: 48, gap: 0.5, fontFamily: 'inherit', fontSize: '1rem', fontWeight: 600 }}>{ouvert === cle ? 'Fermer' : 'Voir les produits'}<ExpandMoreOutlined aria-hidden sx={{ transform: ouvert === cle ? 'rotate(180deg)' : 'none' }} /></ButtonBase>
                {ouvert === cle && <References g={g} A={A} C={C} k={k} />}
              </Box>
            </Box>
          )
        })}
      </Box>
    </Carte>
  )
}

export function Changements({ g, A, univers, suite }: { g: Gamme; A: Analyse; univers: string[]; suite: ReactNode }) {
  const e = g.calcul.etat, L = useMemo(() => univers.flatMap((un) => cartesDe(A, e, un).map((c): Ligne => ({ un, c }))), [A, e, univers])
  return (
    <>
      <AFaire g={g} A={A} l={L} seul={univers.length === 1} />
      <Explorer g={g} A={A} univers={univers} L={L} />
      <Repli carte titre="Avant et après, place, réglages"><Stack spacing={2}><AvantApres A={A} e={e} univers={univers} l={L} />{suite}</Stack></Repli>
    </>
  )
}

// Si tu appliques tout : le magasin d'aujourd'hui, puis celui d'après (Joseph, 30/12/2026)
function AvantApres({ A, e, univers, l }: { A: Analyse; e: Etat; univers: string[]; l: Ligne[] }) {
  const somme = <T,>(x: T[], f: (y: T) => number) => x.reduce((t, y) => t + f(y), 0), B = univers.map((un) => bilan(A, un)), R = univers.map((un) => reequilibre(A, e, un)), C = l.map((x) => x.c)
  const refs = somme(B, (b) => b.refs), coeur = somme(B, (b) => b.coeur), total = somme(B, (b) => b.coeurTotal), partent = C.flatMap((c) => [...c.arreter, ...c.remplacer.map((x) => x.p)])
  const dort = somme(A.P.filter((p) => univers.includes(p.univ) && p.r !== 'cof' && p.stk > p.stb && p.q <= 0), (p) => p.val), sort = somme(partent.filter((p) => p.q <= 0), (p) => p.val)
  const echanges = partent.filter((p) => p.q > 0 && !p.trop && !p.laisse && p.bas?.g).map((p) => p.bas!.g!), ca = somme(R, (x) => x.gagne - x.perdu) + somme(echanges, (x) => x.ca), marge = somme(R, (x) => x.margeGagnee - x.margePerdue) + somme(echanges, (x) => x.m)
  const annee = (x: number) => (Math.abs(x) >= 5 ? signe(x) : 'Stable')
  const cases: [string, string, string?][] = [['Références', n0(refs), n0(refs - somme(C, (c) => c.arreter.length) + somme(C, (c) => c.ajouter))], ...(total ? [['Cœur de gamme en rayon', n0(coeur), `${n0(Math.min(total, coeur + somme(C, (c) => c.remplacer.length + c.idees.length)))} sur ${n0(total)}`] as [string, string, string]] : []), ['Stock sans aucune vente', eur(dort), eur(Math.max(0, dort - sort))], ['Chiffre d’affaires par an', annee(ca)], ['Marge par an', annee(marge)]]
  return (
    <Carte titre="Si tu appliques tout">
      <Box component="dl" sx={{ m: 0, display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(5, minmax(0, 1fr))' } }}>
        {cases.map(([k, avant, apres]) => (
          <Box key={k}><Typography component="dt" variant="body2" color="text.secondary">{k}</Typography>
            <Box component="dd" sx={{ m: 0, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', fontSize: '1.125rem' }}>{apres === undefined ? <b>{avant}</b> : <><span>{avant}</span><ArrowForwardOutlined aria-label="puis" fontSize="small" sx={{ color: 'text.secondary' }} /><b>{apres}</b></>}</Box></Box>
        ))}
      </Box>
    </Carte>
  )
}

// L'analyse : un étage à la fois, toujours la même ligne (Joseph, 30/12/2026 : « simple pour naviguer dedans »), dans l'ordre des unités de
// besoin : univers, famille, région ou type, niveau de prix, produits. Un étage où il n'y a qu'un choix se passe. Ce qui change le plus d'abord.
const total = (P: Produit[]) => ({ n: P.length, stock: P.reduce((t, p) => t + p.val, 0), ca: P.reduce((t, p) => t + p.cg, 0) })
const parts = (l: { n: number; stock: number; ca: number }[], T = { n: l.reduce((t, x) => t + x.n, 0), stock: l.reduce((t, x) => t + x.stock, 0), ca: l.reduce((t, x) => t + x.ca, 0) }): Parts[] => l.map((x) => ({ pr: x.n / (T.n || 1), ps: x.stock / (T.stock || 1), pc: x.ca / (T.ca || 1) }))
interface Rang extends Parts { cle: string; nom: string; detail: string; change: string; cave: boolean; poids: number; e: Ecart }
const ETAGES: ((x: Ligne) => string)[] = [(x) => x.un, (x) => `${x.c.zone}|${x.c.famille}`, (x) => x.c.besoin, (x) => String(x.c.niveau)]
const nomEtage = (i: number, cle: string) => (i === 1 ? cle.split('|')[1] : i === 3 ? NIVEAUX[Number(cle)] : cle)
function Explorer({ g, A, univers, L }: { g: Gamme; A: Analyse; univers: string[]; L: Ligne[] }) {
  const [chemin, setChemin] = useState<(string | null)[]>(univers.length === 1 ? [univers[0]] : []), [tout, setTout] = useState(false), haut = useRef<HTMLDivElement>(null)
  // Un choix qui n'existe plus (produit gardé, fichier remplacé) ramène à l'étage d'au-dessus
  const suivre = (l: Ligne[], de: number, voulu: (string | null)[]): [number, Ligne[], [number, string][]] => {
    const pas: [number, string][] = []
    let ici = l, i = de
    for (; i < ETAGES.length; i++) {
      const v = voulu[i], cles = new Set(ici.map(ETAGES[i]))
      if (v != null && cles.has(v)) { ici = ici.filter((x) => ETAGES[i](x) === v); pas.push([i, v]) } else if (cles.size > 1 || v != null) break
    }
    return [i, ici, pas]
  }
  const [etage, ici, pas] = suivre(L, 0, chemin)
  const aller = (n: (string | null)[]) => { setChemin(n); setTout(false); requestAnimationFrame(() => { haut.current?.scrollIntoView({ block: 'start' }); haut.current?.focus({ preventScroll: true }) }) }
  const jusqua = (i: number, v?: string) => { const n: (string | null)[] = Array(i).fill(null); for (const [k, x] of pas) if (k < i) n[k] = x; return v === undefined ? n : [...n, v] }
  const un = pas.find(([i]) => i === 0)?.[1], cave = (u?: string) => u === MIXTE
  let rangs: Rang[] = []
  if (etage < ETAGES.length) {
    const cles = [...new Set(ici.map(ETAGES[etage]))], G = cles.map((k) => ici.filter((x) => ETAGES[etage](x) === k)), T = cles.map((k, i) => total(etage ? G[i].flatMap((x) => x.c.produits) : A.P.filter((p) => p.univ === k && p.r !== 'cof' && p.stk > 0)))
    // Bière : le sol se compare au sol, la crémaillère à la crémaillère
    const zone = (i: number) => (etage === 1 ? total(ici.filter((x) => x.c.zone === G[i][0].c.zone).flatMap((x) => x.c.produits)) : undefined), q = parts(T)
    rangs = cles.map((cle, i) => {
      const n = (k: Geste) => G[i].reduce((t, x) => t + nombre(x.c, k), 0), empl = G[i].reduce((t, x) => t + x.c.empl, 0), x = etage === 1 ? parts([T[i]], zone(i))[0] : q[i], c = G[i][0].c
      return { ...x, cle, nom: nomEtage(etage, cle), detail: [etage === 1 && un === 'Bière' && c.zone !== c.famille && c.zone, etage === 3 && c.prix, accorde(T[i].n, 'référence')].filter(Boolean).join(', '), change: phrase(n, empl), cave: cave(un ?? cle), poids: ORDRE.reduce((t, k) => t + n(k), 0) + Math.abs(empl), e: ecart(x, T[i].n) }
    })
    if (etage === 3) rangs.sort((a, b) => ORDRE_PRIX.indexOf(Number(a.cle)) - ORDRE_PRIX.indexOf(Number(b.cle)))
    else if (etage) rangs.sort((a, b) => b.poids - a.poids || b.pr - a.pr)
  }
  const noms = pas.map(([i, v]) => nomEtage(i, v)), racine = univers.length > 1, titre = noms.at(-1) ?? 'Tout le magasin', dessus = pas.length > 1 ? noms.at(-2)! : racine && pas.length ? 'Tout le magasin' : null
  const max = plafond(rangs), vus = tout || rangs.length < 8 ? rangs : rangs.slice(0, 6), C = ici.map((x) => x.c), feuille = etage === ETAGES.length
  const remplaces = new Map(C.flatMap((c) => c.remplacer.map((x) => [x.p.key, x.par] as const))), arretes = new Set(C.flatMap((c) => c.arreter.map((p) => p.key))), produits = [...new Map(C.flatMap((c) => [...c.produits, ...c.arreter, ...c.remplacer.map((x) => x.p)]).map((p) => [p.key, p])).values()].sort((a, b) => b.cg - a.cg || b.val - a.val)
  return (
    <Box ref={haut} tabIndex={-1} sx={{ scrollMarginTop: 72, outline: 'none' }}>
      <Carte titre="Ma gamme" aide="gammeAnalyse">
        {dessus && <ButtonBase onClick={() => aller(jusqua(pas.at(-1)![0]))} aria-label={`Revenir à ${dessus}`} sx={{ minHeight: 48, gap: 0.5, fontFamily: 'inherit', fontSize: '1rem', fontWeight: 600 }}><ArrowBackOutlined aria-hidden fontSize="small" />{dessus}</ButtonBase>}
        <Typography component="h3" sx={{ fontWeight: 800, fontSize: '1.375rem', lineHeight: 1.25 }}>{titre}</Typography>
        {noms.length > 2 && <Petit>{noms.slice(1, -1).join(', ')}</Petit>}
        {feuille && C[0]?.prix && <Petit>{C[0].prix}</Petit>}
        {rangs.length > 0 && <Box component="ul" aria-label={titre} sx={liste}>{vus.map((x) => <li key={x.cle}><Rangee nom={x.nom} detail={x.detail} change={x.change} x={x} max={max} cave={x.cave} onClick={() => aller(jusqua(etage, x.cle))} /></li>)}</Box>}
        {rangs.length > 7 && <ButtonBase onClick={() => setTout((t) => !t)} sx={{ minHeight: 48, fontWeight: 700, fontFamily: 'inherit', fontSize: '1rem' }}>{tout ? 'Voir moins' : `Voir les ${n0(rangs.length - 6)} autres`}</ButtonBase>}
        {feuille && ([['À arrêter', (p) => arretes.has(p.key)], ['À remplacer', (p) => remplaces.has(p.key)], ['Restent', (p) => !arretes.has(p.key) && !remplaces.has(p.key)]] as [string, (p: Produit) => boolean][]).map(([nom, est]) => {
          const l = produits.filter(est)
          return l.length > 0 && <Box key={nom} sx={{ pt: 2 }}><Typography component="h4" sx={{ fontWeight: 700 }}>{nom}</Typography><Suite label={`${nom} : ${titre}`} lignes={l.map((p) => <Reference key={p.key} g={g} A={A} p={p} par={remplaces.get(p.key)} />)} /></Box>
        })}
        {feuille && C.some((c) => c.ajouter) && <Box sx={{ pt: 2 }}><Typography component="h4" sx={{ fontWeight: 700 }}>À ajouter</Typography><References g={g} A={A} C={C} k="ajouter" /></Box>}
      </Carte>
    </Box>
  )
}
const ORDRE_PRIX = [0, 1, 2, 4, 3] // de l'entrée de gamme aux grands crus

function References({ g, A, C, k }: { g: Gamme; A: Analyse; C: CarteBesoin[]; k: Geste }) {
  const nom = dire(C[0].famille, C[0].besoin), libres = C.reduce((t, c) => t + c.ajouter - c.idees.length, 0), quand = C[0].quand
  if (k !== 'ajouter') return <Suite label={`${TITRES[k]} : ${nom}`} lignes={k === 'arreter' ? C.flatMap((c) => c.arreter).map((p) => <Reference key={p.key} g={g} A={A} p={p} />) : C.flatMap((c) => c.remplacer).map((x) => <Reference key={x.p.key} g={g} A={A} p={x.p} par={x.par} />)} />
  return (
    <>
      {quand && <Box sx={{ pt: 1 }}><Pastille ton="gris">{`À faire en ${quand}`}</Pastille></Box>}
      <Suite label={`À ajouter : ${nom}`} lignes={[...C.flatMap((c) => c.idees).map((x) => <Box component="li" key={x.c.code} sx={rang}><Box><Nom>{nomCourt(nomRef(x.c))}</Nom><Petit>Cœur de gamme, {eur(x.c.pvc)}</Petit></Box></Box>), ...(libres > 0 ? [<Box component="li" key="libres" sx={rang}><Nom>{accorde(libres, 'référence')} à ton choix</Nom></Box>] : [])]} />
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

// Une référence : une ligne ; ouverte, ses ventes, son remplaçant en entier, et le dernier mot au magasin
function Reference({ g, A, p, par }: { g: Gamme; A: Analyse; p: Produit; par?: string }) {
  const [ouvert, setOuvert] = useState(false), signee = estSignature(g.calcul.etat, p.key)
  const garder = (m: string) => g.agir((n) => { if (m === 'Ta signature') signer(A, n, p); else if (p.bas && !p.trop && ['now', 'tour', 'ecoule'].includes(p.bas.st)) garderAncien(A, n, p.bas, m); else n.destNon[p.key] = { m, d: A.auj } }, { message: `${nomCourt(p.nom)} reste dans ta gamme.` })
  return (
    <Box component="li">
      <ButtonBase onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} aria-label={p.nom} sx={{ width: '100%', minHeight: 60, py: 1, gap: 1.5, justifyContent: 'flex-start', textAlign: 'left', fontFamily: 'inherit', fontSize: '1rem' }}>
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
          <Box component="span" sx={{ ...uneLigne, fontWeight: 600 }}>{nomCourt(p.nom)}</Box>
          {par && <Box component="span" sx={{ ...uneLigne, fontSize: '0.875rem', color: 'text.secondary' }}>→ {nomCourt(par)}</Box>}
        </Box>
        {signee ? <FavoriteOutlined aria-label="Ta signature" color="success" fontSize="small" /> : <Box component="span" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{eur(p.val)}</Box>}
      </ButtonBase>
      {ouvert && (
        <Box sx={{ pb: 1.5, pl: 0 }}>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{p.nom}</Typography>
          <Petit>{p.q > 0 ? rythmeVentes(p.q, A.jours) : `Aucune vente en ${n0(Math.round(A.jours / 30.4))} mois`}, {n0(p.stk)} en stock</Petit>
          {par && <Typography variant="body2" sx={{ overflowWrap: 'anywhere', mt: 0.5 }}>Remplacé par <b>{par}</b></Typography>}
          {g.ecriture && !p.cdg && (signee ? <Button size="small" onClick={() => g.agir((n) => retirerSignature(n, p.key))} sx={{ minHeight: 48 }}>Retirer de mes signatures</Button>
            : <Box sx={{ ml: -1 }}><Motif libelle="Garder" nom={p.nom} motifs={['Ta signature', 'Je veux le garder', 'Mes clients le demandent', 'Vient d’arriver']} onChoisir={garder} /></Box>)}
        </Box>
      )}
    </Box>
  )
}
