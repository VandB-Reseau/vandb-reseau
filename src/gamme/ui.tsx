import { useEffect, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Card from '@mui/material/Card'
import Collapse from '@mui/material/Collapse'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import AddOutlined from '@mui/icons-material/AddOutlined'
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined'
import RemoveOutlined from '@mui/icons-material/RemoveOutlined'
import { cartouche } from '../components/Social'
import { styleSignal } from '../theme/theme'
import { styleBloc, styleEnteteBloc } from '../components/Section'
import { Aide } from '../pilotage/components/Aide'
import type { SujetAide } from '../pilotage/lib/aide'

// Formats et petites briques de l'outil « Gamme »
const espaces = (t: string) => t.replace(/[\u202f ]/g, '\u00a0')
export const n0 = (x: number) => espaces(Math.round(x).toLocaleString('fr-FR')).replace(/^-0$/, '0')
export const n1 = (x: number) => (x < 10 ? x.toFixed(1).replace('.', ',') : n0(x))
export const eur = (x: number) => `${n0(x)}\u00a0€`
export const eur2 = (x: number) => `${x.toFixed(2).replace('.', ',')}\u00a0€`
export const pc = (x: number) => `${Math.round(x * 100)} %`
export const signe = (x: number) => (Math.round(x) > 0 ? '+' : Math.round(x) < 0 ? '−' : '') + eur(Math.abs(x))
export const s = (n: number) => (n > 1 ? 's' : '')
export const jourMois = (d: number | Date, avecAnnee = false) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(avecAnnee ? { year: 'numeric' } : {}) })
export const jourEntier = (d: number | Date) => new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
export const plusJours = (d: number, j: number) => { const t = new Date(d); t.setDate(t.getDate() + j); return +t }

export const Petit = ({ children }: { children: ReactNode }) => <Typography variant="body2" color="text.secondary" component="div">{children}</Typography>

export function Carte({ titre, aide, action, icone, id, children }: { titre: string; aide?: SujetAide; icone?: ReactNode; id?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card component="section" id={id} aria-label={titre} sx={{ ...styleBloc, scrollMarginTop: 72 }}>
      <Box sx={styleEnteteBloc}>
        {icone}
        <Box sx={{ display: 'flex', alignItems: 'center', mr: 'auto', minWidth: 0 }}>
          <Typography component="h2" sx={cartouche}>{titre}</Typography>
          {aide && <Aide sujet={aide} />}
        </Box>
        {action}
      </Box>
      {children}
    </Card>
  )
}

// Partie qui s'ouvre au clic ; à l'impression, tout est ouvert (contenu monté dès la première ouverture ou l'impression)
export function Repli({ titre, fin, children, ouvert: depart = false, carte, force }: { titre: ReactNode; fin?: ReactNode; children: ReactNode; ouvert?: boolean; carte?: boolean; force?: boolean }) {
  const [ouvert, setOuvert] = useState(depart)
  const vu = ouvert || !!force
  const corps = (
    <>
      <ButtonBase onClick={() => setOuvert((o) => !o)} aria-expanded={vu}
        sx={{ width: '100%', minHeight: 48, px: carte ? { xs: 2, md: 3 } : 0, py: 1, gap: 1, justifyContent: 'flex-start', textAlign: 'left', fontFamily: 'inherit' }}>
        <ExpandMoreOutlined sx={{ color: 'text.secondary', transform: vu ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }} />
        <Typography component="span" sx={{ fontWeight: 700, flex: 1, minWidth: 0 }}>{titre}</Typography>
        {fin && <Typography component="span" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{fin}</Typography>}
      </ButtonBase>
      <Collapse in={vu} timeout={force ? 0 : 'auto'} unmountOnExit><Box sx={{ px: carte ? { xs: 2, md: 3 } : 0, pb: carte ? 2 : 1 }}>{children}</Box></Collapse>
    </>
  )
  return carte ? <Card>{corps}</Card> : <Box>{corps}</Box>
}

export function Liste({ children, label }: { children: ReactNode; label?: string }) {
  return <Box component="ul" aria-label={label} sx={{ listStyle: 'none', m: 0, p: 0, '& > li + li': { borderTop: '1px solid', borderColor: 'divider' } }}>{children}</Box>
}
export function Element({ titre, detail, fin, children }: { titre: ReactNode; detail?: ReactNode; fin?: ReactNode; children?: ReactNode }) {
  return (
    <Box component="li" sx={{ py: 1.25 }}>
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
        <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
          <Typography component="div" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{titre}</Typography>
          {detail && <Petit>{detail}</Petit>}
        </Box>
        {fin && <Box sx={{ ml: { sm: 'auto' }, textAlign: { sm: 'right' }, maxWidth: '100%' }}>{fin}</Box>}
      </Box>
      {children}
    </Box>
  )
}

