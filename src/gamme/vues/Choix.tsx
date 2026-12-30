import { useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined'
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined'
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined'
import AddCircleOutlineOutlined from '@mui/icons-material/AddCircleOutlineOutlined'
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined'
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined'
import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import ShoppingCartOutlined from '@mui/icons-material/ShoppingCartOutlined'
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined'
import FavoriteOutlined from '@mui/icons-material/FavoriteOutlined'
import { LigneVide } from '../../components/Section'
import { Pastille } from '../../components/Social'
import { bilan, estSignature, garderAncien, nomRef, retirerSignature, signer, type Analyse, type Entree, type Produit } from '../etat'
import type { Bascule } from '../moteur/moteur'
import type { Gamme } from '../useGamme'
import { Carte, Motif, Petit, Repli, Rond, Suite, Tableau, eur, n0, pc, rythmeVentes, signe } from '../ui'
import { lignesPlace, type LignePlace } from './MaGamme'
import { Remplacement } from './Remplacement'

// Les besoins à revoir, et eux seuls (Joseph, 30/12/2026) : « je ne veux pas voir toutes les UB, ça ferait trop ». Les unités de
// besoin proches sont regroupées ; une ligne par besoin (place, stock, ventes, action), le détail au clic, les besoins équilibrés
// repliés, et en bas l'avant / après.
interface Unite { ub: string; zone: string; refs: number; coeur: number; coeurTotal: number; place?: LignePlace; val: number; vendu: number; exces: number; sortir: Produit[]; entrer: Entree[]; attente: Entree[]; remplacer: Bascule[]; decider: Bascule[]; liberer: Produit[]; gain: number }
interface Besoin extends Omit<Unite, 'ub' | 'place' | 'vendu'> { cle: string; nom: string; l: Unite[]; pr: number; pc: number; ps: number; pv: number; change: number; unite: string; signatures: Produit[]; sur: boolean }

// Les unités de besoin qu'un client compare entre elles : un seul rayon de whiskies, un seul mur de rouges
const GROUPES: [RegExp, string][] = [[/^Whisky /, 'Whiskies'], [/^Rhum /, 'Rhums'], [/^(Liqueurs|Crèmes)$/, 'Liqueurs et crèmes'], [/^Rouge /, 'Vins rouges'], [/^Blanc /, 'Vins blancs'], [/^Rosé /, 'Vins rosés'], [/^(Champagne|Crémants|Bulles)/, 'Champagnes et bulles'],
  [/^(BIB|Magnums de vin)$/, 'BIB et magnums'], [/^Bières sans alcool/, 'Bières sans alcool'], [/^Vins sans alcool/, 'Vins sans alcool'], [/sans alcool$/, 'Spiritueux et apéritifs sans alcool'], [/^(Colas|Limonades|Tonics)/, 'Colas, limonades et tonics'], [/^(Eaux|Jus)/, 'Eaux et jus'], [/^(Thés|Kombuchas)/, 'Thés, matés et kombuchas'], [/^Blondes /, 'Blondes'], [/^Blanches /, 'Blanches'], [/^Ambrées /, 'Ambrées et rousses'], [/^Brunes/, 'Brunes, stouts et porters'], [/^Fruitées /, 'Fruitées et sours'], [/^IPA /, 'IPA et pale ales']]
export const groupeDe = (ub: string) => GROUPES.find(([r]) => r.test(ub))?.[1] ?? ub

const remplacant = (p: Produit) => p.laisse ?? (p.trop ? null : p.bas?.e ?? null)
const somme = <T,>(l: T[], f: (x: T) => number) => l.reduce((t, x) => t + f(x), 0)
// Sans alcool et softs : le même stock sert la cave et le bar, il se compare donc à toutes les ventes (cave et bar, au prix d'achat
// comme le stock) ; ailleurs, le stock de la cave se compare aux ventes de la cave. La place, elle, suit toujours les ventes cave.
export const MIXTE = 'Sans alcool et softs'
const caveSeule = (p: Produit) => (p.stk > p.stb ? (p.val * (p.stk - p.stb)) / p.stk : 0)

function besoins(g: Gamme, A: Analyse, un: string): Besoin[] {
  const mixte = un === MIXTE, b = bilan(A, un), places = lignesPlace(g, A, un), e = g.calcul.etat
  const unites = A.ubs.filter((u) => u.univ === un && u.r !== 'cof').map((u): Unite => {
    const ici = <T,>(l: T[], ub: (x: T) => string) => l.filter((x) => ub(x) === u.ub)
    const sortir = ici(b.sortir, (p) => p.ub), entrer = ici(b.entrer, (x) => x.ub), codes = new Set(sortir.map((p) => remplacant(p)?.code)), remplacer = ici(b.remplacer, (x) => x.p.ub)
    const ref = A.C.liste.filter((c) => !c.hors && c.ub === u.ub), place = places.find((x) => x.ub === u.ub)
    return {
      ub: u.ub, zone: u.zone ?? un, refs: u.refs, coeur: ref.filter((c) => c.p && c.p.stk > 0).length, coeurTotal: ref.length, place, val: somme(A.P.filter((p) => p.ub === u.ub), mixte ? (p) => p.val : caveSeule), vendu: somme(A.P.filter((p) => p.ub === u.ub), (p) => Math.max(0, p.q) * p.cout), exces: u.exces,
      sortir, entrer: entrer.filter((x) => codes.has(x.c.code)), attente: entrer.filter((x) => !codes.has(x.c.code)), remplacer, decider: ici(b.decider, (x) => x.p.ub),
      liberer: place?.liberer ?? [], gain: (place?.change ? place.m ?? 0 : 0) + somme(remplacer, (x) => x.g?.m ?? 0) + somme(sortir, (p) => (p.q > 0 && p.bas?.e && !p.trop ? p.bas.g?.m ?? 0 : 0)),
    }
  }).filter((u) => u.refs || u.attente.length)
  const G = new Map<string, Unite[]>(), zones: Record<string, number> = {}, ventes: Record<string, number> = {}
  for (const u of unites) { const cle = `${groupeDe(u.ub)}|${u.zone}`; G.set(cle, [...(G.get(cle) ?? []), u]); zones[u.zone] = (zones[u.zone] ?? 0) + u.val; ventes[u.zone] = (ventes[u.zone] ?? 0) + u.vendu }
  return [...G].map(([cle, l]) => {
    const tout = <K extends 'sortir' | 'entrer' | 'attente' | 'remplacer' | 'decider' | 'liberer'>(k: K) => l.flatMap((u) => u[k] as unknown[]) as Unite[K]
    const val = somme(l, (u) => u.val), pcv = somme(l, (u) => u.place?.pc ?? 0), ps = val / Math.max(1, zones[l[0].zone]), pv = mixte ? somme(l, (u) => u.vendu) / Math.max(1, ventes[l[0].zone]) : pcv, exces = somme(l, (u) => u.exces), ubs = new Set(l.map((u) => u.ub))
    return {
      cle, nom: l.length > 1 ? groupeDe(l[0].ub) : l[0].ub, zone: l[0].zone, l, refs: somme(l, (u) => u.refs), coeur: somme(l, (u) => u.coeur), coeurTotal: somme(l, (u) => u.coeurTotal), val, exces, gain: somme(l, (u) => u.gain),
      sortir: tout('sortir'), entrer: tout('entrer'), attente: tout('attente'), remplacer: tout('remplacer'), decider: tout('decider'), liberer: tout('liberer'), pr: somme(l, (u) => u.place?.pr ?? 0), pc: pcv, ps, pv, change: somme(l, (u) => u.place?.change ?? 0), unite: l[0].place?.unite ?? 'référence',
      signatures: A.P.filter((p) => ubs.has(p.ub) && p.stk > 0 && estSignature(e, p.key)),
      // Surstock : le besoin pèse nettement plus dans l'argent immobilisé que dans les ventes (seuils de Claude, à confirmer)
      sur: pv > 0 && exces >= 100 && exces >= 0.2 * val && ps - pv >= 0.03 && ps >= 1.25 * pv,
    }
  })
}
const produits = (b: Besoin) => b.sortir.length + b.remplacer.length + b.decider.length
const aRevoir = (b: Besoin) => b.sur || produits(b) > 0 || b.change !== 0

const accorde = (n: number, un: string, plusieurs = `${un}s`) => `${n0(n)} ${Math.abs(n) > 1 ? plusieurs : un}`
const ou = (b: Besoin) => (b.zone === 'Bière au sol' ? ' au sol' : b.zone === 'Bière en crémaillère' ? ' en crémaillère' : '')
const seul = (b: Besoin) => b.pr > 0.995 // seul dans son rayon (mini-fûts) : rien à comparer

// Une ou deux actions au plus, les mêmes mots partout
function actions(b: Besoin): [string, 'orange' | 'vert' | 'gris'][] {
  const trop = b.sortir.filter((p) => p.trop).length, rempl = b.sortir.length - trop + b.remplacer.length, l: [string, 'orange' | 'vert' | 'gris'][] = []
  if (trop) l.push([`${n0(trop)} à sortir`, 'orange'])
  if (rempl) l.push([`${n0(rempl)} à remplacer`, 'orange'])
  if (b.change) l.push([`${b.change > 0 ? '+' : '−'}${accorde(Math.abs(b.change), 'place')}`, b.change > 0 ? 'vert' : 'gris'])
  if (!l.length && b.decider.length) l.push([`${n0(b.decider.length)} à décider`, 'gris'])
  if (b.sur && !trop && !rempl) l.push(['À écouler', 'orange'])
  return l
}
function pourquoi(b: Besoin): string {
  const vides = b.sortir.filter((p) => p.q <= 0).length + b.remplacer.filter((x) => x.p.q <= 0).length + b.liberer.length, faibles = produits(b) + b.liberer.length - vides, l: string[] = []
  if (!seul(b)) {
    if (b.sur) l.push(`${pc(b.ps)} du stock pour ${pc(b.pv)} des ventes${b.zone === MIXTE ? ' cave et bar' : ''} : ${eur(b.exces)} de stock en trop.`)
    else if (b.change > 0) l.push(`${pc(b.pc)} des ventes${b.zone === MIXTE ? ' cave' : ''} pour ${pc(b.pr)} de la place${ou(b)} : le rayon est trop petit.`)
    else if (b.change < 0) l.push(`${pc(b.pr)} de la place${ou(b)} pour ${pc(b.pc)} des ventes${b.zone === MIXTE ? ' cave' : ''} : le rayon est trop grand.`)
    else l.push('La place est bonne.')
  }
  const d = [vides && `${accorde(vides, 'produit')} sans aucune vente`, faibles && `${accorde(faibles, 'produit')} qui ${faibles > 1 ? 'se vendent' : 'se vend'} peu`].filter(Boolean).join(', ')
  if (d) l.push(`${d[0].toUpperCase()}${d.slice(1)}.`)
  if (b.coeurTotal > b.coeur) l.push(`${accorde(b.coeurTotal - b.coeur, 'référence')} du cœur de gamme ${b.coeurTotal - b.coeur > 1 ? 'manquent' : 'manque'}.`)
  return l.join(' ')
}
function gains(b: Besoin): string {
  const libre = somme([...b.sortir, ...b.liberer], (p) => p.val)
  return [libre >= 1 && `${eur(libre)} de stock libérés`, b.gain > 5 && `environ ${eur(b.gain)} de marge par an`].filter(Boolean).join(', ')
}

function Mesure({ nom, part, max, ton, large }: { large?: boolean; nom: string; part: number; max: number; ton: string }) {
  return (
    <Box component="span" sx={{ display: 'grid', gridTemplateColumns: `${large ? 96 : 52}px minmax(0, 1fr) 44px`, gap: 1, alignItems: 'center', fontSize: '0.8125rem', lineHeight: 1.4, fontWeight: 400 }}>
      <span>{nom}</span>
      <Box component="span" aria-hidden sx={{ display: 'block', height: 8, borderRadius: 1, bgcolor: 'action.hover' }}><Box component="span" sx={{ display: 'block', height: 8, minWidth: 2, borderRadius: 1, bgcolor: ton, width: `${Math.min(100, (part / max) * 100)}%` }} /></Box>
      <Box component="span" sx={{ textAlign: 'right', fontWeight: 600 }}>{pc(part)}</Box>
    </Box>
  )
}
export const Signature = () => <Pastille ton="vert"><FavoriteOutlined aria-hidden sx={{ fontSize: 14 }} />Ta signature</Pastille>

// Titre d'une partie de la fiche : un bandeau avec son icône, pour ne pas le confondre avec un nom de produit
function Partie({ icone, ton, titre, droite, children }: { icone: ReactNode; ton?: 'vert' | 'orange' | 'neutre'; titre: string; droite?: string; children: ReactNode }) {
  return (
    <Box sx={{ mt: 2.5 }}>
      <Box sx={{ display: 'grid', columnGap: 2, alignItems: 'center', px: 1.5, py: 1, borderRadius: 2, bgcolor: 'action.selected', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: droite ? COLONNES : 'minmax(0, 1fr)' } }}>
        <Typography component="h4" sx={{ fontWeight: 700, fontSize: '1.0625rem', display: 'flex', alignItems: 'center' }}><Rond icone={icone} ton={ton} taille={28} />{titre}</Typography>
        {droite && <Typography component="span" sx={{ fontWeight: 700, fontSize: '1.0625rem', display: { xs: 'none', md: 'block' } }}>{droite}</Typography>}
      </Box>
      <Box sx={{ px: 1.5 }}>{children}</Box>
    </Box>
  )
}
const COLONNES = 'minmax(0, 1.3fr) minmax(0, 1fr) 110px'
const Etiquette = ({ children }: { children: ReactNode }) => <Typography component="span" variant="body2" color="text.secondary" sx={{ display: { xs: 'block', md: 'none' } }}>{children}</Typography>

