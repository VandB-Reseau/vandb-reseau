import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import WarehouseOutlined from '@mui/icons-material/WarehouseOutlined'
import { Pastille } from '../../components/Social'
import { MEUBLES, moteur as E, poserMeubles, type Analyse } from '../etat'
import type { ZonePlace } from '../moteur/moteur'
import { reequilibre, type Rayon } from '../reequilibre'
import type { Gamme } from '../useGamme'
import { Carte, Nombre, Petit, Rond, Tableau, eur, n0, s } from '../ui'

// La place d'abord (Joseph, 30/12/2026) : le sol, la crémaillère et les meubles ne changent pas d'une semaine à l'autre. Le
// magasin fixe combien il peut y mettre, l'outil y répartit la gamme et signale à part quand agrandir ou réduire.
const ZONES: [string, string, string][] = [['Bière au sol', 'Bière', 'Bière au sol'], ['Bière en crémaillère', 'Bière', 'Bière en crémaillère'], ['Vin', 'Vin', 'Meubles vin'],
  ['Spiritueux', 'Spiritueux', 'Meubles spiritueux'], ['Sans alcool et softs', 'Sans alcool et softs', 'Rayon sans alcool et softs'], ['Épicerie', 'Épicerie', 'Rayon épicerie']]

function Signal({ x, r }: { x: ZonePlace; r?: Rayon }) {
  const libre = x.cap - x.n
  // Rien d'autre à sortir : le reste est du cœur de gamme, de bonnes ventes, ou pas encore jugé
  if (r?.fixe && r.apres > r.cap) return <Box><Pastille ton="orange">{`${n0(r.apres - r.cap)} de trop après les changements`}</Pastille><Petit>Cœur de gamme, bonnes ventes ou produits à ne pas juger encore</Petit></Box>
  const conseil = libre > 0 ? <Pastille ton="vert">{`${n0(libre)} place${s(libre)} libre${s(libre)}`}</Pastille> : libre < 0 ? <Pastille ton="orange">{`${n0(-libre)} de trop`}</Pastille> : null
  if (x.sens === 'reduire') return <Box>{conseil} <Pastille ton="orange">Réduire est possible</Pastille><Petit>{n0(x.de)} référence{s(x.de)} sans aucune vente et sans remplaçant</Petit></Box>
  if (x.sens === 'ouvrir') return <Box>{conseil} <Pastille ton="vert">{`Ajouter ${n0(x.de)} place${s(x.de)}`}</Pastille><Petit>{Math.round(x.vite * 100)} % des références partent en moins de 3 mois</Petit></Box>
  return conseil ?? <Pastille ton="gris">Bien</Pastille>
}

// Nombre de meubles, références par niveau : le nombre de références possibles s'en déduit
function SaisieMeubles({ g, z, nom, n }: { g: Gamme; z: string; nom: string; n: number }) {
  const e = g.calcul.etat, M = MEUBLES[z], m = e.meubles[z] ?? { n: 0, par: M.par }, sa = z === 'Sans alcool et softs'
  const poser = (x: Partial<{ n: number; par: number }>, sol = e.solSa) => g.agir((t) => poserMeubles(t, z, { ...m, ...x }, sol), { message: `${nom} : place mise à jour.` })
  return (
    <Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'flex-end' }}>
        <Champ nom="Meubles"><Nombre label={`Nombre de meubles : ${nom}`} valeur={m.n} max={200} largeur={76} desactive={!g.ecriture} onChange={(v) => poser({ n: Math.round(v) })} /></Champ>
        {M.choix.length > 1 && <Champ nom="Par niveau">
          <TextField select size="small" value={m.par} disabled={!g.ecriture || !m.n} onChange={(x) => poser({ par: Number(x.target.value) })} slotProps={{ select: { SelectDisplayProps: { 'aria-label': `Références par niveau : ${nom}` } } }} sx={{ width: 76, '& .MuiInputBase-root': { minHeight: { xs: 48, md: 40 } } }}>
            {M.choix.map((c) => <MenuItem key={c} value={c} sx={{ minHeight: 48 }}>{c}</MenuItem>)}
          </TextField>
        </Champ>}
        {sa && <Champ nom="Bières au sol"><Nombre label="Bières sans alcool au sol" valeur={e.solSa} max={100} largeur={76} desactive={!g.ecriture || !m.n} onChange={(v) => poser({}, Math.round(v))} /></Champ>}
      </Box>
      <Petit>{m.n ? <><b>{n0(e.places[z])} références possibles</b> : {n0(m.n)} meuble{s(m.n)} × {M.niveaux} niveaux × {m.par}{sa && e.solSa ? `, plus ${n0(e.solSa)} au sol` : ''}</> : `Tes ${n0(n)} références remplissent environ ${n0(Math.ceil(n / (M.niveaux * M.par)))} meubles`}</Petit>
    </Box>
  )
}
const Champ = ({ nom, children }: { nom: string; children: ReactNode }) => <Box><Petit>{nom}</Petit>{children}</Box>

const visees = (r?: Rayon) => (r ? `${n0(r.refsApres)}${r.apres > r.refsApres ? `, dont ${n0(r.apres - r.refsApres)} sur 2 places` : ''}` : '')

export function MaPlace({ g, A, un }: { g: Gamme; A: Analyse; un?: string }) {
  const e = g.calcul.etat
  const l = ZONES.filter(([, u]) => !un || u === un).flatMap(([z, , nom]) => { const x = A.place.find((p) => p.z === z); return x ? [{ x, nom }] : [] })
  if (!l.length) return null
  const crus = E.enRayon(A, 'Vin').filter((p) => p.gc).length
  const R = [...new Set(ZONES.map(([, u]) => u))].filter((u) => A.un[u] && (!un || u === un)).flatMap((u) => reequilibre(A, e, u).rayons)
  return (
    <Carte titre="Ma place en magasin" aide="gammePlace" icone={<Rond icone={<WarehouseOutlined />} />}>
      <Tableau label="Ma place en magasin" colonnes={['Rayon', 'Aujourd’hui', 'Place disponible', 'Références visées', 'Sans vente', 'Conseil']} lignes={l.map(({ x, nom }) => ({ cle: x.z, cases: [
        <><b>{nom}</b><Petit>{x.z === 'Bière au sol' ? 'En emplacements' : 'En références'}{x.z === 'Vin' && crus ? `, ${n0(crus)} grand${s(crus)} cru${s(crus)} à part` : ''}</Petit></>,
        n0(x.n),
        MEUBLES[x.z] ? <SaisieMeubles key="m" g={g} z={x.z} nom={nom} n={x.n} /> : <Nombre key="n" label={`Place disponible : ${nom}`} valeur={x.cap} max={5000} desactive={!g.ecriture} onChange={(v) => g.agir((n) => { if (Math.round(v) > 0) n.places[x.z] = Math.round(v); else delete n.places[x.z] }, { message: v > 0 ? `${nom} : ${n0(v)} places.` : `${nom} : comme aujourd’hui.` })} />,
        visees(R.find((r) => r.zone === x.z)),
        x.dort ? `${n0(x.dort)} (${eur(x.dortVal)})` : '0',
        <Signal key="s" x={x} r={R.find((r) => r.zone === x.z)} />,
      ] }))} />
      {l.some(({ x }) => e.places[x.z] && !MEUBLES[x.z]) && <Petit>Place fixée par le magasin : {l.filter(({ x }) => e.places[x.z] && !MEUBLES[x.z]).map(({ nom }) => nom.toLowerCase()).join(', ')}. 0 pour revenir à la place d’aujourd’hui.</Petit>}
    </Carte>
  )
}
