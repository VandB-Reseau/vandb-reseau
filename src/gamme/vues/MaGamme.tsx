import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import FavoriteBorderOutlined from '@mui/icons-material/FavoriteBorderOutlined'
import ViewModuleOutlined from '@mui/icons-material/ViewModuleOutlined'
import { LigneVide } from '../../components/Section'
import { styleSousNavigation } from '../../components/Onglets'
import { Pastille } from '../../components/Social'
import { moteur as E, nomRef, retirerSignature, volumeActuel, type Analyse, type Referentiel } from '../etat'
import type { EtatBascule, NiveauVolume } from '../moteur/moteur'
import type { Gamme } from '../useGamme'
import { Carte, Element, Liste, Nombre, Repli, Rond, Suite, eur, n0, s } from '../ui'
import { Actions, type Vue } from './AFaire'
import { MaPlace } from './Place'
import { Changements } from './Changements'
import { AVerifier, Ruptures } from './Rayon'
import { References } from './References'
import { Remplacement } from './Remplacement'

// Le travail de la gamme (Joseph, 30/12/2026), le même pour le coach et le franchisé, pour tout le magasin comme pour un univers : ce
// qu'il y a à faire et l'analyse un étage à la fois. La place et les réglages ont leur sous-onglet (Joseph, 31/12/2026, 11 h 25).
const bouton = { minHeight: { xs: 48, md: 36 } }
const TOUT = 'tout', PLACE = 'place'
const deux = { display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } } as const

export function MaGamme({ g, A, referentiel, univers, ouvrir, aller }: { g: Gamme; A: Analyse; referentiel: Referentiel; univers: string | null; ouvrir: (u: string | null) => void; aller: (v: Vue) => void }) {
  const liste = Object.keys(E.UNIV).filter((u) => A.un[u]), un = univers && liste.includes(univers) ? univers : null, place = univers === PLACE, cle = un ?? liste.filter((u) => u !== 'Épicerie').join('|')
  const vus = useMemo(() => cle.split('|'), [cle])
  return (
    <Stack spacing={2}>
      <Tabs value={place ? PLACE : un ?? TOUT} onChange={(_, v: string) => ouvrir(v === TOUT ? null : v)} variant="scrollable" scrollButtons="auto" aria-label="Univers" className="pas-a-l-impression" sx={styleSousNavigation}>
        <Tab value={TOUT} label="Tout le magasin" />
        {liste.map((u) => <Tab key={u} value={u} label={u} />)}
        <Tab value={PLACE} label="Place et réglages" />
      </Tabs>
      {place ? <Reglages g={g} A={A} referentiel={referentiel} aller={aller} /> : (
        <>
          <Changements key={cle} g={g} A={A} univers={vus} />
          {/* Après le travail de la gamme (Joseph, 31/12/2026) : les ruptures, le magasin les connaît déjà */}
          <AVerifier g={g} A={A} univers={vus} />
          <Ruptures g={g} A={A} univers={vus} commander={() => aller('commande')} />
          {un && <Repli key={`choix-${un}`} carte titre="Mes choix et repères"><Stack spacing={2}><Reste g={g} A={A} un={un} /></Stack></Repli>}
        </>
      )}
    </Stack>
  )
}

function Reglages({ g, A, referentiel, aller }: { g: Gamme; A: Analyse; referentiel: Referentiel; aller: (v: Vue) => void }) {
  return (
    <>
      <MaPlace g={g} A={A} />
      <StockMinimum g={g} />
      <Emplacements g={g} A={A} />
      <References g={g} classement={referentiel.classement} />
      <Actions g={g} A={A} pour="gamme" aller={aller} />
      <Classement g={g} A={A} referentiel={referentiel} />
    </>
  )
}

// Le stock minimum en rayon, choisi par le magasin
const NIVEAUX: [NiveauVolume, string, string][] = [['normal', 'Minimum', '24 par bière au sol'], ['fort', 'Plein', '48 par bonne bière'], ['plein', 'Très plein', '72 par bonne bière'], ['maxi', 'Maxi bière', '96 par bonne bière']]
function StockMinimum({ g }: { g: Gamme }) {
  return (
    <Carte titre="Stock minimum en rayon" aide="gammeTresorerie">
      <ToggleButtonGroup exclusive size="small" value={volumeActuel(g.calcul.etat)} disabled={!g.ecriture} aria-label="Volume en rayon" sx={{ flexWrap: 'wrap' }}
        onChange={(_, k: NiveauVolume | null) => k && g.agir((e) => { e.volMagasin = k }, { message: 'Stock minimum changé.' })}>
        {NIVEAUX.map(([k, nom, detail]) => <ToggleButton key={k} value={k} sx={{ minHeight: 56, px: 2, flexDirection: 'column', textTransform: 'none' }}><Box component="span" sx={{ fontWeight: 700 }}>{nom}</Box><Box component="span" sx={{ fontSize: '0.75rem' }}>{detail}</Box></ToggleButton>)}
      </ToggleButtonGroup>
    </Carte>
  )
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
  const reste = craft.length + gardes.length + jamais.length + (['avis', 'top', 'libre', 'fait', 'garde'] as const).reduce((t, k) => t + de(k).length, 0)
  const groupe = (k: EtatBascule, titre: string, proposer = false, refus = false) => { const l = de(k); return l.length > 0 && <Repli titre={`${titre} (${l.length})`}><Suite label={titre} lignes={l.map((b) => <Remplacement key={b.p.key} b={b} g={g} A={A} proposer={proposer} garder={refus ? 'Ne plus proposer' : undefined} />)} /></Repli> }
  return (
    <>
      <Carte titre="À garder" aide="gammeGarder" icone={<Rond icone={<FavoriteBorderOutlined />} ton="vert" />}>
        {!reste && <LigneVide>Tout le reste est ton choix.</LigneVide>}
        {craft.length > 0 && <Repli titre="Craft : à prendre d’abord au réassort"><Typography variant="body2">{craft.join(', ')}</Typography></Repli>}
        {groupe('avis', 'À toi de décider', true, true)}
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
