import { useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Checkbox from '@mui/material/Checkbox'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import AddCircleOutlineOutlined from '@mui/icons-material/AddCircleOutlineOutlined'
import FavoriteBorderOutlined from '@mui/icons-material/FavoriteBorderOutlined'
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined'
import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined'
import ViewModuleOutlined from '@mui/icons-material/ViewModuleOutlined'
import { LigneVide, styleBloc } from '../../components/Section'
import { styleSousNavigation } from '../../components/Onglets'
import { Pastille } from '../../components/Social'
import { bilan, moteur as E, nomRef, retirerSignature, type Analyse, type Bilan, type Referentiel } from '../etat'
import type { EtatBascule, Produit } from '../moteur/moteur'
import type { Gamme } from '../useGamme'
import { Anneau, Carte, Element, Liste, Nombre, Repli, Rond, Suite, Tuile, eur, grilleTuiles, n0, pc, s, type TonIcone } from '../ui'
import { Actions, type Vue } from './AFaire'
import { Choix, ChoixMagasin } from './Choix'
import { MaPlace } from './Place'
import { References } from './References'
import { Remplacement } from './Remplacement'

// Le travail de la gamme (Joseph, 29/12/2026) : une vue d'ensemble, puis une page par univers. Toutes les pages d'univers ont
// les mêmes blocs, dans le même ordre, même vides ; un produit n'apparaît que dans une seule recommandation.
const bouton = { minHeight: { xs: 48, md: 36 } }
const TOUT = 'tout'
const deux = { display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } } as const

export function MaGamme({ g, A, referentiel, univers, ouvrir, aller }: { g: Gamme; A: Analyse; referentiel: Referentiel; univers: string | null; ouvrir: (u: string | null) => void; aller: (v: Vue) => void }) {
  const liste = Object.keys(E.UNIV).filter((u) => A.un[u]), un = univers && liste.includes(univers) ? univers : null
  return (
    <Stack spacing={2}>
      <Tabs value={un ?? TOUT} onChange={(_, v: string) => ouvrir(v === TOUT ? null : v)} variant="scrollable" scrollButtons="auto" aria-label="Univers" className="pas-a-l-impression" sx={styleSousNavigation}>
        <Tab value={TOUT} label="Tout le magasin" />
        {liste.map((u) => <Tab key={u} value={u} label={u} />)}
      </Tabs>
      {un ? <Univers key={un} g={g} A={A} un={un} /> : <Ensemble g={g} A={A} liste={liste} referentiel={referentiel} ouvrir={ouvrir} aller={aller} />}
    </Stack>
  )
}