// Ce qui sort, sa raison, ce qui prend sa place
function Echange({ g, A, p, entree }: { g: Gamme; A: Analyse; p: Produit; entree?: Entree }) {
  const e = remplacant(p), mot = p.bas?.st === 'fait' ? 'Déjà remplacé' : p.q <= 0 ? 'Aucune vente' : 'Se vend peu'
  const garder = (m: string) => g.agir((n) => { if (m === 'Ta signature') signer(A, n, p); else if (p.bas?.st === 'ecoule' && !p.trop) garderAncien(A, n, p.bas, m); else n.destNon[p.key] = { m, d: A.auj } }, { message: `${p.nom} reste dans ta gamme.` })
  return (
    <Box component="li" sx={{ py: 1.5, display: 'grid', gap: { xs: 1, md: 2 }, alignItems: 'center', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: COLONNES } }}>
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}><Pastille ton={p.q <= 0 ? 'orange' : 'gris'}>{mot}</Pastille>{A.dst?.has(p.key) && <Pastille ton="orange">À vendre ce mois-ci</Pastille>}</Box>
        <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere', mt: 0.5 }}>{p.nom}</Typography>
        <Petit>{rythme(A, p)}. {n0(p.stk)} en stock, {eur(p.val)}</Petit>
      </Box>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', minWidth: 0 }}>
        {e ? <><ArrowForwardOutlined aria-label="laisse sa place à" fontSize="small" sx={{ mt: 0.25, color: 'text.secondary' }} />
          <Box sx={{ minWidth: 0 }}><Etiquette>Prend sa place</Etiquette><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{nomRef(e)}</Typography><Petit>Cœur de gamme{entree ? `, ${n0(entree.q)} à prendre, ${eur(entree.cout)}` : ''}</Petit></Box></>
          : <Petit>Plus de références que de place</Petit>}
      </Box>
      {g.ecriture ? <Box><Motif libelle="Garder" nom={p.nom} motifs={['Ta signature', 'Je veux le garder', 'Mes clients le demandent', 'Vient d’arriver']} onChoisir={garder} /></Box> : <span />}
    </Box>
  )
}
const rythme = (A: Analyse, p: Produit) => (p.q > 0 ? rythmeVentes(p.q, A.jours) : `0 vendu en ${n0(Math.round(A.jours / 30.4))} mois`)