// « 13 vendus en 10 mois, 1,3 par mois » : le rythme, pas seulement un jugement (Joseph, 30/12/2026)
export function rythmeVentes(q: number, jours: number) {
  const n = Math.max(1, Math.round(q)), mois = jours / 30.4, m = q / Math.max(1, mois)
  return `${n0(n)} vendu${s(n)} en ${mois < 1.5 ? `${n0(jours)} jours` : `${n0(Math.round(mois))} mois`}${mois < 1.5 ? '' : `, ${m < 0.1 ? 'moins de 0,1' : m.toLocaleString('fr-FR', { maximumFractionDigits: m < 10 ? 1 : 0 })} par mois`}`
}

// ── Visuels : la valeur est toujours écrite à côté de la forme, jamais portée par la couleur seule
export type TonIcone = 'vert' | 'orange' | 'neutre'
export function Rond({ icone, ton = 'neutre', taille = 40 }: { icone: ReactNode; ton?: TonIcone; taille?: number }) {
  return <Box aria-hidden sx={(t) => ({ width: taille, height: taille, borderRadius: '50%', display: 'grid', placeItems: 'center', flexShrink: 0, mr: 1, '& svg': { fontSize: taille * 0.55 }, ...(ton === 'neutre' ? { bgcolor: 'action.selected', color: 'text.primary' } : styleSignal(t, ton === 'vert' ? 'success' : 'warning')) })}>{icone}</Box>
}
export function Anneau({ part, titre, detail, taille = 112 }: { part: number; titre: string; detail?: ReactNode; taille?: number }) {
  const v = Math.max(0, Math.min(1, part || 0)), r = 42, tour = 2 * Math.PI * r
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <Box role="img" aria-label={`${titre} : ${pc(v)}`} sx={{ position: 'relative', width: taille, height: taille, flexShrink: 0 }}>
        <Box component="svg" viewBox="0 0 100 100" sx={{ width: '100%', height: '100%', transform: 'rotate(-90deg)', '& circle': { fill: 'none', strokeWidth: 11 } }}>
          <Box component="circle" cx="50" cy="50" r={r} sx={{ stroke: 'var(--mui-palette-divider, #e6ddd0)' }} />
          {v > 0 && <Box component="circle" cx="50" cy="50" r={r} strokeDasharray={`${v * tour} ${tour}`} sx={{ stroke: (t) => (t.vars ?? t).palette.success.main }} />}
        </Box>
        <Typography component="span" sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: taille > 90 ? '1.5rem' : '1.125rem' }}>{pc(v)}</Typography>
      </Box>
      <Box sx={{ minWidth: 0 }}><Typography sx={{ fontWeight: 700 }}>{titre}</Typography>{detail && <Petit>{detail}</Petit>}</Box>
    </Box>
  )
}
// Chiffre clé avec son icône ; avec onClick, il mène au bloc du même nom
export function Tuile({ icone, ton, valeur, libelle, onClick }: { icone: ReactNode; ton?: TonIcone; valeur: ReactNode; libelle: string; onClick?: () => void }) {
  const corps = <><Rond icone={icone} ton={ton} /><Box sx={{ minWidth: 0 }}><Typography component="span" sx={{ display: 'block', fontWeight: 700, fontSize: '1.375rem', lineHeight: 1.2 }}>{valeur}</Typography><Typography component="span" variant="body2" color="text.secondary">{libelle}</Typography></Box></>
  const forme = { display: 'flex', alignItems: 'center', justifyContent: 'flex-start', textAlign: 'left', p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider', minHeight: 72, minWidth: 0, fontFamily: 'inherit' } as const
  return onClick ? <ButtonBase onClick={onClick} sx={{ ...forme, '&:hover': { bgcolor: 'action.hover' } }}>{corps}</ButtonBase> : <Box sx={forme}>{corps}</Box>
}
export const grilleTuiles = { display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } } as const
// Barres fines : en gris ce qui est pris (place, stock), en vert ce que ça vend
const COULEURS = { gris: 'text.disabled', vert: 'success.main' } as const
export function Barre({ part, max = 1, ton = 'vert', texte }: { part: number; max?: number; ton?: keyof typeof COULEURS; texte?: string }) {
  return <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 110 }}><Box sx={{ flex: 1, height: 10 }}><Box aria-hidden sx={{ height: 10, borderRadius: '0 4px 4px 0', minWidth: 2, width: `${Math.min(100, (part / Math.max(0.001, max)) * 100)}%`, bgcolor: COULEURS[ton] }} /></Box><Typography component="span" variant="body2" sx={{ minWidth: 40, textAlign: 'right' }}>{texte ?? pc(part)}</Typography></Box>
}
export function Compare({ pris, vendu, max }: { pris: number; vendu: number; max: number }) {
  return <Box sx={{ minWidth: { md: 220 }, display: 'grid', gap: '2px' }}><Barre part={pris} max={max} ton="gris" /><Barre part={vendu} max={max} /></Box>
}
export function Legende({ pris }: { pris: string }) {
  return <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 1 }}>{([['gris', pris], ['vert', 'Part des ventes']] as const).map(([c, t]) => <Box key={t} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}><Box aria-hidden sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: COULEURS[c] }} /><Petit>{t}</Petit></Box>)}</Box>
}

