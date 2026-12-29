import { useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { LigneVide } from '../../components/Section'
import { Pastille } from '../../components/Social'
import { moteur as E, nomRef, type Analyse, type Referentiel } from '../etat'
import type { EtatBascule, PlaceSol, UniteBesoin } from '../moteur/moteur'
import type { Gamme } from '../useGamme'
import { Carte, Element, Jauge, Liste, Nombre, Petit, Repli, eur, n0, pc, s, signe } from '../ui'
import { Remplacement } from './Remplacement'

const deux = { display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } } as const
const bouton = { minHeight: { xs: 48, md: 36 } }

export function MaGamme({ g, A, referentiel }: { g: Gamme; A: Analyse; referentiel: Referentiel }) {
  const univers = Object.keys(E.UNIV).filter((u) => A.un[u])
  const [choisi, setChoisi] = useState('Bière')
  const un = univers.includes(choisi) ? choisi : univers[0]
  return (
    <Stack spacing={2}>
      <ToggleButtonGroup exclusive size="small" value={un} onChange={(_, u: string | null) => u && setChoisi(u)} aria-label="Univers" sx={{ flexWrap: 'wrap' }}>
        {univers.map((u) => <ToggleButton key={u} value={u} sx={{ minHeight: 48, px: 2, textTransform: 'none' }}>{u}</ToggleButton>)}
      </ToggleButtonGroup>
      {un === 'Bière' && <AuSol g={g} A={A} />}
      <CoeurDeGamme g={g} A={A} un={un} />
      <Presence A={A} un={un} />
      <Reperes A={A} un={un} />
      <Classement g={g} A={A} referentiel={referentiel} />
    </Stack>
  )
}

