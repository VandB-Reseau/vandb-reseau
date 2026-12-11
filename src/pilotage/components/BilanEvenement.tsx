import { useMemo, useState, type ReactNode } from 'react'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined'
import ReplayOutlined from '@mui/icons-material/ReplayOutlined'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { ChampMontant } from './ChampMontant'
import { ChampTaux } from './ChampTaux'
import { enregistrerBilan, type SimulationGardee, type TypeSimulation } from '../data/pilotage'
import {
  bilanCharges, bilanEvenement, chiffresSaisis, editionParDefaut, editionPrecedente, lirePrevu, lireRealise, plusGrosDepassement,
  type ChiffresEvenement, type CleBilan, type LigneBilan, type LigneCharge, type RealiseSaisi,
} from '../moteur/bilanEvenement'
import type { ParametresReseau } from '../moteur/types'
import { ecartMontant as ecartBrut, ecartPts as ptsBrut, ecartTaux as tauxBrut, moins, montant, taux } from '../lib/format'

// Écarts signés avec le vrai signe moins, comme les montants
const ecartMontant = (v: number) => moins(ecartBrut(v))
const ecartPts = (v: number) => moins(ptsBrut(v))
const ecartTaux = (v: number) => moins(tauxBrut(v))

// Bilan d'un événement (Joseph, 29/11/2026) : après l'événement, le réalisé se saisit sur la simulation gardée et se
// compare au prévu, puis à l'édition de l'an passé du même événement. Calculs dans moteur/bilanEvenement.

export const TYPES_EVENEMENT = new Set<TypeSimulation>(['soiree', 'exterieur', 'prix_fut', 'ouverture'])
type Redevances = Pick<ParametresReseau, 'tauxRedevance' | 'tauxPublicite'>

// Ce que le CA compare, selon le simulateur
export function libelleCA(g: Pick<SimulationGardee, 'type' | 'donnees'>): string {
  if (g.type === 'soiree') return g.donnees.formule === 'animee' ? 'CA HT en plus d’un soir normal' : 'CA HT de l’événement'
  if (g.type === 'ouverture') return 'CA HT gagné sur la journée'
  return 'CA HT de l’année'
}
const LIBELLES: Record<CleBilan, string> = { ca: 'CA HT', marge: 'Marge', taux: 'Taux de marge', redevance: 'Redevance et publicité', couts: 'Charges de l’événement', resultat: 'Résultat' }
const nomEvenementDe = (g: SimulationGardee) => g.evenement ?? (typeof g.donnees.nom === 'string' && g.donnees.nom.trim() ? g.donnees.nom.trim() : g.nom)
export const editionDe = (g: SimulationGardee) => g.edition ?? editionParDefaut(g.creeLe, typeof g.donnees.mois === 'number' ? g.donnees.mois : null)

// Chiffres d'une simulation gardée : prévu et réalisé
export function chiffresDe(g: SimulationGardee, p: Redevances): { prevu: ChiffresEvenement | null; reel: ChiffresEvenement | null; realise: RealiseSaisi | null } {
  const realise = lireRealise(g.realise)
  return { prevu: lirePrevu(g.donnees, realise, p), reel: realise ? chiffresSaisis(realise, p) : null, realise }
}
// Édition précédente parmi les simulations gardées d'événement du magasin : son réalisé, sinon son prévu
export function precedenteDe(g: SimulationGardee, toutes: SimulationGardee[], p: Redevances, evenement = nomEvenementDe(g), edition = editionDe(g)) {
  const liste = toutes.filter((x) => TYPES_EVENEMENT.has(x.type)).map((x) => ({ id: x.id, evenement: nomEvenementDe(x), edition: editionDe(x), creeLe: x.creeLe, g: x }))
  const pr = editionPrecedente(liste, { id: g.id, evenement, edition })
  if (!pr) return null
  const c = chiffresDe(pr.g, p)
  const chiffres = c.reel ?? c.prevu
  return chiffres ? { edition: pr.edition, chiffres, realise: !!c.reel } : null
}