// Listes longues : les 8 premières, puis le reste à la demande
const DEBUT = 8
function useDebut<T>(l: T[]) {
  const [tout, setTout] = useState(false)
  const reste = l.length - DEBUT
  return { vues: tout ? l : l.slice(0, DEBUT), suite: reste > 0 && <Button onClick={() => setTout((x) => !x)} className="pas-a-l-impression" sx={{ minHeight: 48 }}>{tout ? 'Voir moins' : `Voir ${reste > 1 ? `les ${n0(reste)} autres` : 'l’autre'}`}</Button> }
}
export function Suite({ label, lignes }: { label: string; lignes: ReactNode[] }) {
  const { vues, suite } = useDebut(lignes)
  return <><Liste label={label}>{vues}</Liste>{suite}</>
}
const AU_DESSOUS = ['Pourquoi', 'Place disponible', 'Conseil', 'Place et ventes', 'Cœur de gamme', 'À changer', ''], SANS_TITRE = ['Unité de besoin', ...AU_DESSOUS]
// Tableau sur PC, lignes sur téléphone. La 1re case est le nom ; une case vide ne s'affiche pas sur téléphone
export function Tableau({ label, colonnes, titres = {}, lignes }: { label: string; colonnes: string[]; titres?: Record<number, string>; lignes: { cle: string; cases: ReactNode[] }[] }) {
  const surPC = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const { vues, suite } = useDebut(lignes), chiffre = (i: number) => i > 0 && !SANS_TITRE.includes(colonnes[i])
  return (
    <>
      {surPC ? (
        <TableContainer>
          <Table size="small" aria-label={label}>
            <TableHead><TableRow>{colonnes.map((c, i) => <TableCell key={i} align={chiffre(i) ? 'right' : 'left'}>{titres[i] ?? c}</TableCell>)}</TableRow></TableHead>
            <TableBody>{vues.map((l) => <TableRow key={l.cle}>{l.cases.map((c, i) => <TableCell key={i} align={chiffre(i) ? 'right' : 'left'}>{c}</TableCell>)}</TableRow>)}</TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Liste label={label}>
          {vues.map((l) => (
            <Box component="li" key={l.cle} sx={{ py: 1.25 }}>
              <Box sx={{ overflowWrap: 'anywhere' }}>{l.cases[0]}</Box>
              <Petit>{l.cases.map((c, i) => (chiffre(i) && c !== '' ? `${colonnes[i]} : ${c as string}` : colonnes[i] === 'Unité de besoin' && i > 0 ? c as string : null)).filter(Boolean).join(' · ')}</Petit>
              {l.cases.some((c, i) => i > 0 && !!c && AU_DESSOUS.includes(colonnes[i])) && <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>{l.cases.map((c, i) => (i > 0 && AU_DESSOUS.includes(colonnes[i]) ? <Box key={i} sx={{ flex: ['Pourquoi', 'Place et ventes', 'Cœur de gamme'].includes(colonnes[i]) ? '1 1 100%' : undefined }}>{c}</Box> : null))}</Box>}
            </Box>
          ))}
        </Liste>
      )}
      {suite}
    </>
  )
}

export function Jauge({ part, libelle, alerte }: { part: number; libelle: string; alerte?: boolean }) {
  const v = Math.round(Math.max(0, Math.min(1, part || 0)) * 100)
  return (
    <Box role="meter" aria-label={libelle} aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} sx={{ height: 10, borderRadius: 5, bgcolor: 'divider', my: 0.75, maxWidth: 560, overflow: 'hidden' }}>
      <Box sx={{ height: '100%', width: `${v}%`, bgcolor: alerte ? 'warning.main' : 'success.main' }} />
    </Box>
  )
}