function AuSol({ g, A }: { g: Gamme; A: Analyse }) {
  const e = g.calcul.etat, o = E.sol(A, e.solTot)
  if (!o) return null
  const gains = E.simule(A, e.report / 100, e.elast / 100).ub, gain = (u: PlaceSol) => gains[`Bière au sol|${u.ub}`]
  const total = (k: 'ca' | 'm') => o.l.reduce((t, u) => t + (gain(u)?.[k] ?? 0), 0)
  const places = (n: number) => `${n} emplacement${s(n)}`
  const ligne = (u: PlaceSol) => {
    const donnees = u.plus.reduce((t, x) => t + x.n, 0), reste = u.d - donnees, passer = -u.d - u.ret.length
    return (
      <Element key={u.ub} titre={u.ub} detail={<>{pc(u.pr)} des emplacements, {pc(u.pc)} des ventes au sol{gain(u) && u.d ? <Box component="span" sx={{ display: 'block' }}>{signe(gain(u).ca)} de CA, {signe(gain(u).m)} de marge par an</Box> : null}</>}
        fin={<Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}><Typography sx={{ fontWeight: 700 }}>{u.n}{u.d ? ` → ${u.vise}` : ''}</Typography><Pastille ton={u.d < 0 ? 'orange' : 'vert'}>{u.d ? `${u.d > 0 ? '+' : '−'}${Math.abs(u.d)}` : 'Bien'}</Pastille></Box>}>
        {u.plus.length > 0 && <Typography variant="body2">Donne un emplacement de plus à : {u.plus.map((x) => x.p.nom + (x.n > 1 ? ` (+${x.n})` : '')).join(', ')}.</Typography>}
        {u.d > 0 && reste > 0 && <Typography variant="body2">Il reste {places(reste)} à remplir : prends des bières de ce style au cœur de gamme.</Typography>}
        {u.ret.length > 0 && <Typography variant="body2">Retire d’abord : {u.ret.slice(0, 6).map((p) => p.nom).join(', ')}{u.ret.length > 6 ? ` et ${u.ret.length - 6} autres` : ''}.</Typography>}
        {u.d < 0 && passer > 0 && <Typography variant="body2">{u.ret.length ? 'Puis passe' : 'Passe'} en crémaillère {passer} de tes bières du cœur de gamme les moins vendues.</Typography>}
      </Element>
    )
  }
  const change = o.l.filter((u) => Math.abs(u.d) >= 2), bien = o.l.filter((u) => Math.abs(u.d) < 2), stars = E.doubler(A).sort((a, b) => Number(a.n >= 2) - Number(b.n >= 2))
  return (
    <Carte titre="Bières au sol : tes emplacements de caisses" aide="gammeSol">
      <Typography variant="body2" sx={{ mb: 1 }}>{o.T === o.n ? `${places(o.n)} aujourd’hui.` : `${places(o.n)} aujourd’hui, pour ${o.T} disponibles.`} <b>Gain estimé en les partageant selon tes ventes : {signe(total('ca'))} de CA et {signe(total('m'))} de marge par an</b>, sans rien acheter de plus.</Typography>
      {change.length ? <Liste label="Emplacements à changer">{change.map(ligne)}</Liste> : <LigneVide>Rien à changer.</LigneVide>}
      {bien.length > 0 && <Repli titre={`Presque bien ou bien placées (${bien.length})`}><Liste>{bien.map(ligne)}</Liste></Repli>}
      {stars.length > 0 && (
        <Box sx={{ mt: 2 }}>
          <Typography component="h3" sx={{ fontWeight: 700 }}>Tes stars méritent 2 emplacements</Typography>
          <Liste label="Bières à doubler">
            {stars.map((x) => (
              <Element key={x.p.key} titre={x.p.nom} detail={`${x.x.toFixed(1).replace('.', ',')} fois une bière au sol ordinaire, ${n0(x.p.p30)} ventes par mois, ${n0(x.p.stk)} en stock`}
                fin={x.n >= 2 ? <Pastille ton="vert">{places(x.n)}</Pastille> : g.ecriture && <Button variant="outlined" size="small" aria-label={`Doubler la place : ${x.p.nom}`} onClick={() => g.agir((n) => { n.empl[x.p.key] = 2 }, { message: `${x.p.nom} : 2 emplacements.` })} sx={bouton}>Doubler la place</Button>} />
            ))}
          </Liste>
        </Box>
      )}
      <Repli titre="Corriger le nombre d’emplacements">
        <Box sx={{ pt: 1, pb: 1 }}><Nombre visible largeur={300} label="Emplacements disponibles (0 = comme aujourd’hui)" valeur={e.solTot} desactive={!g.ecriture} onChange={(v) => g.agir((n) => { n.solTot = Math.round(v) })} /></Box>
        <Liste label="Emplacements par bière">
          {o.refs.map((p) => <Element key={p.key} titre={p.nom} fin={<Nombre largeur={72} max={20} label={`Emplacements : ${p.nom}`} valeur={e.empl[p.key] ?? 1} desactive={!g.ecriture} onChange={(v) => g.agir((n) => { if (Math.round(v) === 1) delete n.empl[p.key]; else n.empl[p.key] = Math.round(v) })} />} />)}
        </Liste>
      </Repli>
    </Carte>
  )
}