// Ligne courte sous la simulation gardée : résultat réalisé et son écart au prévu, et à l'édition précédente
export function resumeBilan(g: SimulationGardee, toutes: SimulationGardee[], p: Redevances): string | null {
  const { prevu, reel } = chiffresDe(g, p)
  const pr = precedenteDe(g, toutes, p)
  const morceaux: string[] = []
  if (reel) morceaux.push(`Réalisé ${editionDe(g)} : résultat ${montant(reel.resultat)}${prevu ? `, ${ecartMontant(reel.resultat - prevu.resultat)} par rapport au prévu` : ''}`)
  // Joseph (11/12/2026) : la charge qui a le plus dérapé
  const pire = plusGrosDepassement(prevu, reel)
  if (pire) morceaux.push(`plus gros dépassement : ${pire.libelle.charAt(0).toLowerCase()}${pire.libelle.slice(1)} ${ecartMontant(pire.ecart)}`)
  if (pr) morceaux.push(`${pr.edition} : ${montant(pr.chiffres.resultat)}${pr.realise ? '' : ' prévus'}`)
  return morceaux.length ? `${morceaux.join(' · ')}.` : null
}

type Saisie = { ca: number; tauxMarge: number; couts: number; lignes?: LigneCharge[] }
const vide: Saisie = { ca: 0, tauxMarge: 0, couts: 0 }
// Réalisé prérempli du prévu, charges ligne à ligne comprises (« Autres recettes » n'est pas une charge à saisir)
const saisieDe = (c: ChiffresEvenement | null): Saisie => (c ? {
  ca: Math.round(c.ca), tauxMarge: c.ca > 0 ? Math.round((c.marge / c.ca) * 1000) / 1000 : 0, couts: Math.round(c.couts),
  ...(c.lignes ? { lignes: c.lignes.filter((l) => l.montant > 0).map((l) => ({ ...l, montant: Math.round(l.montant), ...(l.heures !== undefined ? { heures: Math.round(l.heures * 10) / 10 } : {}) })) } : {}),
} : vide)
const total = (l: LigneCharge[]) => l.reduce((a, x) => a + Math.max(0, x.montant), 0)

const LIGNE_COUT = { cle: 'couts' as const }

// Chiffres clés relevés sur les cartes de résultat au moment de « Garder »
type Indicateur = { libelle: string; valeur: string }
const indicateursDe = (g: SimulationGardee): Indicateur[] => (Array.isArray(g.donnees._indicateurs) ? (g.donnees._indicateurs as unknown[]) : [])
  .filter((x): x is Indicateur => !!x && typeof (x as Indicateur).libelle === 'string' && typeof (x as Indicateur).valeur === 'string')