// Nombre pris en compte en quittant le champ ou avec Entrée, pas à chaque frappe (tout le calcul repart)
export function Nombre({ valeur, onChange, label, largeur = 96, desactive, max, visible }: { valeur: number; onChange: (v: number) => void; label: string; largeur?: number; desactive?: boolean; max?: number; visible?: boolean }) {
  const [texte, setTexte] = useState(String(valeur).replace('.', ','))
  useEffect(() => setTexte(String(valeur).replace('.', ',')), [valeur])
  const valider = () => {
    const v = Number(texte.replace(/\s/g, '').replace(',', '.'))
    if (texte.trim() === '' || !Number.isFinite(v) || v < 0) return setTexte(String(valeur).replace('.', ','))
    const borne = max === undefined ? v : Math.min(max, v)
    if (borne !== valeur) onChange(borne)
    setTexte(String(borne).replace('.', ','))
  }
  return (
    <TextField value={texte} disabled={desactive} label={visible ? label : undefined} onChange={(e) => setTexte(e.target.value)} onBlur={valider} onFocus={(e) => e.target.select()}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLElement).blur() }}
      slotProps={{ htmlInput: { inputMode: 'decimal', 'aria-label': label, style: { textAlign: visible ? 'left' : 'right' } } }}
      sx={{ width: largeur, '& .MuiInputBase-root': { minHeight: { xs: 48, md: visible ? 48 : 40 } }, '& input': { py: 0.75, px: 1.25, height: { xs: 48, md: visible ? 48 : 40 }, boxSizing: 'border-box' } }} />
  )
}

// Quantité à commander : par carton avec − et +, ou au clavier
export function Quantite({ valeur, pas, nom, onChange, desactive }: { valeur: number; pas: number; nom: string; onChange: (v: number) => void; desactive?: boolean }) {
  const taille = { width: { xs: 48, md: 36 }, height: { xs: 48, md: 36 } }
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center' }}>
      <IconButton className="pas-a-l-impression" disabled={desactive || valeur <= 0} aria-label={`Moins : ${nom}`} onClick={() => onChange(valeur - pas)} sx={taille}><RemoveOutlined fontSize="small" /></IconButton>
      <Nombre valeur={valeur} label={`Quantité : ${nom}`} largeur={68} desactive={desactive} onChange={onChange} />
      <IconButton className="pas-a-l-impression" disabled={desactive} aria-label={`Plus : ${nom}`} onClick={() => onChange(valeur + pas)} sx={taille}><AddOutlined fontSize="small" /></IconButton>
    </Box>
  )
}

// Un geste qui demande un motif : bouton, puis liste courte
export function Motif({ libelle, nom, motifs, onChoisir }: { libelle: string; nom: string; motifs: string[]; onChoisir: (m: string) => void }) {
  const [ancre, setAncre] = useState<HTMLElement | null>(null)
  return (
    <>
      <Button size="small" aria-haspopup="menu" aria-label={`${libelle} : ${nom}`} onClick={(e) => setAncre(e.currentTarget)} endIcon={<ExpandMoreOutlined />} className="pas-a-l-impression" sx={{ minHeight: { xs: 48, md: 36 }, whiteSpace: 'nowrap' }}>{libelle}</Button>
      <Menu anchorEl={ancre} open={!!ancre} onClose={() => setAncre(null)}>
        {motifs.map((m) => <MenuItem key={m} onClick={() => { setAncre(null); onChoisir(m) }} sx={{ minHeight: 48 }}>{m}</MenuItem>)}
      </Menu>
    </>
  )
}

// Une part : son nom, sa barre, son pourcentage
export function Mesure({ nom, part, max, ton }: { nom: string; part: number; max: number; ton: string }) {
  return (
    <Box component="span" sx={{ display: 'grid', gridTemplateColumns: '104px minmax(0, 1fr) 44px', gap: 1, alignItems: 'center', fontSize: '0.8125rem', lineHeight: 1.4, fontWeight: 400 }}>
      <span>{nom}</span>
      <Box component="span" aria-hidden sx={{ display: 'block', height: 8, borderRadius: 1, bgcolor: 'action.hover' }}><Box component="span" sx={{ display: 'block', height: 8, minWidth: 2, borderRadius: 1, bgcolor: ton, width: `${Math.min(100, (part / max) * 100)}%` }} /></Box>
      <Box component="span" sx={{ textAlign: 'right', fontWeight: 600 }}>{pc(part)}</Box>
    </Box>
  )
}
