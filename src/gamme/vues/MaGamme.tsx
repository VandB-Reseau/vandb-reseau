import { useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Card from '@mui/material/Card'
import Checkbox from '@mui/material/Checkbox'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined'
import { LigneVide, styleBloc } from '../../components/Section'
import { styleSousNavigation } from '../../components/Onglets'
import { Pastille } from '../../components/Social'
import { bilan, garderAncien, moteur as E, nomRef, type Analyse, type Bilan, type Referentiel } from '../etat'
import type { Bascule, EtatBascule, Produit } from '../moteur/moteur'
import type { Gamme } from '../useGamme'
import { Carte, Element, Liste, Motif, Nombre, Petit, Repli, Suite, Tableau, eur, n0, pc, s, signe } from '../ui'
import { Actions, type Vue } from './AFaire'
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

const phrase = (b: Bilan) => {
  const l = [b.entrer.length && `${n0(b.entrer.length)} à faire entrer`, b.remplacer.length && `${n0(b.remplacer.length)} à remplacer`, b.sortir.length && `${n0(b.sortir.length)} à sortir`, b.decider.length && `${n0(b.decider.length)} à décider`].filter(Boolean)
  return l.length ? l.join(', ') : 'rien à changer'
}
function CarteBilan({ titre, b }: { titre: string; b: Bilan }) {
  const chiffres: [string, string][] = [['Références en stock', n0(b.refs)], ['Cœur de gamme en rayon', b.coeurTotal ? `${n0(b.coeur)} sur ${n0(b.coeurTotal)}` : 'Aucun prévu'], ['Part du cœur de gamme dans les ventes', pc(b.partCoeur)], ['Stock à sortir', eur(b.valeurSortir)]]
  return (
    <Card component="section" aria-label="Bilan" sx={styleBloc}>
      <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.25rem', mb: 1.5 }}>{titre} : {phrase(b)}</Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
        {chiffres.map(([t, v]) => <Box key={t}><Typography sx={{ fontWeight: 700, fontSize: '1.25rem' }}>{v}</Typography><Petit>{t}</Petit></Box>)}
      </Box>
    </Card>
  )
}

function Ensemble({ g, A, liste, referentiel, ouvrir, aller }: { g: Gamme; A: Analyse; liste: string[]; referentiel: Referentiel; ouvrir: (u: string) => void; aller: (v: Vue) => void }) {
  const ca = Object.values(A.un).reduce((t, u) => t + u.ca, 0)
  return (
    <>
      <CarteBilan titre="Tout le magasin" b={bilan(A, null)} />
      <Carte titre="Univers par univers">
        <Tableau label="Univers par univers" colonnes={['Univers', 'Part du CA', 'Références', 'Cœur de gamme', 'À faire entrer', 'À remplacer', 'À sortir', 'À décider']} lignes={liste.map((u) => {
          const b = bilan(A, u)
          return { cle: u, cases: [
            <ButtonBase key="u" onClick={() => ouvrir(u)} sx={{ minHeight: 48, fontWeight: 700, fontFamily: 'inherit', fontSize: '1rem', gap: 0.5 }}>{u}<ChevronRightOutlined fontSize="small" /></ButtonBase>,
            pc(ca ? A.un[u].ca / ca : 0), n0(b.refs), b.coeurTotal ? `${n0(b.coeur)} sur ${n0(b.coeurTotal)}` : '', ...[b.entrer, b.remplacer, b.sortir, b.decider].map((l) => (l.length ? n0(l.length) : '')),
          ] }
        })} />
      </Carte>
      <Actions g={g} A={A} pour="gamme" aller={aller} />
      <Classement g={g} A={A} referentiel={referentiel} />
    </>
  )
}

// ── Une page d'univers : bilan, place, faire entrer, remplacer, sortir, décider, le reste
function Univers({ g, A, un }: { g: Gamme; A: Analyse; un: string }) {
  const b = bilan(A, un), e = g.calcul.etat
  const carte = (n: number, titre: string, l: unknown[], vide: string, texte: string, corps: ReactNode) => (
    <Carte titre={`${n}. ${titre}${l.length ? ` (${n0(l.length)})` : ''}`} aide={n === 3 ? 'gammeRemplacements' : undefined}>
      {l.length ? <><Typography variant="body2" sx={{ mb: 1 }}>{texte}</Typography>{corps}</> : <LigneVide>{vide}</LigneVide>}
    </Carte>
  )
  const remplacements = (l: Bascule[], titre: string, o: (x: Bascule) => { proposer?: boolean; garder?: string }) => <Suite label={titre} lignes={l.map((x) => <Remplacement key={x.p.key} b={x} g={g} A={A} {...o(x)} />)} />
  return (
    <>
      <CarteBilan titre={un} b={b} />
      <Place g={g} A={A} un={un} />
      {carte(2, 'À faire entrer', b.entrer, 'Tout le cœur de gamme de cet univers est en rayon ou arrive en remplacement.', `Cœur de gamme absent de ton magasin, du plus utile au moins utile. ${e.maxEntre ? `${e.maxEntre} au plus par commande, ` : ''}${eur(b.entrer.reduce((t, x) => t + x.cout, 0))} au total.`, (
        <Tableau label="À faire entrer" colonnes={['Produit', 'Unité de besoin', 'À prendre', 'Coût']} lignes={b.entrer.map((x) => ({ cle: x.c.code, cases: [<b key="n">{nomRef(x.c)}</b>, x.ub, n0(x.q), eur(x.cout)] }))} />
      ))}
      {carte(3, 'À remplacer', b.remplacer, 'Aucun produit épuisé à remplacer.', `Produits épuisés ou presque : ne les recommande pas, mets l’équivalent du cœur de gamme à la même place.${b.remplacer.some((x) => x.st === 'tour') ? ` ${e.maxBasc} au plus par commande : ceux qui ont le bouton « Remplacer » attendent leur tour.` : ''}`, remplacements(b.remplacer, 'À remplacer', (x) => ({ proposer: x.st === 'tour', garder: 'Garder l’ancien' })))}
      {carte(4, 'À sortir', b.sortir, 'Aucune référence à sortir.', 'Vends ce qui reste, sans recommander.', <Sortir g={g} A={A} l={b.sortir} />)}
      {carte(5, 'À toi de décider', b.decider, 'Rien à trancher.', 'Un équivalent existe, mais pas tout à fait comparable. Sans réponse, l’ancien produit reste.', remplacements(b.decider, 'À toi de décider', () => ({ proposer: true, garder: 'Ne plus proposer' })))}
      <Reste g={g} A={A} un={un} />
    </>
  )
}

// Même tableau pour tous : emplacements pour la bière au sol, références partout ailleurs
interface LignePlace { ub: string; unite: 'emplacement' | 'référence'; n: number; vise: number; pr: number; pc: number; change: number; local?: boolean; detail: ReactNode; m?: number }
function lignesPlace(g: Gamme, A: Analyse, un: string): LignePlace[] {
  const e = g.calcul.etat, gains = E.simule(A, e.report / 100, e.elast / 100).ub, noms = (l: { nom: string }[]) => l.slice(0, 3).map((p) => p.nom).join(', ') + (l.length > 3 ? ` et ${l.length - 3} autre${s(l.length - 3)}` : '')
  const sol = un === 'Bière' ? E.sol(A, e.solTot) : null
  const auSol: LignePlace[] = (sol?.l ?? []).map((u) => {
    const change = Math.abs(u.d) >= 2 ? u.d : 0, reste = u.d - u.plus.reduce((t, x) => t + x.n, 0), passer = -u.d - u.ret.length
    return { ub: u.ub, unite: 'emplacement', n: u.n, vise: u.vise, pr: u.pr, pc: u.pc, change, m: gains[`Bière au sol|${u.ub}`]?.m, detail: change ? [
      change > 0 && u.plus.length > 0 && `Un emplacement de plus pour : ${u.plus.map((x) => x.p.nom + (x.n > 1 ? ` (+${x.n})` : '')).join(', ')}.`,
      change > 0 && reste > 0 && `${reste} à remplir avec le cœur de gamme de ce style.`,
      change < 0 && u.ret.length > 0 && `Retire d’abord : ${noms(u.ret)}.`,
      change < 0 && passer > 0 && `Passe en crémaillère ${passer} bière${s(passer)} du cœur de gamme, les moins vendues.`,
    ].filter(Boolean).join(' ') : '' }
  })
  const autres: LignePlace[] = A.ubs.filter((u) => u.univ === un && u.r !== 'cof' && u.zone !== 'Bière au sol').map((u) => {
    const vise = u.vise ?? u.refs, d = vise - u.refs, change = (u.st === 'peu' && d > 0) || (u.st === 'trop' && d < 0) ? d : 0
    const entre = A.plan.aj.filter((x) => x.ub === u.ub).map((x) => ({ nom: nomRef(x.c) })), sort = A.plan.X.filter((p) => p.ub === u.ub)
    return { ub: u.ub, unite: 'référence', n: u.refs, vise, pr: u.pr, pc: u.pc, change, local: u.local, m: gains[`${u.zone ?? u.univ}|${u.ub}`]?.m,
      detail: change > 0 ? (entre.length ? `Fais entrer : ${noms(entre)}.${change > entre.length ? ` Puis ${change - entre.length} à ton choix.` : ''}` : 'À ton choix : tout le cœur de gamme y est déjà.')
        : change < 0 ? (sort.length ? `Retire d’abord : ${noms(sort)}.` : 'Ne recommande pas les moins vendues.') : '' }
  })
  return [...auSol, ...autres].sort((a, b) => Number(!a.change) - Number(!b.change) || b.pc - a.pc)
}
function Place({ g, A, un }: { g: Gamme; A: Analyse; un: string }) {
  const l = lignesPlace(g, A, un), changer = l.filter((x) => x.change), bien = l.filter((x) => !x.change)
  const tableau = (x: LignePlace[], label: string) => (
    <Tableau label={label} colonnes={['Unité de besoin', 'Aujourd’hui', 'Part de la place', 'Part des ventes', 'Conseil']} lignes={x.map((u) => ({ cle: `${u.unite}-${u.ub}`, cases: [
      <><b>{u.ub}</b>{u.unite === 'emplacement' ? ', au sol' : ''} {u.local && <Pastille ton="type">Ta région</Pastille>}{u.detail && <Petit>{u.detail}</Petit>}</>,
      `${n0(u.n)} ${u.unite}${s(u.n)}`, pc(u.pr), pc(u.pc),
      u.change ? <><Pastille ton={u.change > 0 ? 'vert' : 'orange'}>{u.change > 0 ? `Ajoute ${u.change}` : `Retire ${-u.change}`}</Pastille><Petit>pour arriver à {n0(u.vise)}</Petit></> : <Pastille ton="gris">Bien</Pastille>,
    ] }))} />
  )
  const marge = l.reduce((t, x) => t + (x.m ?? 0), 0)
  return (
    <Carte titre={`1. La place de chaque unité de besoin${changer.length ? ` (${changer.length} à changer)` : ''}`} aide="gammePresence">
      {changer.length ? <>{marge > 0 && <Typography variant="body2" sx={{ mb: 1 }}>Donner à chacune la place que ses ventes méritent : environ <b>{signe(marge)} de marge par an</b>.</Typography>}{tableau(changer, 'Place à changer')}</> : <LigneVide>Chaque unité de besoin a la place que ses ventes méritent.</LigneVide>}
      {bien.length > 0 && <Repli titre={`Bien placées (${bien.length})`}>{tableau(bien, 'Bien placées')}</Repli>}
      {un === 'Bière' && <Emplacements g={g} A={A} />}
    </Carte>
  )
}

function Emplacements({ g, A }: { g: Gamme; A: Analyse }) {
  const e = g.calcul.etat, o = E.sol(A, e.solTot), stars = E.doubler(A).sort((a, b) => Number(a.n >= 2) - Number(b.n >= 2))
  if (!o) return null
  return (
    <>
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
      <Repli titre="Corriger le nombre d’emplacements au sol">
        <Box sx={{ pt: 1, pb: 1 }}><Nombre visible largeur={300} label="Emplacements disponibles (0 = comme aujourd’hui)" valeur={e.solTot} desactive={!g.ecriture} onChange={(v) => g.agir((n) => { n.solTot = Math.round(v) })} /></Box>
        <Liste label="Emplacements par bière">
          {o.refs.map((p) => <Element key={p.key} titre={p.nom} fin={<Nombre largeur={72} max={20} label={`Emplacements : ${p.nom}`} valeur={e.empl[p.key] ?? 1} desactive={!g.ecriture} onChange={(v) => g.agir((n) => { if (Math.round(v) === 1) delete n.empl[p.key]; else n.empl[p.key] = Math.round(v) })} />} />)}
        </Liste>
      </Repli>
    </>
  )
}

function Sortir({ g, A, l }: { g: Gamme; A: Analyse; l: Produit[] }) {
  const garder = (p: Produit, m: string) => g.agir((e) => { if (p.bas?.st === 'ecoule') garderAncien(A, e, p.bas, m); else e.destNon[p.key] = { m, d: A.auj } }, { message: `${p.nom} reste dans ta gamme.` })
  const suite = (p: Produit) => (p.bas?.st === 'ecoule' && p.bas.e ? `Ensuite : ${nomRef(p.bas.e)}` : p.note?.[0] === 'arreter' ? p.note[1] : '')
  return (
    <Tableau label="À sortir" colonnes={['Produit', 'Unité de besoin', 'En stock', 'Valeur', 'Conseil', '']} lignes={l.map((p) => ({ cle: p.key, cases: [
      <><b>{p.nom}</b><Petit>{suite(p)}</Petit></>, p.ub, n0(p.stk), eur(p.val),
      A.dst?.has(p.key) ? <Pastille ton="orange">À vendre ce mois-ci</Pastille> : <Pastille ton="gris">Laisse s’écouler</Pastille>,
      g.ecriture && <Motif libelle="Garder" nom={p.nom} motifs={['Je veux le garder', 'Mes clients le demandent', 'Produit local', 'Vient d’arriver']} onChoisir={(m) => garder(p, m)} />,
    ] }))} />
  )
}

function Reste({ g, A, un }: { g: Gamme; A: Analyse; un: string }) {
  const e = g.calcul.etat, de = (k: EtatBascule) => A.C.L.filter((b) => b.p.univ === un && b.st === k)
  const P = A.P.filter((p) => p.univ === un && p.r !== 'cof'), gardes = P.filter((p) => e.destNon[p.key] && p.note?.[0] === 'garder')
  const mieux = P.filter((p) => p.q > 0).sort((a, b) => b.marge - a.marge).slice(0, 10), bloque = P.filter((p) => p.stk > 0 && p.exces > 0).sort((a, b) => b.exces - a.exces).slice(0, 10)
  const craft = de('craft').length ? A.C.liste.filter((c) => /^Craft/.test(c.ub)).sort((a, b) => (b.p?.q ?? 0) - (a.p?.q ?? 0)).slice(0, 5).map(nomRef) : []
  const bloc = (k: EtatBascule, titre: string, proposer = false) => { const l = de(k); return l.length > 0 && <Repli titre={`${titre} (${l.length})`}><Suite label={titre} lignes={l.map((b) => <Remplacement key={b.p.key} b={b} g={g} A={A} proposer={proposer} />)} /></Repli> }
  return (
    <>
      <Carte titre="6. À garder">
        <Typography variant="body2">Tout le reste est ton choix : recommande ce qui se vend.</Typography>
        {craft.length > 0 && <Typography variant="body2" sx={{ mt: 1 }}><b>Craft :</b> les références tournent, sans remplacement un pour un. Au réassort, prends d’abord : {craft.join(', ')}.</Typography>}
        {bloc('top', 'Meilleures ventes hors cœur de gamme', true)}
        {bloc('libre', 'Équivalent déjà en rayon : garde les deux si les deux se vendent')}
        {bloc('fait', 'Déjà remplacés')}
        {bloc('garde', 'Gardés à ta demande')}
        {gardes.length > 0 && <Repli titre={`Retirés de la liste à sortir (${gardes.length})`}><Liste label="Retirés de la liste à sortir">{gardes.map((p) => <Element key={p.key} titre={p.nom} detail={e.destNon[p.key].m} fin={g.ecriture && <Button size="small" aria-label={`Remettre à sortir : ${p.nom}`} onClick={() => g.agir((n) => { delete n.destNon[p.key] })} sx={bouton}>Remettre à sortir</Button>} />)}</Liste></Repli>}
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
  const unites = [...new Set([...Object.values(referentiel.classement), ...referentiel.coeur.l.map((l) => l[2]), ...A.ubs.map((u) => u.ub)])].sort((a, b) => a.localeCompare(b, 'fr'))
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