export function PanneauBilan({ simulation: g, toutes, parametres: p, peutSaisir, fermer, enregistre, rouvrir, supprimer }: {
  simulation: SimulationGardee
  toutes: SimulationGardee[]
  parametres: Redevances
  peutSaisir: boolean
  fermer: () => void
  enregistre: () => Promise<void>
  // Joseph (11/12/2026) : revoir la simulation dans son simulateur, et supprimer l'événement
  rouvrir?: () => void
  supprimer?: () => Promise<void>
}) {
  const telephone = useMediaQuery((t: Theme) => t.breakpoints.down('md'))
  const depart = useMemo(() => chiffresDe(g, p), [g, p])
  const prevuReleve = lirePrevu(g.donnees, null, p) !== null
  const [evenement, setEvenement] = useState(nomEvenementDe(g))
  const [edition, setEdition] = useState(String(editionDe(g)))
  // Réalisé prérempli du prévu : on corrige ce qui a bougé
  const [reel, setReel] = useState<Saisie>(depart.realise ? { ca: depart.realise.ca, tauxMarge: depart.realise.tauxMarge, couts: depart.realise.couts, ...(depart.realise.lignes ? { lignes: depart.realise.lignes } : {}) } : saisieDe(depart.prevu))
  // Coût d'une heure de l'équipe au prévu : les heures réelles s'y valorisent
  const coutHeure = (cle: string) => { const l = depart.prevu?.lignes?.find((x) => x.cle === cle); return l?.heures ? l.montant / l.heures : null }
  const [prevuMain, setPrevuMain] = useState(depart.realise?.prevu ?? vide)
  const [note, setNote] = useState(depart.realise?.note ?? '')
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState(false)
  const [confirmer, setConfirmer] = useState(false)
  const [erreurSuppression, setErreurSuppression] = useState(false)
  const indicateurs = indicateursDe(g)
  const effacer = async () => {
    if (!supprimer) return
    setOccupe(true); setErreurSuppression(false)
    try { await supprimer(); setConfirmer(false); fermer() } catch { setErreurSuppression(true) } finally { setOccupe(false) }
  }

  const annee = Number(edition)
  const anneeLisible = Number.isInteger(annee) && annee >= 2000 && annee <= 2100
  const prevu = prevuReleve ? depart.prevu : prevuMain.ca > 0 ? chiffresSaisis(prevuMain, p) : null
  const coutsReels = reel.lignes ? total(reel.lignes) : reel.couts
  const chiffresReels = reel.ca > 0 || coutsReels > 0 ? chiffresSaisis(reel, p) : null
  const precedente = precedenteDe(g, toutes, p, evenement, anneeLisible ? annee : editionDe(g))
  const charges = bilanCharges(prevu, chiffresReels, precedente?.chiffres ?? null)
  const lignes = bilanEvenement(prevu, chiffresReels, precedente?.chiffres ?? null)
  const autres = [...new Set(toutes.filter((x) => TYPES_EVENEMENT.has(x.type) && x.id !== g.id).map(nomEvenementDe))].sort((a, b) => a.localeCompare(b, 'fr'))
  const lectureSeule = !peutSaisir

  const enregistrer = async () => {
    if (!anneeLisible) return
    setOccupe(true); setErreur(false)
    try {
      const realise: RealiseSaisi | null = chiffresReels ? { ...reel, couts: coutsReels, ...(note.trim() ? { note: note.trim().slice(0, 300) } : {}), ...(!prevuReleve && prevuMain.ca > 0 ? { prevu: prevuMain } : {}) } : null
      await enregistrerBilan(g.id, { evenement: evenement.trim() || null, edition: annee, realise: realise as Record<string, unknown> | null })
      await enregistre()
      fermer()
    } catch { setErreur(true) } finally { setOccupe(false) }
  }

  const champ = (libelle: string, enfant: ReactNode) => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 0 }}>
      <Typography component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{libelle}</Typography>
      {enfant}
    </Box>
  )
  // Une charge du réalisé : en euros, ou en heures pour l'équipe (valorisées au coût d'une heure du prévu)
  const champCharge = (v: Saisie, maj: (x: Saisie) => void, prefixe: string, l: LigneCharge, i: number) => {
    const changer = (x: Partial<LigneCharge>) => maj({ ...v, lignes: v.lignes!.map((y, j) => (j === i ? { ...y, ...x } : y)) })
    const h = coutHeure(l.cle)
    return h !== null && l.heures !== undefined
      ? <Box key={l.cle}>{champ(`${l.libelle}, en heures`, <ChampMontant libelle={`${prefixe} : ${l.libelle}, heures`} valeur={l.heures} unite="h" onChange={(x) => changer({ heures: x, montant: Math.round(Math.max(0, x) * h) })} largeur={130} desactive={lectureSeule} />)}
          <Typography color="text.secondary" sx={{ fontSize: '0.8125rem', mt: 0.5 }}>{montant(l.montant)} à {montant(h)} l’heure</Typography></Box>
      : <Box key={l.cle}>{champ(l.libelle, <ChampMontant libelle={`${prefixe} : ${l.libelle}`} valeur={l.montant} onChange={(x) => changer({ montant: x })} largeur={160} desactive={lectureSeule} />)}</Box>
  }
  const saisies = (titre: string, v: Saisie, maj: (x: Saisie) => void, prefixe: string) => (
    <Box component="section" aria-label={titre}>
      <Typography component="h3" sx={{ fontWeight: 700, mb: 1 }}>{titre}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        {champ(libelleCA(g), <ChampMontant libelle={`${prefixe} : ${libelleCA(g)}`} valeur={v.ca} onChange={(x) => maj({ ...v, ca: x })} largeur={160} desactive={lectureSeule} />)}
        {champ('Taux de marge', <ChampTaux libelle={`${prefixe} : taux de marge`} valeur={v.tauxMarge} onChange={(x) => maj({ ...v, tauxMarge: x ?? 0 })} largeur={130} desactive={lectureSeule} />)}
        {!v.lignes && champ('Coûts HT, tout compris', <ChampMontant libelle={`${prefixe} : coûts HT`} valeur={v.couts} onChange={(x) => maj({ ...v, couts: x })} largeur={160} desactive={lectureSeule} />)}
      </Box>
      {v.lignes && (
        <Box component="section" aria-label={`${titre} : charges HT`} sx={{ mt: 2 }}>
          <Typography component="h4" sx={{ fontWeight: 600, mb: 1 }}>Charges HT · {montant(total(v.lignes))}</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>{v.lignes.map((l, i) => champCharge(v, maj, prefixe, l, i))}</Box>
        </Box>
      )}
    </Box>
  )
  const valeur = (l: LigneBilan, v: number | null) => (v === null ? '–' : l.cle === 'taux' ? taux(v) : montant(v))
  const ecart = (l: LigneBilan, v: number | null) => (v === null ? '–' : l.cle === 'taux' ? ecartPts(v) : ecartMontant(v))
  const couleur = (l: Pick<LigneBilan, 'cle'>, v: number | null) => (v === null || Math.abs(v) < 0.005 || l.cle === 'taux' && Math.abs(v) < 0.0005 ? 'text.secondary' : (l.cle === 'couts' || l.cle === 'redevance' ? v < 0 : v > 0) ? 'success.dark' : 'error.main')
  const resultat = lignes.find((l) => l.cle === 'resultat')!
  const phrase = resultat.reel !== null
    ? `Résultat réalisé ${montant(resultat.reel)}${resultat.ecart !== null ? `, ${ecartMontant(resultat.ecart)} par rapport au prévu${resultat.ecartPart !== null ? ` (${ecartTaux(resultat.ecartPart)})` : ''}` : ''}${precedente && resultat.ecartPrecedent !== null ? ` ; ${ecartMontant(resultat.ecartPrecedent)} par rapport à ${precedente.edition}` : ''}.`
    : precedente && resultat.ecartPrecedent !== null ? `Prévu ${ecartMontant(resultat.ecartPrecedent)} par rapport à ${precedente.edition}.` : null

  return (
    <Dialog open onClose={fermer} fullScreen={telephone} maxWidth="md" fullWidth aria-labelledby="titre-bilan">
      <DialogTitle id="titre-bilan">Bilan · {g.nom}</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 0.5 }}>
          <Box component="section" aria-label="La simulation" sx={{ border: 1, borderColor: 'divider', borderRadius: '12px', p: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography component="h3" sx={{ fontWeight: 700, flex: '1 1 auto' }}>La simulation</Typography>
              {rouvrir && <Button startIcon={<ReplayOutlined />} onClick={rouvrir} sx={{ minHeight: 48 }}>Voir dans le simulateur</Button>}
            </Box>
            <Typography color="text.secondary" sx={{ fontSize: '0.875rem' }}>Gardée{g.auteurNom ? ` par ${g.auteurNom}` : ''} le {new Date(g.creeLe).toLocaleDateString('fr-FR')}</Typography>
            {g.resume && <Typography sx={{ mt: 1 }}>{g.resume}</Typography>}
            {indicateurs.length > 0 && (
              <Box component="dl" sx={{ m: 0, mt: 1.5, display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(auto-fill, minmax(170px, 1fr))' } }}>
                {indicateurs.map((x) => (
                  <Box key={x.libelle} sx={{ minWidth: 0 }}>
                    <Typography component="dt" color="text.secondary" sx={{ fontSize: '0.8125rem' }}>{x.libelle}</Typography>
                    <Typography component="dd" sx={{ m: 0, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{x.valeur}</Typography>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            {champ('Événement', (
              <Autocomplete freeSolo options={autres} value={evenement} inputValue={evenement} onInputChange={(_, v) => setEvenement(v.slice(0, 80))} disabled={lectureSeule}
                renderInput={(x) => <TextField {...x} size="small" slotProps={{ ...x.slotProps, htmlInput: { ...x.slotProps.htmlInput, 'aria-label': 'Événement', maxLength: 80 } }} sx={{ width: { xs: '100%', sm: 300 }, '& .MuiInputBase-root': { minHeight: 48 } }} />}
                sx={{ width: { xs: '100%', sm: 300 } }} />
            ))}
            {champ('Année de l’édition', (
              <TextField size="small" value={edition} onChange={(x) => setEdition(x.target.value.replace(/\D/g, '').slice(0, 4))} error={!anneeLisible} disabled={lectureSeule}
                slotProps={{ htmlInput: { 'aria-label': 'Année de l’édition', inputMode: 'numeric' } }} sx={{ width: 120, '& input': { height: 48, boxSizing: 'border-box', py: 0 } }} />
            ))}
          </Box>
          {!prevuReleve && saisies('Prévu', prevuMain, setPrevuMain, 'Prévu')}
          {saisies('Réalisé', reel, setReel, 'Réalisé')}
          {champ('Ce qu’on retient', (
            <TextField size="small" multiline minRows={2} value={note} onChange={(x) => setNote(x.target.value.slice(0, 300))} disabled={lectureSeule}
              slotProps={{ htmlInput: { 'aria-label': 'Ce qu’on retient' } }} sx={{ width: '100%', '& .MuiInputBase-root': { minHeight: 48 } }} />
          ))}

          {phrase && <Typography role="status" sx={{ fontWeight: 600, borderLeft: 4, borderColor: 'secondary.main', pl: 1.5, py: 0.5 }}>{phrase}</Typography>}
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label="Prévu, réalisé et édition précédente" sx={{ minWidth: precedente ? 640 : 440, '& td, & th': { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } }}>
              <TableHead>
                <TableRow>
                  <TableCell />
                  <TableCell align="right">Prévu</TableCell>
                  <TableCell align="right">Réalisé</TableCell>
                  <TableCell align="right">Écart</TableCell>
                  {precedente && <TableCell align="right">{precedente.edition}{precedente.realise ? '' : ' (prévu)'}</TableCell>}
                  {precedente && <TableCell align="right">Écart à {precedente.edition}</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {lignes.flatMap((l) => [
                  <TableRow key={l.cle} sx={l.cle === 'resultat' ? { '& td, & th': { fontWeight: 700, borderTop: 2, borderColor: 'divider' } } : undefined}>
                    <TableCell component="th" scope="row">{l.cle === 'ca' ? libelleCA(g) : LIBELLES[l.cle]}</TableCell>
                    <TableCell align="right">{valeur(l, l.prevu)}</TableCell>
                    <TableCell align="right">{valeur(l, l.reel)}</TableCell>
                    <TableCell align="right" sx={{ color: couleur(l, l.ecart), fontWeight: 600 }}>{ecart(l, l.ecart)}</TableCell>
                    {precedente && <TableCell align="right">{valeur(l, l.precedent)}</TableCell>}
                    {precedente && <TableCell align="right" sx={{ color: couleur(l, l.ecartPrecedent), fontWeight: 600 }}>{ecart(l, l.ecartPrecedent)}</TableCell>}
                  </TableRow>,
                  // Joseph (11/12/2026) : les charges ligne à ligne, sous leur total
                  ...(l.cle === 'couts' ? charges.map((c) => (
                    <TableRow key={`charge-${c.cle}`} sx={{ '& td, & th': { color: 'text.secondary' } }}>
                      <TableCell component="th" scope="row" sx={{ pl: 4 }}>{c.libelle}{c.heuresPrevues !== null || c.heuresReelles !== null ? ` (${[c.heuresPrevues, c.heuresReelles].map((x) => (x === null ? '–' : `${x.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} h`)).join(' → ')})` : ''}</TableCell>
                      <TableCell align="right">{c.prevu === null ? '–' : montant(c.prevu)}</TableCell>
                      <TableCell align="right">{c.reel === null ? '–' : montant(c.reel)}</TableCell>
                      <TableCell align="right" sx={{ '&&': { color: couleur(LIGNE_COUT, c.ecart) }, fontWeight: 600 }}>{c.ecart === null ? '–' : ecartMontant(c.ecart)}</TableCell>
                      {precedente && <TableCell align="right">{c.precedent === null ? '–' : montant(c.precedent)}</TableCell>}
                      {precedente && <TableCell align="right" sx={{ '&&': { color: couleur(LIGNE_COUT, c.ecartPrecedent) }, fontWeight: 600 }}>{c.ecartPrecedent === null ? '–' : ecartMontant(c.ecartPrecedent)}</TableCell>}
                    </TableRow>
                  )) : []),
                ])}
              </TableBody>
            </Table>
          </Box>
          {!precedente && <Typography color="text.secondary" sx={{ fontSize: '0.875rem' }}>Pas encore d’édition précédente de « {evenement || g.nom} » gardée pour ce magasin.</Typography>}
          {g.realiseNom && g.realiseLe && <Typography color="text.secondary" sx={{ fontSize: '0.875rem' }}>Réalisé saisi par {g.realiseNom}, le {new Date(g.realiseLe).toLocaleDateString('fr-FR')}.</Typography>}
          {erreur && <Typography role="alert" sx={{ fontWeight: 600, color: 'error.main' }}>Le bilan n’a pas été enregistré. Vérifie ta connexion, puis réessaie.</Typography>}
        </Stack>
      </DialogContent>
      <DialogActions>
        {supprimer && <Button color="error" startIcon={<DeleteOutlineOutlined />} onClick={() => { setErreurSuppression(false); setConfirmer(true) }} sx={{ minHeight: 48, mr: 'auto' }}>Supprimer</Button>}
        <Button color="inherit" onClick={fermer} sx={{ minHeight: 48 }}>{lectureSeule ? 'Fermer' : 'Annuler'}</Button>
        {!lectureSeule && <Button variant="contained" onClick={() => void enregistrer()} disabled={occupe || !anneeLisible} sx={{ minHeight: 48 }}>Enregistrer</Button>}
      </DialogActions>
      <Dialog open={confirmer} onClose={() => setConfirmer(false)} maxWidth="xs" fullWidth aria-labelledby="titre-supprimer-evenement">
        <DialogTitle id="titre-supprimer-evenement">Supprimer cet événement ?</DialogTitle>
        <DialogContent>
          <Typography>« {g.nom} » disparaît du magasin, avec sa simulation et son réalisé.</Typography>
          {erreurSuppression && <Typography role="alert" sx={{ mt: 1, fontWeight: 600, color: 'error.main' }}>L’événement n’a pas été supprimé. Vérifie ta connexion, puis réessaie.</Typography>}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={() => setConfirmer(false)} sx={{ minHeight: 48 }}>Garder</Button>
          <Button variant="contained" color="error" onClick={() => void effacer()} disabled={occupe} sx={{ minHeight: 48 }}>Supprimer</Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  )
}