function CoeurDeGamme({ g, A, un }: { g: Gamme; A: Analyse; un: string }) {
  const C = A.C, L = C.L.filter((b) => b.p.univ === un), de = (k: EtatBascule) => L.filter((b) => b.st === k)
  const produits = A.P.filter((p) => p.univ === un && p.r !== 'cof' && C.parUb[p.ub]), stock = produits.filter((p) => p.stk > 0), coeur = stock.filter((p) => p.cdg)
  const ca = produits.reduce((t, p) => t + p.ca, 0), caCoeur = produits.filter((p) => p.cdg).reduce((t, p) => t + p.ca, 0)
  if (!produits.length) return <Carte titre="Cœur de gamme"><LigneVide>Le cœur de gamme ne contient aucun produit de cet univers.</LigneVide></Carte>
  const bloc = (k: EtatBascule, titre: string, texte: string, o: { fin?: boolean; proposer?: boolean; garder?: string } = {}) => {
    const l = de(k)
    return l.length > 0 && (
      <Repli key={`${un}-${k}`} titre={`${titre} (${l.length})`} ouvert={k === 'now'}>
        <Petit>{texte}</Petit>
        <Liste label={titre}>{l.map((b) => <Remplacement key={b.p.key} b={b} g={g} A={A} {...o} />)}</Liste>
      </Repli>
    )
  }
  const sortir = A.plan.X.filter((p) => p.univ === un).sort((a, b) => b.val - a.val), craft = de('craft'), sans = de('sans'), dort = de('dort')
  const craftCoeur = C.liste.filter((c) => /^Craft/.test(c.ub)).sort((a, b) => (b.p?.q ?? 0) - (a.p?.q ?? 0)).slice(0, 5).map(nomRef)
  const part = (titre: string, v: number, detail = '') => <Box sx={{ mt: 1 }}><Typography variant="body2">{titre} : <b>{pc(v)}</b>{detail}</Typography><Jauge part={v} libelle={titre} /></Box>
  return (
    <Carte titre="Cœur de gamme" aide="gammeRemplacements">
      {part('Part du chiffre d’affaires', ca ? caCoeur / ca : 0)}
      {part('Part des références en stock', stock.length ? coeur.length / stock.length : 0, ` (${coeur.length} sur ${stock.length})`)}
      {!g.calcul.etat.bascule && <Petit>Le remplacement est désactivé dans Ma commande : cette liste est seulement indicative.</Petit>}
      <Box sx={{ mt: 1 }}>
        {bloc('now', 'Remplace maintenant', 'Épuisés ou presque. Ne les recommande pas, mets l’équivalent à la même place.', { garder: 'Garder l’ancien' })}
        {bloc('fait', 'Déjà remplacés', 'L’équivalent a pris la suite.')}
        {bloc('tour', 'Au tour suivant', `Épuisés aussi, mais on limite à ${g.calcul.etat.maxBasc} remplacements par commande. En attendant, ils sont recommandés normalement.`, { proposer: true, garder: 'Garder l’ancien' })}
        {bloc('ecoule', 'Laisse s’écouler', 'Encore du stock. Vends-le, ne recommande pas : l’équivalent prendra la suite.', { fin: true, garder: 'Garder l’ancien' })}
        {bloc('avis', 'À toi de décider', 'Un équivalent existe, mais il n’est pas tout à fait comparable. Sans réponse de ta part, l’ancien produit reste.', { proposer: true, garder: 'Ne plus proposer' })}
        {bloc('top', 'Meilleures ventes hors cœur de gamme : garde-les', 'Elles font partie de la moitié du chiffre d’affaires. Aucun remplacement automatique.', { proposer: true })}
        {bloc('libre', 'Ton choix', 'L’équivalent est déjà dans ton magasin : tu fais ce que tu veux. Tant que le produit se vend, il est recommandé.')}
        {bloc('garde', 'Gardés à ta demande', 'Tu as choisi de les conserver.')}
        {sortir.length > 0 && <Repli key={`${un}-sortir`} titre={`Toutes les références à sortir en un an (${sortir.length})`}><Liste label="Références à sortir">{sortir.map((p) => <Element key={p.key} titre={p.nom} detail={`${p.note?.[1]}, ${n0(p.stk)} en stock`} />)}</Liste></Repli>}
        {craft.length > 0 && <Typography variant="body2" sx={{ mt: 1 }}><b>Craft :</b> pas de remplacement un pour un, les références tournent. Quand tu réassortis, prends d’abord dans le cœur de gamme : {craftCoeur.join(', ') || 'aucune référence'}.</Typography>}
        {sans.length > 0 && <Typography variant="body2" sx={{ mt: 1 }}><b>{sans.length} produit{s(sans.length)} sans équivalent proche</b> : garde ceux qui se vendent.</Typography>}
        {dort.length > 0 && <Typography variant="body2" sx={{ mt: 1 }}><b>{dort.length} produit{s(dort.length)} jamais vendu{s(dort.length)}</b> hors cœur de gamme : écoule-les, ne les recommande pas.</Typography>}
      </Box>
      <Petit>Cœur de gamme au {C.maj}.</Petit>
    </Carte>
  )
}