// Tous les produits d'un besoin, et la signature du magasin : un produit local que l'outil ne propose plus jamais de sortir
function Produits({ g, A, b }: { g: Gamme; A: Analyse; b: Besoin }) {
  const e = g.calcul.etat, ubs = new Set(b.l.map((u) => u.ub)), l = A.P.filter((p) => ubs.has(p.ub) && p.stk > 0).sort((x, y) => y.qg - x.qg || y.val - x.val)
  return (
    <Suite label={`Tous les produits : ${b.nom}`} lignes={l.map((p) => {
      const signee = estSignature(e, p.key)
      return (
        <Box component="li" key={p.key} sx={{ py: 1, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
          <Box sx={{ flex: '1 1 220px', minWidth: 0 }}><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{p.nom}</Typography><Petit>{rythme(A, p)}. {n0(p.stk)} en stock, {eur(p.val)}</Petit></Box>
          {p.cdg ? <Pastille ton="gris">Cœur de gamme</Pastille> : signee ? <Signature /> : null}
          {!p.cdg && g.ecriture && <Button size="small" aria-label={`${signee ? 'Retirer de mes signatures' : 'En faire ma signature'} : ${p.nom}`} sx={{ minHeight: { xs: 48, md: 36 } }}
            onClick={() => g.agir((n) => (signee ? retirerSignature(n, p.key) : signer(A, n, p)), { message: signee ? `${p.nom} n’est plus ta signature.` : `${p.nom} : ta signature.` })}>{signee ? 'Retirer' : 'Ma signature'}</Button>}
        </Box>
      )
    })} />
  )
}

const Bloc = ({ titre, children }: { titre: string; children: ReactNode }) => <Box sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}><Typography component="h4" sx={{ fontWeight: 700, fontSize: '1.0625rem' }}>{titre}</Typography><Typography>{children}</Typography></Box>

function Fiche({ g, A, b, max }: { g: Gamme; A: Analyse; b: Besoin; max: number }) {
  const gagne = gains(b), ailleurs = new Set([...b.sortir, ...b.liberer].map((p) => p.key)), ubs = new Set(b.l.map((u) => u.ub)), etat = b.sur ? 'Surstock' : 'À ajuster'
  const enTrop = b.sur ? A.P.filter((p) => ubs.has(p.ub) && p.exces >= 1 && !ailleurs.has(p.key)).sort((x, y) => y.exces - x.exces) : []
  // Bière : le sol se compare au sol, la crémaillère à la crémaillère
  const place = b.zone === 'Bière au sol' ? 'Place au sol' : b.zone === 'Bière en crémaillère' ? 'Crémaillère' : 'Place', large = place !== 'Place'
  const resume = (
    <Box component="span" sx={{ display: 'grid', columnGap: 3, rowGap: 1, alignItems: 'center', py: 0.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 0.9fr)' } }}>
      <Box component="span" sx={{ minWidth: 0, display: 'flex', gap: 1.25, alignItems: 'baseline' }}>
        {aRevoir(b) && <Box component="span" role="img" aria-label={etat} title={etat} sx={{ width: 12, height: 12, borderRadius: '50%', flexShrink: 0, bgcolor: b.sur ? 'error.main' : 'warning.main' }} />}
        <span>{b.nom}<Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>{accorde(b.refs, 'référence')}{ou(b)}</Typography></span>
      </Box>
      <Box component="span" sx={{ display: 'grid', gap: 0.25 }}>
        {!seul(b) && (b.zone === MIXTE ? <><Mesure large nom="Place" part={b.pr} max={max} ton="text.disabled" /><Mesure large nom="Ventes cave" part={b.pc} max={max} ton="success.main" /><Mesure large nom="Stock" part={b.ps} max={max} ton={b.sur ? 'error.main' : 'text.secondary'} /><Mesure large nom="Ventes totales" part={b.pv} max={max} ton="success.main" /></> : <><Mesure large={large} nom={place} part={b.pr} max={max} ton="text.disabled" /><Mesure large={large} nom="Stock" part={b.ps} max={max} ton={b.sur ? 'error.main' : 'text.secondary'} /><Mesure large={large} nom="Ventes" part={b.pc} max={max} ton="success.main" /></>)}
      </Box>
      <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: { md: 'flex-end' } }}>{actions(b).map(([t, ton]) => <Pastille key={t} ton={ton}>{t}</Pastille>)}</Box>
    </Box>
  )
  return (
    <Box component="section" aria-label={`${b.nom}${ou(b)}`} sx={{ borderTop: '1px solid', borderColor: 'divider' }}>
      <Repli titre={resume}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: gagne ? 'minmax(0, 2fr) minmax(0, 1fr)' : 'minmax(0, 1fr)' } }}>
          <Bloc titre="Pourquoi">{pourquoi(b)}</Bloc>
          {gagne && <Bloc titre="Tu y gagnes">{gagne[0].toUpperCase()}{gagne.slice(1)}.</Bloc>}
        </Box>
        {b.sortir.length > 0 && <Partie icone={<SwapHorizOutlined />} ton="orange" titre="Ce qui sort" droite="Ce qui prend sa place"><Suite label={`Échanges : ${b.nom}`} lignes={b.sortir.map((p) => <Echange key={p.key} g={g} A={A} p={p} entree={b.entrer.find((x) => x.c.code === remplacant(p)?.code)} />)} /></Partie>}
        {b.remplacer.length > 0 && <Partie icone={<ShoppingCartOutlined />} titre="À remplacer à la prochaine commande"><Suite label={`À remplacer : ${b.nom}`} lignes={b.remplacer.map((x) => <Remplacement key={x.p.key} b={x} g={g} A={A} proposer={x.st === 'tour'} garder="Garder l’ancien" />)} /></Partie>}
        {b.decider.length > 0 && <Partie icone={<HelpOutlineOutlined />} titre="À toi de décider"><Suite label={`À décider : ${b.nom}`} lignes={b.decider.map((x) => <Remplacement key={x.p.key} b={x} g={g} A={A} proposer garder="Ne plus proposer" />)} /></Partie>}
        {b.signatures.length > 0 && <Partie icone={<FavoriteOutlined />} ton="vert" titre="On n’y touche pas"><Suite label={`Signatures : ${b.nom}`} lignes={b.signatures.map((p) => <Box component="li" key={p.key} sx={{ py: 1, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{p.nom}</Typography><Signature /><Petit>{rythme(A, p)}</Petit></Box>)} /></Partie>}
        {b.sur && enTrop.length > 0 && <Partie icone={<Inventory2Outlined />} ton="orange" titre="Trop de stock, à écouler avant d’en reprendre"><Suite label={`Trop de stock : ${b.nom}`} lignes={enTrop.map((p) => <Box component="li" key={p.key} sx={{ py: 1, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}><Box sx={{ flex: '1 1 220px', minWidth: 0 }}><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{p.nom}</Typography><Petit>{rythme(A, p)}. {n0(p.stk)} en stock</Petit></Box><Pastille ton="orange">{`${eur(p.exces)} de trop`}</Pastille></Box>)} /></Partie>}
        {b.liberer.length > 0 && <Partie icone={<LogoutOutlined />} ton="orange" titre="À écouler pour faire de la place"><Suite label={`À écouler : ${b.nom}`} lignes={b.liberer.map((p) => <Box component="li" key={p.key} sx={{ py: 1 }}><Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{p.nom}</Typography><Petit>{rythme(A, p)}. {n0(p.stk)} en stock, {eur(p.val)}</Petit></Box>)} /></Partie>}
        {b.attente.length > 0 && <Partie icone={<AddCircleOutlineOutlined />} ton="vert" titre={b.zone === 'Mini-fûts' ? 'À faire entrer' : 'À faire entrer dès qu’une place se libère'}><Suite label={`À faire entrer : ${b.nom}`} lignes={b.attente.map((x) => <Box component="li" key={x.c.code} sx={{ py: 1 }}><Typography sx={{ fontWeight: 600 }}>{nomRef(x.c)}</Typography><Petit>{n0(x.q)} à prendre, {eur(x.cout)}</Petit></Box>)} /></Partie>}
        {b.l.length > 1 && (
          <Repli titre={`Par unité de besoin (${n0(b.l.length)})`}>
            <Tableau label={`Unités de besoin : ${b.nom}`} colonnes={['Unité de besoin', 'Références', 'Place', 'Stock', b.zone === MIXTE ? 'Ventes cave' : 'Ventes', 'À changer']} lignes={b.l.map((u) => ({ cle: u.ub, cases: [<b key="u">{u.ub}</b>, n0(u.refs), pc(u.place?.pr ?? 0), pc((u.val * b.ps) / Math.max(1, b.val)), pc(u.place?.pc ?? 0),
              [u.sortir.length + u.remplacer.length > 0 && `${n0(u.sortir.length + u.remplacer.length)} à changer`, u.place?.change && `${u.place.change > 0 ? '+' : '−'}${accorde(Math.abs(u.place.change), 'place')}`].filter(Boolean).join(', ')] }))} />
          </Repli>
        )}
        <Repli titre={`Tous les produits (${n0(b.refs)})`}><Produits g={g} A={A} b={b} /></Repli>
      </Repli>
    </Box>
  )
}

// Si tu appliques tout : le magasin d'aujourd'hui, puis celui d'après
function AvantApres({ A, un, l }: { A: Analyse; un: string | null; l: Besoin[] }) {
  const sortir = l.flatMap((b) => b.sortir), entrent = somme(l, (b) => b.entrer.length), rempl = somme(l, (b) => b.remplacer.length), refs = somme(l, (b) => b.refs), coeur = somme(l, (b) => b.coeur), total = somme(l, (b) => b.coeurTotal)
  const dort = A.P.filter((p) => (un === null || p.univ === un) && p.r !== 'cof' && p.stk > p.stb && p.q <= 0), va = somme(dort, (p) => p.val), sort = new Set([...sortir, ...l.flatMap((b) => b.liberer)].map((p) => p.key)), vb = va - somme(dort.filter((p) => sort.has(p.key)), (p) => p.val), marge = somme(l, (b) => Math.max(0, b.gain))
  const cases: [string, ReactNode, ReactNode][] = [['Références', n0(refs), n0(refs - sortir.length + entrent)], ['Cœur de gamme en rayon', n0(coeur), `${n0(Math.min(total, coeur + entrent + rempl))} sur ${n0(total)}`], ['Stock sans aucune vente', eur(va), eur(vb)]]
  return (
    <Box component="section" aria-label="Si tu appliques tout" sx={{ mt: 2, p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
      <Typography component="h3" sx={{ fontWeight: 700, mb: 1 }}>Si tu appliques tout</Typography>
      <Box component="dl" sx={{ m: 0, display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
        {cases.filter(([k]) => total > 0 || k !== 'Cœur de gamme en rayon').map(([k, avant, apres]) => (
          <Box key={k}><Typography component="dt" variant="body2" color="text.secondary">{k}</Typography>
            <Box component="dd" sx={{ m: 0, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', fontSize: '1.125rem' }}><span>{avant}</span><ArrowForwardOutlined aria-label="puis" fontSize="small" sx={{ color: 'text.secondary' }} /><b>{apres}</b></Box></Box>
        ))}
        <Box><Typography component="dt" variant="body2" color="text.secondary">Marge par an</Typography><Box component="dd" sx={{ m: 0, fontSize: '1.125rem' }}><b>{marge > 5 ? signe(marge) : 'Stable'}</b></Box></Box>
      </Box>
    </Box>
  )
}

const PREMIERS = 5
export function Choix({ g, A, un }: { g: Gamme; A: Analyse; un: string }) {
  const [tout, setTout] = useState(false)
  const l = besoins(g, A, un).sort((a, b) => Number(b.sur) - Number(a.sur) || b.exces - a.exces), revoir = l.filter(aRevoir), bien = l.filter((b) => !aRevoir(b)), vus = tout ? revoir : revoir.slice(0, PREMIERS), autres = revoir.length - PREMIERS
  const max = Math.max(0.01, ...l.filter((b) => !seul(b)).flatMap((b) => [b.pr, b.pc, b.ps, b.pv]))
  return (
    <Carte id="gamme-choix" titre={`${accorde(revoir.length, 'besoin')} à revoir`} aide="gammeChoix" icone={<Rond icone={<ChecklistOutlined />} />}>
      {!revoir.length && <LigneVide>Rien à changer.</LigneVide>}
      {vus.map((b) => <Fiche key={b.cle} g={g} A={A} b={b} max={max} />)}
      {autres > 0 && <Button onClick={() => setTout((x) => !x)} className="pas-a-l-impression" sx={{ minHeight: 48 }}>{tout ? 'Voir moins' : autres > 1 ? `Voir les ${n0(autres)} autres` : 'Voir l’autre'}</Button>}
      {bien.length > 0 && <Box sx={{ borderTop: '1px solid', borderColor: 'divider' }}><Repli titre={accorde(bien.length, 'besoin équilibré', 'besoins équilibrés')}>{bien.map((b) => <Fiche key={b.cle} g={g} A={A} b={b} max={max} />)}</Repli></Box>}
      <AvantApres A={A} un={un} l={l} />
    </Carte>
  )
}

// ── Tout le magasin : une ligne par univers, part des références, du stock et des ventes (la place,
// elle, se lit dans un univers : un emplacement au sol et une place en meuble ne se comparent pas, Joseph, 30/12/2026), puis l'avant / après global
export function ChoixMagasin({ g, A, liste, ouvrir }: { g: Gamme; A: Analyse; liste: string[]; ouvrir: (u: string) => void }) {
  const U = liste.map((u) => {
    const l = besoins(g, A, u), revoir = l.filter(aRevoir), P = A.P.filter((p) => p.univ === u && p.r !== 'cof')
    return { u, l, revoir, refs: somme(l, (b) => b.refs), val: somme(P, caveSeule), stock: somme(P, (p) => p.val), vendu: somme(P, (p) => Math.max(0, p.q) * p.cout), exces: somme(l, (b) => b.exces), ca: somme(P, (p) => p.cg), changer: somme(l, produits) }
  })
  const T = { refs: Math.max(1, somme(U, (x) => x.refs)), val: Math.max(1, somme(U, (x) => x.val)), ca: Math.max(1, somme(U, (x) => x.ca)), stock: Math.max(1, somme(U, (x) => x.stock)), vendu: Math.max(1, somme(U, (x) => x.vendu)) }
  const lignes = U.map((x) => { const pr = x.refs / T.refs, ps = x.val / T.val, pcv = x.ca / T.ca, [s, v] = x.u === MIXTE ? [x.stock / T.stock, x.vendu / T.vendu] : [ps, pcv]; return { ...x, pr, ps, pc: pcv, sur: v > 0 && x.exces >= 100 && x.exces >= 0.2 * x.val && s - v >= 0.03 && s >= 1.25 * v } })
  const max = Math.max(0.01, ...lignes.flatMap((x) => [x.pr, x.ps, x.pc]))
  return (
    <Carte titre="Univers par univers">
      {lignes.map((x) => (
        <ButtonBase key={x.u} onClick={() => ouvrir(x.u)} aria-label={x.u} sx={{ width: '100%', minHeight: 48, py: 1.5, borderTop: '1px solid', borderColor: 'divider', textAlign: 'left', fontFamily: 'inherit', fontSize: '1rem', display: 'grid', columnGap: 3, rowGap: 1, alignItems: 'center', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1.1fr) 24px' } }}>
          <Box component="span" sx={{ display: 'flex', gap: 1.25, alignItems: 'baseline', fontWeight: 700 }}>
            <Box component="span" role="img" aria-label={x.sur ? 'Surstock' : x.revoir.length ? 'À ajuster' : 'Équilibré'} sx={{ width: 12, height: 12, borderRadius: '50%', flexShrink: 0, bgcolor: x.sur ? 'error.main' : x.revoir.length ? 'warning.main' : 'success.main' }} />
            <span>{x.u}<Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>{accorde(x.refs, 'référence')}</Typography></span>
          </Box>
          <Box component="span" sx={{ display: 'grid', gap: 0.25 }}><Mesure large nom="Références" part={x.pr} max={max} ton="text.disabled" /><Mesure large nom="Stock" part={x.ps} max={max} ton={x.sur ? 'error.main' : 'text.secondary'} /><Mesure large nom="Ventes" part={x.pc} max={max} ton="success.main" /></Box>
          <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: { md: 'flex-end' } }}>
            <Pastille ton={x.revoir.length ? 'orange' : 'vert'}>{x.revoir.length ? `${accorde(x.revoir.length, 'besoin')} à revoir` : 'Équilibré'}</Pastille>
            {x.changer > 0 && <Pastille ton="gris">{`${accorde(x.changer, 'produit')} à changer`}</Pastille>}
          </Box>
          <ChevronRightOutlined aria-hidden sx={{ display: { xs: 'none', md: 'block' }, color: 'text.secondary' }} />
        </ButtonBase>
      ))}
      <AvantApres A={A} un={null} l={U.flatMap((x) => x.l)} />
    </Carte>
  )
}
