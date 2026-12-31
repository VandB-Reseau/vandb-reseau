import { useEffect, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import QueryStatsOutlined from '@mui/icons-material/QueryStatsOutlined'
import { EmptyState } from './EmptyState'
import { CarteLignes, LigneCompacte, TitreSection } from './Social'
import type { Reseau } from '../data/modele'
import { etatCompte, libelleRoleCompte, roleEffectif, type Utilisateur } from '../data/utilisateurs'
import { duree, libelleRubrique, lireUsage, resumerUsage, type LigneUsage, type UsageCompte } from '../data/usage'
import { dateCourte } from '../lib/format'

// Usage de l'app (Joseph, 31/12/2026) : par personne, jours actifs, temps moyen par jour actif, rubriques les plus
// ouvertes. Franchisés d'abord, l'équipe à côté. Directeur seul (usage_comptes, migration 0073).
type Periode = 7 | 30
type Qui = 'franchises' | 'equipe'

const moinsJours = (jour: string, n: number) => {
  const d = new Date(`${jour}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - n)
  return d.toISOString().slice(0, 10)
}

export function UsageApp({ reseau, comptes }: { reseau: Reseau; comptes: Utilisateur[] }) {
  const theme = useTheme()
  const telephone = useMediaQuery(theme.breakpoints.down('md'))
  const [lignes, setLignes] = useState<LigneUsage[] | null | undefined>(undefined)
  const [periode, setPeriode] = useState<Periode>(7)
  const [qui, setQui] = useState<Qui>('franchises')
  const depuis30 = moinsJours(reseau.jour, 29)
  useEffect(() => { lireUsage(depuis30).then(setLignes).catch(() => setLignes(null)) }, [depuis30])
  const depuis = moinsJours(reseau.jour, periode - 1)
  const resume = useMemo(() => resumerUsage(lignes ?? [], depuis), [lignes, depuis])
  if (lignes === undefined) return <Skeleton variant="rounded" height={240} />
  if (lignes === null) return <EmptyState icone={<QueryStatsOutlined />} titre="Mesure de l’usage pas encore activée" texte="Elle commence dès que la mise à jour 0073 de la base est passée." />

  const nom = (u: Utilisateur) => nomDe(reseau, u)
  const dansGroupe = (u: Utilisateur) => (qui === 'franchises' ? roleEffectif(u) === 'franchise' : !['franchise', 'sans_acces', ''].includes(roleEffectif(u)))
  const personnes = comptes
    .filter((u) => dansGroupe(u) && (etatCompte(u, reseau.jour) === 'actif' || resume.has(u.userId)))
    .map((u) => ({ u, usage: resume.get(u.userId) }))
    .sort((a, b) => (b.usage?.secondes ?? 0) - (a.usage?.secondes ?? 0) || nom(a.u).localeCompare(nom(b.u), 'fr'))
  const rubriques = new Map<string, number>()
  for (const p of personnes) for (const r of p.usage?.rubriques ?? []) rubriques.set(r.cle, (rubriques.get(r.cle) ?? 0) + r.secondes)
  const top = [...rubriques.entries()].filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, 8)
  const total = top.reduce((t, [, s]) => t + s, 0) || 1
  const max = top[0]?.[1] || 1

  const puce = <V extends string | number>(v: V, actuel: V, libelle: string, choisir: (v: V) => void) => (
    <Chip key={String(v)} label={libelle} color={actuel === v ? 'primary' : 'default'} variant={actuel === v ? 'filled' : 'outlined'} onClick={() => choisir(v)} aria-pressed={actuel === v} sx={{ minHeight: 40 }} />
  )
  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2, alignItems: 'center' }}>
        <Box role="group" aria-label="Qui" sx={{ display: 'flex', gap: 1 }}>
          {puce<Qui>('franchises', qui, 'Franchisés', setQui)}
          {puce<Qui>('equipe', qui, 'Équipe', setQui)}
        </Box>
        <Box role="group" aria-label="Période" sx={{ display: 'flex', gap: 1, ml: { md: 'auto' } }}>
          {puce<Periode>(7, periode, '7 derniers jours', setPeriode)}
          {puce<Periode>(30, periode, '30 derniers jours', setPeriode)}
        </Box>
      </Box>

      {!personnes.length && <EmptyState icone={<QueryStatsOutlined />} titre={qui === 'franchises' ? 'Aucun franchisé n’a d’accès' : 'Aucun collaborateur avec un accès'} texte="Le temps passé et les rubriques ouvertes s’afficheront ici dès les premières connexions." />}

      {personnes.length > 0 && telephone && (
        <CarteLignes label="Usage par personne">
          {personnes.map(({ u, usage }) => <LigneCompacte key={u.userId} titre={nom(u)} detail={resumeTexte(usage, periode)} />)}
        </CarteLignes>
      )}
      {personnes.length > 0 && !telephone && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="Usage par personne">
            <TableHead>
              <TableRow>
                <TableCell>{qui === 'franchises' ? 'Franchisé' : 'Nom'}</TableCell>
                {qui === 'equipe' && <TableCell>Rôle</TableCell>}
                <TableCell align="right">Jours actifs</TableCell>
                <TableCell align="right">Temps par jour actif</TableCell>
                <TableCell align="right">Temps sur la période</TableCell>
                <TableCell>Dernier jour actif</TableCell>
                <TableCell>Rubriques les plus utilisées</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {personnes.map(({ u, usage }) => (
                <TableRow key={u.userId}>
                  <TableCell sx={{ fontWeight: 600 }}>{nom(u)}</TableCell>
                  {qui === 'equipe' && <TableCell>{libelleRoleCompte(roleEffectif(u))}</TableCell>}
                  <TableCell align="right">{usage?.joursActifs ?? 0} / {periode}</TableCell>
                  <TableCell align="right">{usage?.joursActifs ? duree(usage.moyenneParJour) : '—'}</TableCell>
                  <TableCell align="right">{usage?.secondes ? duree(usage.secondes) : '—'}</TableCell>
                  <TableCell>{usage?.dernierJour ? dateCourte(usage.dernierJour) : 'Pas venu'}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{topRubriques(usage) || '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {personnes.length > 0 && (
        <Box sx={{ mt: 3 }}>
          <TitreSection>Rubriques les plus utilisées</TitreSection>
          {!top.length && <Typography color="text.secondary">Rien de mesuré sur la période.</Typography>}
          {top.length > 0 && (
            <Paper variant="outlined" sx={{ p: 2 }} aria-label="Rubriques les plus utilisées" role="list">
              {top.map(([cle, s]) => (
                <Box key={cle} role="listitem" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr auto', md: '240px 1fr auto' }, gap: 1.5, alignItems: 'center', py: 0.75 }}>
                  <Typography sx={{ fontWeight: 600 }}>{libelleRubrique(cle)}</Typography>
                  <Box sx={{ display: { xs: 'none', md: 'block' }, height: 12, borderRadius: 6, bgcolor: 'action.hover', overflow: 'hidden' }}>
                    <Box sx={{ width: `${Math.max(3, Math.round((s / max) * 100))}%`, height: '100%', bgcolor: 'primary.main', borderRadius: 6 }} />
                  </Box>
                  <Typography sx={{ color: 'text.secondary', whiteSpace: 'nowrap', textAlign: 'right' }}>{duree(s)} · {Math.round((s / total) * 100)} %</Typography>
                </Box>
              ))}
            </Paper>
          )}
        </Box>
      )}
    </Box>
  )
}

function nomDe(reseau: Reseau, u: Utilisateur) {
  const n = u.nom || u.nomAvant
  return (roleEffectif(u) === 'franchise' ? u.franchise || u.nomAvant : roleEffectif(u) === 'rr' ? reseau.rrs.find((r) => r.id === n)?.nom ?? n : n) || u.email
}
function topRubriques(usage?: UsageCompte) {
  return (usage?.rubriques ?? []).filter((r) => r.secondes > 0).slice(0, 3).map((r) => `${libelleRubrique(r.cle)} (${duree(r.secondes)})`).join(', ')
}
function resumeTexte(usage: UsageCompte | undefined, periode: Periode) {
  if (!usage?.joursActifs) return `Pas venu sur les ${periode} derniers jours`
  const top = usage.rubriques.filter((r) => r.secondes > 0).slice(0, 2).map((r) => libelleRubrique(r.cle)).join(', ')
  return `${usage.joursActifs} jour${usage.joursActifs > 1 ? 's' : ''} sur ${periode} · ${duree(usage.moyenneParJour)} par jour${top ? ` · ${top}` : ''}`
}