function Presence({ A, un }: { A: Analyse; un: string }) {
  const U = A.ubs.filter((u) => u.univ === un && u.zone !== 'Bière au sol').sort((a, b) => b.ec - a.ec)
  if (U.length < 2) return null
  const max = Math.max(0.01, ...U.map((u) => Math.max(u.pr, u.pc))), biere = un === 'Bière'
  const barre = (v: number, couleur: string) => <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box sx={{ height: 12, borderRadius: 1, width: `${(v / max) * 75}%`, minWidth: 2, bgcolor: couleur }} /><Typography variant="body2">{pc(v)}</Typography></Box>
  const ligne = (u: UniteBesoin) => (
    <Box component="li" key={u.ub} sx={{ py: 1.25 }}>
      <Typography sx={{ fontWeight: 600 }}>{u.ub} {u.local && <Pastille ton="type">Ta région</Pastille>}</Typography>
      <Petit>{u.refs} référence{s(u.refs)}{u.jam ? `, dont ${u.jam} jamais vendue${s(u.jam)}` : ''}. {u.cj >= 720 ? 'Plus de 2 ans de stock' : u.cj >= 60 ? `${Math.round(u.cj / 30)} mois de stock` : `${Math.round(u.cj)} jours de stock`}{u.vise && u.vise !== u.refs ? `. Vise environ ${u.vise} référence${s(u.vise)}` : ''}</Petit>
      <Box aria-label={`${pc(u.pr)} des références, ${pc(u.pc)} du chiffre d’affaires`}>{barre(u.pr, 'warning.main')}{barre(u.pc, 'success.main')}</Box>
    </Box>
  )
  const legende = (
    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
      {([['warning.main', 'Part des références en stock'], ['success.main', 'Part du chiffre d’affaires']] as const).map(([c, t]) => <Box key={t} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}><Box sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: c }} /><Petit>{t}</Petit></Box>)}
    </Box>
  )
  const carte = (titre: string, l: UniteBesoin[]) => <Carte titre={titre} aide="gammePresence">{legende}{l.length ? <Liste label={titre}>{l.slice(0, 6).map(ligne)}</Liste> : <LigneVide>Rien à signaler.</LigneVide>}</Carte>
  return (
    <>
      <Box sx={deux}>
        {carte(biere ? 'Crémaillère : trop présentes' : 'Trop présentes', U.filter((u) => u.st === 'trop'))}
        {carte(biere ? 'Crémaillère : pas assez présentes' : 'Pas assez présentes', U.filter((u) => u.st === 'peu').reverse())}
      </Box>
      <Repli carte titre={`Toutes les unités de besoin (${U.length})`}>{legende}<Liste>{U.map(ligne)}</Liste></Repli>
    </>
  )
}

function Reperes({ A, un }: { A: Analyse; un: string }) {
  const P = A.P.filter((p) => p.univ === un && p.r !== 'cof')
  const mieux = P.filter((p) => p.q > 0).sort((a, b) => b.marge - a.marge).slice(0, 10), bloque = P.filter((p) => p.stk > 0 && p.exces > 0).sort((a, b) => b.exces - a.exces).slice(0, 10)
  const vide: ReactNode = <LigneVide>Rien à signaler.</LigneVide>
  return (
    <Box sx={deux}>
      <Carte titre="Les 10 qui rapportent le plus">{mieux.length ? <Liste>{mieux.map((p) => <Element key={p.key} titre={<>{p.nom} {p.stk <= 0 && <Pastille ton="rouge">Épuisé</Pastille>}</>} fin={`${eur(p.marge)} de marge`} />)}</Liste> : vide}</Carte>
      <Carte titre="Les 10 qui bloquent le plus d’argent">{bloque.length ? <Liste>{bloque.map((p) => <Element key={p.key} titre={p.nom} detail={`${n0(p.stk)} en stock`} fin={`${eur(p.exces)} de trop`} />)}</Liste> : vide}</Carte>
    </Box>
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
