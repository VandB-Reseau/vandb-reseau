import { useEffect, useMemo, useState, type MouseEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import CalculateOutlined from '@mui/icons-material/CalculateOutlined'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import { useAuth } from '../auth/AuthContext'
import { chargerSimulations, retirerSimulation, type SimulationGardee } from '../data/pilotage'
import { LISTE_SIMULATEURS } from '../lib/listeSimulateurs'
import { ecartMontant as ecartBrut, moins, montant } from '../lib/format'
import type { ParametresReseau } from '../moteur/types'
import { styleTableau } from '../theme/tableau'
import { chiffresDe, editionDe, PanneauBilan, precedenteDe, resumeBilan, TYPES_EVENEMENT } from './BilanEvenement'
import { EtatVide } from './EtatVide'
import { Panne } from './Panne'

// Onglet Événements de la fiche (Joseph, 11/12/2026) : une simulation d'événement gardée (soirée, contrat extérieur, prix
// du fût d'un gros marché, ouverture un dimanche ou un jour férié) devient un événement du magasin, suivi ici édition par
// édition : prévu, réalisé et charges, an passé. Les données restent celles des simulations gardées (aucune migration).

const ecartMontant = (v: number) => moins(ecartBrut(v))
const titreDe = (g: SimulationGardee) => LISTE_SIMULATEURS.find((s) => s.cle === g.type)?.titre ?? 'Simulation'
const nomDe = (g: SimulationGardee) => g.evenement ?? (typeof g.donnees.nom === 'string' && g.donnees.nom.trim() ? g.donnees.nom.trim() : g.nom)

export function EvenementsGardes({ magasin, parametres: p }: { magasin: string; parametres: Pick<ParametresReseau, 'tauxRedevance' | 'tauxPublicite'> }) {
  const { profil } = useAuth()
  const [, setParams] = useSearchParams()
  const telephone = useMediaQuery((t: Theme) => t.breakpoints.down('md'))
  const [gardees, setGardees] = useState<SimulationGardee[] | null | undefined>(undefined)
  const [ouvert, setOuvert] = useState<SimulationGardee | null>(null)
  const recharger = () => chargerSimulations(magasin).then(setGardees).catch(() => setGardees(null))
  useEffect(() => { void recharger() }, [magasin]) // eslint-disable-line react-hooks/exhaustive-deps
  const peutSaisir = !!profil && profil.role !== 'aucun' && !profil.apercu

  const evenements = useMemo(() => (gardees ?? []).filter((g) => TYPES_EVENEMENT.has(g.type) && g.bilanPossible)
    .sort((a, b) => editionDe(b) - editionDe(a) || nomDe(a).localeCompare(nomDe(b), 'fr')), [gardees])
  const lignes = evenements.map((g) => {
    const { prevu, reel } = chiffresDe(g, p)
    const pr = precedenteDe(g, gardees ?? [], p)
    return { g, prevu, reel, pr, resume: resumeBilan(g, gardees ?? [], p) }
  })
  // Joseph (11/12/2026) : le simulateur s'ouvre dans l'onglet, sans quitter la fiche
  const simuler = () => setParams((x) => { const n = new URLSearchParams(x); n.set('vue', 'evenements'); n.set('partie', 'simuler'); n.set('sim', 'soiree'); return n })
  // Joseph (11/12/2026) : l'événement se rouvre d'un clic (détail de la simulation, réalisé) et se supprime
  const rouvrir = (g: SimulationGardee) => setParams((x) => { const n = new URLSearchParams(x); n.set('vue', 'evenements'); n.set('partie', 'simuler'); n.set('sim', g.type); n.set('rouvrir', String(g.id)); return n })
  // Comme la règle de la table : son auteur, ou le Directeur
  const peutSupprimer = (g: SimulationGardee) => !!profil && !profil.apercu && (g.auteur === profil.id || profil.role === 'directeur')
  const supprimer = async (g: SimulationGardee) => { await retirerSimulation(g.id); await recharger() }
  const ouvrir = (g: SimulationGardee) => setOuvert(g)
  const clic = (g: SimulationGardee) => ({ onClick: (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('button')) ouvrir(g) }, sx: { cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } } })
  const bouton = (g: SimulationGardee) => (
    <Button startIcon={<FactCheckOutlined />} onClick={() => ouvrir(g)} aria-label={`${g.realise || !peutSaisir ? 'Ouvrir' : 'Saisir le réalisé de'} ${g.nom}`} sx={{ minHeight: 48, whiteSpace: 'nowrap' }}>
      {g.realise || !peutSaisir ? 'Ouvrir' : 'Saisir le réalisé'}
    </Button>
  )
  const res = (v: number | null | undefined) => (v === null || v === undefined ? '–' : montant(v))
  const couleur = (v: number | null) => (v === null || Math.abs(v) < 0.5 ? 'text.secondary' : v > 0 ? 'success.dark' : 'error.main')

  if (gardees === undefined) return <Skeleton variant="rounded" height={200} />
  if (gardees === null) return <Panne quoi="Les événements du magasin" recharger={() => void recharger()} />

  return (
    <Stack spacing={2} component="section" aria-label="Événements du magasin">
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="h2" sx={{ flex: '1 1 auto' }}>Marché extérieur</Typography>
        {peutSaisir && lignes.length > 0 && <Button variant="outlined" startIcon={<CalculateOutlined />} onClick={simuler} sx={{ minHeight: 48 }}>Simuler un événement</Button>}
      </Box>
      {ouvert && <PanneauBilan simulation={ouvert} toutes={gardees} parametres={p} peutSaisir={peutSaisir} fermer={() => setOuvert(null)} enregistre={async () => { await recharger() }}
        rouvrir={() => rouvrir(ouvert)} supprimer={peutSupprimer(ouvert) ? () => supprimer(ouvert) : undefined} />}
      {lignes.length === 0 ? (
        <EtatVide titre="Aucun événement pour l’instant" texte="Une soirée, un contrat extérieur, un gros marché ou une ouverture un dimanche, simulés puis gardés, se suivent ici : prévu, réalisé, charges et an passé."
          action={peutSaisir ? <Button variant="contained" startIcon={<CalculateOutlined />} onClick={simuler} sx={{ minHeight: 48 }}>Simuler un événement</Button> : undefined} />
      ) : telephone ? (
        <Card sx={{ borderRadius: '12px' }}>
          <Box component="ul" aria-label="Liste des événements" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {lignes.map(({ g, prevu, reel, resume }, i) => (
              <Box component="li" key={g.id} onClick={clic(g).onClick} sx={{ ...clic(g).sx, px: 2, py: 1.5, borderTop: i ? 1 : 0, borderColor: 'divider' }}>
                <Typography sx={{ fontWeight: 700 }}>{nomDe(g)} · {editionDe(g)}</Typography>
                <Typography color="text.secondary" sx={{ fontSize: '0.875rem' }}>{titreDe(g)} · prévu {res(prevu?.resultat)}{reel ? ` · réalisé ${montant(reel.resultat)}` : ''}</Typography>
                {resume && <Typography sx={{ fontSize: '0.875rem', mt: 0.5, fontWeight: 600 }}>{resume}</Typography>}
                {bouton(g)}
              </Box>
            ))}
          </Box>
        </Card>
      ) : (
        <Card sx={{ borderRadius: '12px', overflowX: 'auto' }}>
          <Table size="small" aria-label="Événements du magasin, résultat prévu et réalisé" sx={{ ...styleTableau, '& td, & th': { ...styleTableau['& td, & th'], fontVariantNumeric: 'tabular-nums' } }}>
            <TableHead>
              <TableRow>
                <TableCell>Événement</TableCell>
                <TableCell>Édition</TableCell>
                <TableCell>Simulateur</TableCell>
                <TableCell align="right">Résultat prévu</TableCell>
                <TableCell align="right">Résultat réalisé</TableCell>
                <TableCell align="right">Écart</TableCell>
                <TableCell align="right">Édition précédente</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {lignes.map(({ g, prevu, reel, pr, resume }) => {
                const ecart = prevu && reel ? reel.resultat - prevu.resultat : null
                return (
                  <TableRow key={g.id} {...clic(g)}>
                    <TableCell sx={{ '&&': { whiteSpace: 'normal' }, minWidth: 220 }}>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>{nomDe(g)}</Typography>
                      {resume && <Typography color="text.secondary" sx={{ fontSize: '0.8125rem' }}>{resume}</Typography>}
                    </TableCell>
                    <TableCell>{editionDe(g)}</TableCell>
                    <TableCell>{titreDe(g)}</TableCell>
                    <TableCell align="right">{res(prevu?.resultat)}</TableCell>
                    <TableCell align="right">{res(reel?.resultat)}</TableCell>
                    <TableCell align="right" sx={{ '&&': { color: couleur(ecart) }, fontWeight: 600 }}>{ecart === null ? '–' : ecartMontant(ecart)}</TableCell>
                    <TableCell align="right">{pr ? `${montant(pr.chiffres.resultat)} en ${pr.edition}${pr.realise ? '' : ' (prévu)'}` : '–'}</TableCell>
                    <TableCell align="right">{bouton(g)}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </Stack>
  )
}