// Un geste, une icône, une couleur : les mêmes dans le bilan, le tableau des univers et les titres des blocs
type Geste = 'entrer' | 'remplacer' | 'sortir' | 'decider'
const GESTES: [Geste, string, ReactNode, TonIcone][] = [['entrer', 'À faire entrer', <AddCircleOutlineOutlined key="e" />, 'vert'], ['remplacer', 'À remplacer', <SwapHorizOutlined key="r" />, 'neutre'], ['sortir', 'À sortir', <LogoutOutlined key="s" />, 'orange'], ['decider', 'À décider', <HelpOutlineOutlined key="d" />, 'neutre']]
function CarteBilan({ titre, b, lien }: { titre: string; b: Bilan; lien?: boolean }) {
  return (
    <Card component="section" aria-label="Bilan" sx={styleBloc}>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.25rem', mb: 0.5 }}>{titre}</Typography>
      <Typography sx={{ mb: 1.5 }}>{lien && <><b>{n0(b.refs)}</b> référence{s(b.refs)} en stock</>}</Typography>
      <Box sx={{ display: 'grid', gap: { xs: 2, md: 3 }, alignItems: 'center', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '300px minmax(0, 1fr)' } }}>
        {b.coeurTotal ? <Anneau part={b.coeur / b.coeurTotal} titre="Cœur de gamme en rayon" detail={<>{n0(b.coeur)} sur {n0(b.coeurTotal)}<br />{pc(b.partCoeur)} des ventes</>} />
          : <Typography color="text.secondary">Pas de cœur de gamme dans cet univers</Typography>}
        <Box sx={{ ...grilleTuiles, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' } }}>
          {GESTES.map(([k, nom, icone, ton]) => <Tuile key={k} icone={icone} ton={ton} valeur={n0(b[k].length)} libelle={nom} onClick={lien && b[k].length ? () => document.getElementById('gamme-choix')?.scrollIntoView({ behavior: 'smooth' }) : undefined} />)}
        </Box>
      </Box>
    </Card>
  )
}

function Ensemble({ g, A, liste, referentiel, ouvrir, aller }: { g: Gamme; A: Analyse; liste: string[]; referentiel: Referentiel; ouvrir: (u: string) => void; aller: (v: Vue) => void }) {
  return (
    <>
      <CarteBilan titre="Tout le magasin" b={bilan(A, null)} />
      <ChoixMagasin g={g} A={A} liste={liste} ouvrir={ouvrir} />
      <References g={g} classement={referentiel.classement} />
      <MaPlace g={g} A={A} />
      <Actions g={g} A={A} pour="gamme" aller={aller} />
      <Classement g={g} A={A} referentiel={referentiel} />
    </>
  )
}

// ── Une page d'univers : bilan, place, puis une fiche par unité de besoin, toutes bâties pareil (Joseph, 30/12/2026)
function Univers({ g, A, un }: { g: Gamme; A: Analyse; un: string }) {
  return (
    <>
      <CarteBilan titre={un} b={bilan(A, un)} lien />
      <Choix g={g} A={A} un={un} />
      <MaPlace g={g} A={A} un={un} />
      {un === 'Bière' && <Emplacements g={g} A={A} />}
      <Reste g={g} A={A} un={un} />
    </>
  )
}

// Place de chaque unité de besoin : emplacements pour la bière au sol, références partout ailleurs. Les meubles ne s'étirent pas :
// une unité de besoin ne gagne de la place que si une autre en rend, ou s'il en reste de libre. Ce qui en rend, ce sont les
// produits sans aucune vente et sans remplaçant (`liberer`) ; jamais un produit qui se vend.
export interface LignePlace { ub: string; unite: 'emplacement' | 'référence'; pr: number; pc: number; change: number; liberer: Produit[]; m?: number }
export function lignesPlace(g: Gamme, A: Analyse, un: string): LignePlace[] {
  const e = g.calcul.etat, gains = E.simule(A, e.report / 100, e.elast / 100).ub, sol = un === 'Bière' ? E.sol(A, e.places['Bière au sol'] ?? 0) : null
  const l: LignePlace[] = (sol?.l ?? []).map((u) => { const change = Math.abs(u.d) >= 2 ? u.d : 0; return { ub: u.ub, unite: 'emplacement', pr: u.pr, pc: u.pc, change, liberer: [], m: change ? gains[`Bière au sol|${u.ub}`]?.m : 0 } })
  const autres = A.ubs.filter((u) => u.univ === un && u.r !== 'cof' && u.zone !== 'Bière au sol')
  for (const z of new Set(autres.map((u) => u.zone ?? un))) {
    const U = autres.filter((u) => (u.zone ?? un) === z), zone = A.place.find((x) => x.z === z)
    const sorties = (ub: string) => A.P.filter((p) => p.ub === ub && p.trop && p.note?.[0] === 'arreter').length // déjà sorties faute de place : à ne pas rendre deux fois
    const rend = new Map(U.map((u) => [u.ub, u.st === 'trop' ? A.P.filter((p) => p.ub === u.ub && p.note?.[0] === 'garder' && p.note[1] === 'Jamais vendu').sort((a, b) => b.val - a.val).slice(0, Math.max(0, u.refs - sorties(u.ub) - (u.vise ?? u.refs))) : []]))
    let libre = Math.max(0, (zone?.cap ?? 0) - (zone?.n ?? 0)) + [...rend.values()].reduce((t, x) => t + x.length, 0)
    const prend = new Map<string, number>()
    for (const u of U.filter((x) => x.st === 'peu' && (x.vise ?? 0) > x.refs).sort((a, b) => b.pc - b.pr - (a.pc - a.pr))) { const n = Math.min(libre, (u.vise ?? 0) - u.refs); if (n > 0) prend.set(u.ub, n); libre -= n }
    const pris = [...prend.values()].reduce((t, n) => t + n, 0)
    let reste = pris
    for (const u of U) {
      const rendus = (rend.get(u.ub) ?? []).slice(0, reste), plus = prend.get(u.ub) ?? 0
      reste -= rendus.length
      l.push({ ub: u.ub, unite: 'référence', pr: u.pr, pc: u.pc, change: plus || -rendus.length || 0, liberer: rendus, m: plus ? ((gains[`${z}|${u.ub}`]?.m ?? 0) * plus) / ((u.vise ?? 0) - u.refs) : 0 })
    }
  }
  return l
}
function Emplacements({ g, A }: { g: Gamme; A: Analyse }) {
  const e = g.calcul.etat, o = E.sol(A, e.places['Bière au sol'] ?? 0), stars = E.doubler(A).sort((a, b) => Number(a.n >= 2) - Number(b.n >= 2))
  if (!o) return null
  return (
    <Carte titre="Emplacements au sol" icone={<Rond icone={<ViewModuleOutlined />} />}>
      {stars.length > 0 && (
        <Repli titre={`Bières qui méritent 2 emplacements au sol (${stars.length})`}>
          <Liste label="Bières à doubler">
            {stars.map((x) => (
              <Element key={x.p.key} titre={x.p.nom} detail={`${x.x.toFixed(1).replace('.', ',')} fois une bière au sol ordinaire, ${n0(x.p.p30)} ventes par mois, ${n0(x.p.stk)} en stock`}
                fin={x.n >= 2 ? <Pastille ton="vert">{x.n} emplacements</Pastille> : g.ecriture && <Button variant="outlined" size="small" aria-label={`Doubler la place : ${x.p.nom}`} onClick={() => g.agir((n) => { n.empl[x.p.key] = 2 }, { message: `${x.p.nom} : 2 emplacements.` })} sx={bouton}>Doubler la place</Button>} />
            ))}
          </Liste>
        </Repli>
      )}
      <Repli titre="Corriger les emplacements par bière">
        <Liste label="Emplacements par bière">
          {o.refs.map((p) => <Element key={p.key} titre={p.nom} fin={<Nombre largeur={72} max={20} label={`Emplacements : ${p.nom}`} valeur={e.empl[p.key] ?? 1} desactive={!g.ecriture} onChange={(v) => g.agir((n) => { if (Math.round(v) === 1) delete n.empl[p.key]; else n.empl[p.key] = Math.round(v) })} />} />)}
        </Liste>
      </Repli>
    </Carte>
  )
}

function Reste({ g, A, un }: { g: Gamme; A: Analyse; un: string }) {
  const e = g.calcul.etat, de = (k: EtatBascule) => A.C.L.filter((b) => b.p.univ === un && b.st === k)
  const P = A.P.filter((p) => p.univ === un && p.r !== 'cof'), gardes = P.filter((p) => e.destNon[p.key] && p.note?.[0] === 'garder')
  const jamais = P.filter((p) => p.note?.[0] === 'garder' && p.note[1] === 'Jamais vendu').sort((a, b) => b.val - a.val)
  const mieux = P.filter((p) => p.q > 0).sort((a, b) => b.marge - a.marge).slice(0, 10), bloque = P.filter((p) => p.stk > 0 && p.exces > 0).sort((a, b) => b.exces - a.exces).slice(0, 10)
  const craft = de('craft').length ? A.C.liste.filter((c) => /^Craft/.test(c.ub)).sort((a, b) => (b.p?.q ?? 0) - (a.p?.q ?? 0)).slice(0, 5).map(nomRef) : []
  const reste = craft.length + gardes.length + jamais.length + (['top', 'libre', 'fait', 'garde'] as const).reduce((t, k) => t + de(k).length, 0)
  const groupe = (k: EtatBascule, titre: string, proposer = false) => { const l = de(k); return l.length > 0 && <Repli titre={`${titre} (${l.length})`}><Suite label={titre} lignes={l.map((b) => <Remplacement key={b.p.key} b={b} g={g} A={A} proposer={proposer} />)} /></Repli> }
  return (
    <>
      <Carte titre="À garder" aide="gammeGarder" icone={<Rond icone={<FavoriteBorderOutlined />} ton="vert" />}>
        {!reste && <LigneVide>Tout le reste est ton choix.</LigneVide>}
        {craft.length > 0 && <Repli titre="Craft : à prendre d’abord au réassort"><Typography variant="body2">{craft.join(', ')}</Typography></Repli>}
        {groupe('top', 'Se vendent bien, hors cœur de gamme', true)}
        {groupe('libre', 'Ton choix, équivalent déjà en rayon')}
        {jamais.length > 0 && <Repli titre={`Aucune vente, à mettre en avant (${jamais.length})`}><Suite label="Aucune vente, à mettre en avant" lignes={jamais.map((p) => <Element key={p.key} titre={p.nom} detail={p.ub} fin={`${n0(p.stk)} en stock, ${eur(p.val)}`} />)} /></Repli>}
        {groupe('fait', 'Déjà remplacés')}
        {groupe('garde', 'Gardés à ta demande')}
        {gardes.length > 0 && <Repli titre={`Retirés de la liste à sortir (${gardes.length})`}><Liste label="Retirés de la liste à sortir">{gardes.map((p) => <Element key={p.key} titre={p.nom} detail={e.destNon[p.key].m} fin={g.ecriture && <Button size="small" aria-label={`Remettre à sortir : ${p.nom}`} onClick={() => g.agir((n) => retirerSignature(n, p.key))} sx={bouton}>Remettre à sortir</Button>} />)}</Liste></Repli>}
      </Carte>
      <Repli carte titre="Repères : ce qui rapporte, ce qui bloque de l’argent">
        <Box sx={deux}>
          <Box><Typography component="h3" sx={{ fontWeight: 700 }}>Les 10 qui rapportent le plus</Typography>{mieux.length ? <Liste label="Les 10 qui rapportent le plus">{mieux.map((p) => <Element key={p.key} titre={<>{p.nom} {p.stk <= 0 && <Pastille ton="rouge">Épuisé</Pastille>}</>} fin={`${eur(p.marge)} de marge`} />)}</Liste> : <LigneVide>Aucune vente.</LigneVide>}</Box>
          <Box><Typography component="h3" sx={{ fontWeight: 700 }}>Les 10 qui bloquent le plus d’argent</Typography>{bloque.length ? <Liste label="Les 10 qui bloquent le plus d’argent">{bloque.map((p) => <Element key={p.key} titre={p.nom} detail={`${n0(p.stk)} en stock`} fin={`${eur(p.exces)} de trop`} />)}</Liste> : <LigneVide>Rien à signaler.</LigneVide>}</Box>
        </Box>
      </Repli>
    </>
  )
}

function Classement({ g, A, referentiel }: { g: Gamme; A: Analyse; referentiel: Referentiel }) {
  const [cherche, setCherche] = useState('')
  const e = g.calcul.etat, t = E.nz(cherche), trouves = t.length < 3 ? [] : A.P.filter((p) => E.nz(p.nom).includes(t)).slice(0, 25)
  const unites = [...new Set([...Object.values(referentiel.classement).filter((u) => E.fine(u, '') === u), ...referentiel.coeur.l.map((l) => E.fine(l[2], l[1])), ...A.ubs.map((u) => u.ub)])].sort((a, b) => a.localeCompare(b, 'fr'))
  const retires = Object.keys(e.stop).length, promos = Object.keys(e.promo).length
  return (
    <Carte titre="Retrouver ou reclasser un produit">
      <TextField fullWidth label="Nom du produit" value={cherche} onChange={(x) => setCherche(x.target.value)} />
      {trouves.length > 0 && (
        <Liste label="Produits trouvés">
          {trouves.map((p) => (
            <Element key={p.key} titre={p.nom} detail={`${n0(p.q)} vendus, ${n0(p.stk)} en stock`} fin={(
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                <TextField select size="small" value={p.ub} disabled={!g.ecriture} onChange={(x) => { const v = x.target.value; g.agir((n) => { n.over[p.key] = v }, { message: 'Produit reclassé.' }) }} slotProps={{ select: { SelectDisplayProps: { 'aria-label': `Unité de besoin : ${p.nom}` } } }} sx={{ width: { xs: 240, md: 260 }, '& .MuiInputBase-root': { minHeight: { xs: 48, md: 40 } } }}>
                  {unites.map((u) => <MenuItem key={u} value={u} sx={{ minHeight: 40 }}>{u}</MenuItem>)}
                </TextField>
                <Box component="label" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 48 }}>
                  <Checkbox checked={!!p.cdg} disabled={!g.ecriture} onChange={(x) => { const v = x.target.checked ? 1 : 0; g.agir((n) => { n.cdg[p.key] = v }) }} slotProps={{ input: { 'aria-label': `Cœur de gamme : ${p.nom}` } }} sx={{ p: 1.5 }} />
                  <Typography variant="body2">Cœur de gamme</Typography>
                </Box>
              </Box>
            )} />
          ))}
        </Liste>
      )}
      {t.length >= 3 && !trouves.length && <LigneVide>Aucun produit trouvé.</LigneVide>}
      {g.ecriture && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
          {retires > 0 && <Button onClick={() => g.agir((n) => { n.stop = {} }, { message: 'Produits reproposés.' })} sx={{ minHeight: 48 }}>Reproposer {retires} produit{s(retires)} retiré{s(retires)} de la commande</Button>}
          {promos > 0 && <Button onClick={() => g.agir((n) => { n.promo = {} }, { message: 'Promos annulées.' })} sx={{ minHeight: 48 }}>Annuler {promos} produit{s(promos)} noté{s(promos)} en promo</Button>}
        </Box>
      )}
    </Carte>
  )
}
