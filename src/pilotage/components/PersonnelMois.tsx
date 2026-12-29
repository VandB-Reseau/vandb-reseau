import { useMemo, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import AddOutlined from '@mui/icons-material/AddOutlined'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import { Aide } from './Aide'
import { BarreEnregistrement } from './BarreEnregistrement'
import { ChampNombre } from './ChampNombre'
import { EtatVide } from './EtatVide'
import { useSaisieEnCours } from './GardeSaisie'
import { Indicateur } from './Indicateur'
import { Panne } from './Panne'
import { useAuth } from '../auth/AuthContext'
import {
  chargerBudgets, chargerParametres, chargerPersonnelMois, chargerPostesCommuns, chargerReelDuCompte, enregistrerPersonnelMois, enregistrerPosteCommun,
  hypothesesDe, parametresDuBudget, supprimerPosteCommun, type DonneesBudgets,
} from '../data/pilotage'
import { useChargement } from '../data/useChargement'
import { ecartPts, MOIS, MOIS_LONGS, montant, taux } from '../lib/format'
import { calculerBudget } from '../moteur/budget'
import { CATEGORIES, categorieLibelle, type ParametresCharges } from '../moteur/equipe'
import { consolider, coutsCommuns, reelDuPersonnel, suiviPersonnel, type MagasinPersonnel, type MoisPrevu, type PosteCommun, type SaisiePersonnel, type SuiviPersonnel } from '../moteur/personnelMois'
import { avecJour, dernierJour } from '../moteur/saisieEquipe'
import { nombre } from '../import/caisse'
import { styleTableau } from '../theme/tableau'
import { associesEnPlace } from '../../data/associes'
import { useReseauSiDispo } from '../../data/ReseauContext'
import type { MoisReel } from '../moteur/suivi'

// Frais de personnel mois par mois (Joseph, 29/12/2026, repris de l'Excel « Suivi des frais de personnel multisite ») :
// prévu du budget face au réel (CA de la caisse, frais et heures saisis chaque mois), % FP, FP ÷ marge et CA par heure,
// du mois et cumulés, avec le budget pour cible. Vue « Tous les magasins » d'un franchisé qui en a plusieurs : magasins
// additionnés et postes communs répartis (prorata du CA prévu ou clés en %).

const entier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const euros = (v: number | null) => (v === null ? '–' : montant(Math.round(v)))
const pct = (v: number | null) => (v === null ? '–' : taux(v))
const heuresT = (v: number | null) => (v === null ? '–' : `${entier.format(v)} h`)
const parHeure = (v: number | null) => (v === null ? '–' : `${entier.format(v)} €`)
const enTexte = (v: number | null) => (v === null ? '' : String(Math.round(v * 100) / 100).replace('.', ','))

function prevuDu(d: DonneesBudgets, magasin: string, parametres: Parameters<typeof parametresDuBudget>[1]): MoisPrevu[] | null {
  const ligne = d.magasins.find((l) => l.magasin === magasin)
  const h = ligne?.statut ? hypothesesDe(ligne, d) : null
  if (!ligne || !h) return null
  const b = calculerBudget(h.hypotheses, parametresDuBudget(ligne, parametres))
  return b.mois.map((m) => ({ ca: m.ca, marge: m.marge, personnel: m.personnel, heures: m.productivite ? m.ca / m.productivite : null }))
}
const caisseDe = (mois: MoisReel[] | undefined) => (mois ?? []).map((m) => ({ ca: m.caHT, marge: m.caHT > 0 && Math.abs(m.caAvecMarge - m.caHT) < 0.005 ? m.margeHT : null }))

export function PersonnelMois({ magasin, annee, peutSaisir }: { magasin: string; annee: number; peutSaisir: boolean }) {
  const { profil } = useAuth()
  const reseau = useReseauSiDispo()?.reseau ?? null
  const { donnees, erreur, chargement, recharger } = useChargement(
    () => Promise.all([chargerBudgets(annee), chargerParametres(annee), chargerReelDuCompte(annee).catch(() => null), chargerPersonnelMois(annee), chargerPostesCommuns()])
      .then(([d, p, reel, saisies, communs]) => ({ d, parametres: p.parametres, reel, saisies, communs })),
    [magasin, annee])
  const [vue, setVue] = useState<'magasin' | 'tous'>('magasin')
  const [saisie, setSaisie] = useState<Record<number, { frais: string; heures: string }> | null>(null)
  const [message, setMessage] = useState<{ gravite: 'success' | 'error'; texte: string } | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [poste, setPoste] = useState<ChampsCommun | null>(null)
  const [aRetirer, setARetirer] = useState<PosteCommun | null>(null)
  const ecriture = peutSaisir && !profil?.apercu
  const initiale = useMemoSaisie(donnees?.saisies[magasin])

  // Magasins du même franchisé : ceux qui partagent un associé en place avec ce magasin ; pour le franchisé, tous les siens
  const groupe = useMemo(() => {
    if (!donnees) return [magasin]
    const avecBudget = new Set(donnees.d.magasins.map((l) => l.magasin))
    let noms: string[] = []
    if (profil?.role === 'franchise') noms = [...avecBudget]
    else if (reseau) {
      const m = reseau.magasins.find((x) => x.nom === magasin)
      const associes = m ? associesEnPlace(reseau, m).map((a) => a.nom) : []
      noms = associes.length ? reseau.magasins.filter((x) => associesEnPlace(reseau, x).some((a) => associes.includes(a.nom))).map((x) => x.nom) : []
    }
    for (const c of donnees.communs) if (c.magasins.includes(magasin)) noms.push(...c.magasins)
    return [magasin, ...[...new Set(noms)].filter((n) => n !== magasin && avecBudget.has(n)).sort((a, b) => a.localeCompare(b, 'fr'))]
  }, [donnees, magasin, reseau, profil?.role])
  const nomGroupe = useMemo(() => {
    if (profil?.role === 'franchise') return 'Tous mes magasins'
    const m = reseau?.magasins.find((x) => x.nom === magasin)
    const a = m && reseau ? associesEnPlace(reseau, m)[0]?.nom : null
    return a ? `Magasins de ${a}` : 'Tous ses magasins'
  }, [reseau, magasin, profil?.role])

  if (chargement && !donnees) return <Skeleton variant="rounded" height={320} />
  if (erreur || !donnees) return <Panne quoi={`Les frais de personnel ${annee}`} recharger={recharger} />
  const { d, parametres } = donnees
  const charges: ParametresCharges = parametres.charges
  const prevuMagasin = prevuDu(d, magasin, parametres)
  if (!prevuMagasin) {
    return <EtatVide titre={`Pas de budget ${annee} pour ce magasin`} texte={`Les frais de personnel se suivent face au budget ${annee} : équipe, heures et CA prévus. Le suivi démarre dès que ce budget est proposé.`} />
  }
  const multisite = groupe.length >= 2
  const vueAffichee = multisite ? vue : 'magasin'

  // Prévu et réel de chaque magasin du groupe, postes communs répartis
  const magasins: MagasinPersonnel[] = (vueAffichee === 'tous' ? groupe : [magasin]).flatMap((n) => {
    const prevu = n === magasin ? prevuMagasin : prevuDu(d, n, parametres)
    return prevu ? [{ magasin: n, prevu, reel: reelDuPersonnel(caisseDe(donnees.reel?.magasins[n]?.n), donnees.saisies[n] ?? []) }] : []
  })
  const postes = donnees.communs.filter((c) => c.magasins.every((n) => groupe.includes(n)) && c.magasins.includes(magasin))
  const caPrevu = Object.fromEntries(groupe.map((n) => [n, (n === magasin ? prevuMagasin : prevuDu(d, n, parametres))?.map((m) => m.ca) ?? Array(12).fill(0)]))
  const communs = coutsCommuns(postes, charges, annee, caPrevu)
  const s: SuiviPersonnel = vueAffichee === 'tous'
    ? (() => { const c = consolider(magasins, communs); return suiviPersonnel(c.prevu, c.reel) })()
    : suiviPersonnel(magasins[0].prevu, magasins[0].reel)
  const c = s.cumul
  const finMois = c.mois ? MOIS_LONGS[Math.max(...s.lignes.filter((l) => l.reel.frais !== null && l.reel.ca).map((l) => l.mois)) - 1] : null

  // Saisie des frais et heures réels du magasin
  const ouvrirSaisie = () => {
    const l = donnees.saisies[magasin] ?? []
    setSaisie(Object.fromEntries(Array.from({ length: 12 }, (_, i) => { const x = l.find((y) => y.mois === i + 1); return [i + 1, { frais: enTexte(x?.frais ?? null), heures: enTexte(x?.heures ?? null) }] })))
    setMessage(null)
  }
  const modifiee = !!saisie && JSON.stringify(saisie) !== initiale
  const erreurs = saisie ? Object.entries(saisie).filter(([, v]) => [v.frais, v.heures].some((t) => { const n = nombre(t); return t.trim() !== '' && (n === null || Number.isNaN(n) || n < 0) })).map(([m]) => MOIS_LONGS[Number(m) - 1]) : []
  const changements = saisie ? Object.entries(saisie).filter(([m, v]) => { const x = (donnees.saisies[magasin] ?? []).find((y) => y.mois === Number(m)); return v.frais !== enTexte(x?.frais ?? null) || v.heures !== enTexte(x?.heures ?? null) }).length : 0
  const enregistrer = async () => {
    if (!saisie || erreurs.length) return
    setOccupe(true)
    try {
      const lignes: SaisiePersonnel[] = Object.entries(saisie).map(([m, v]) => ({ mois: Number(m), frais: v.frais.trim() ? nombre(v.frais) : null, heures: v.heures.trim() ? nombre(v.heures) : null }))
      const avant = donnees.saisies[magasin] ?? []
      const changes = lignes.filter((l) => { const x = avant.find((y) => y.mois === l.mois); return (x?.frais ?? null) !== l.frais || (x?.heures ?? null) !== l.heures })
      await enregistrerPersonnelMois(magasin, annee, changes)
      setSaisie(null)
      setMessage({ gravite: 'success', texte: 'Frais de personnel enregistrés.' })
      recharger()
    } catch {
      setMessage({ gravite: 'error', texte: 'L’enregistrement n’a pas abouti. Vérifie ta connexion, puis réessaie.' })
    } finally {
      setOccupe(false)
    }
  }

  return (
    <Stack spacing={3}>
      <GardeSaisie actif={modifiee || !!poste} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Typography variant="h2" sx={{ flex: 1 }}>Frais de personnel {annee}<Aide sujet="personnelMois" /></Typography>
        {multisite && (
          <ToggleButtonGroup exclusive size="small" value={vueAffichee} onChange={(_, v: 'magasin' | 'tous' | null) => { if (v) { setVue(v); setSaisie(null) } }} aria-label="Périmètre des frais de personnel">
            <ToggleButton value="magasin" sx={{ minHeight: 48, px: 2 }}>Ce magasin</ToggleButton>
            <ToggleButton value="tous" sx={{ minHeight: 48, px: 2 }}>{nomGroupe} ({groupe.length})</ToggleButton>
          </ToggleButtonGroup>
        )}
        {ecriture && vueAffichee === 'magasin' && !saisie && (
          <Button variant="contained" startIcon={<EditOutlined />} onClick={ouvrirSaisie} sx={{ minHeight: 48 }}>Saisir le réel</Button>
        )}
      </Box>
      {message && <Alert severity={message.gravite} onClose={() => setMessage(null)}>{message.texte}</Alert>}

      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <Indicateur libelle={finMois ? `% FP à fin ${finMois}` : '% FP prévu sur l’année'} aide="pctFP"
          valeur={c.pctFPReel !== null ? taux(c.pctFPReel) : pct(s.annuel.pctFP)}
          detail={c.pctFPPrevu !== null ? `cible ${taux(c.pctFPPrevu)} (budget des mêmes mois)` : 'aucun mois réel saisi'}
          ecart={c.ecartPctFP === null ? undefined : { texte: ecartPts(c.ecartPctFP), hausse: c.ecartPctFP > 0, favorable: c.ecartPctFP <= 0 }} />
        <Indicateur libelle="Frais de personnel ÷ marge" aide="fpMarge"
          valeur={c.fpMargeReel !== null ? taux(c.fpMargeReel) : pct(c.fpMargePrevu ?? s.annuel.fpMarge)}
          detail={c.fpMargePrevu !== null ? `cible ${taux(c.fpMargePrevu)}` : 'prévu sur l’année'}
          ecart={c.fpMargeReel !== null && c.fpMargePrevu !== null ? { texte: ecartPts(c.fpMargeReel - c.fpMargePrevu), hausse: c.fpMargeReel > c.fpMargePrevu, favorable: c.fpMargeReel <= c.fpMargePrevu } : undefined} />
        <Indicateur libelle="CA par heure" aide="productivite"
          valeur={c.caHeureReel !== null ? parHeure(c.caHeureReel) : parHeure(s.annuel.heures ? s.annuel.ca / s.annuel.heures : null)}
          detail={c.caHeurePrevu !== null ? `cible ${parHeure(c.caHeurePrevu)}` : 'prévu sur l’année'}
          ecart={c.caHeureReel !== null && c.caHeurePrevu !== null ? { texte: `${c.caHeureReel >= c.caHeurePrevu ? '+' : '−'}${entier.format(Math.abs(c.caHeureReel - c.caHeurePrevu))} €`, hausse: c.caHeureReel >= c.caHeurePrevu, favorable: c.caHeureReel >= c.caHeurePrevu } : undefined} />
        <Indicateur libelle={finMois ? `Frais de personnel à fin ${finMois}` : 'Frais de personnel prévus'}
          valeur={c.mois ? euros(c.fpReel) : euros(s.annuel.personnel)}
          detail={c.mois ? `prévu ${euros(c.fpPrevu)}` : `sur l’année, ${heuresT(s.annuel.heures)}`}
          ecart={c.mois && c.fpPrevu ? { texte: `${c.fpReel >= c.fpPrevu ? '+' : '−'}${montant(Math.abs(Math.round(c.fpReel - c.fpPrevu)))}`, hausse: c.fpReel > c.fpPrevu, favorable: c.fpReel <= c.fpPrevu } : undefined} />
      </Box>

      {erreurs.length > 0 && <Alert severity="error">Montant ou heures illisibles en {erreurs.join(', ')}.</Alert>}
      <Card component="section" aria-label={`Frais de personnel mois par mois${vueAffichee === 'tous' ? ', tous les magasins' : ''}`}>
        <TableContainer>
          <Table size="small" sx={{ ...styleTableau, '& td:first-of-type, & th:first-of-type': { position: 'sticky', left: 0, bgcolor: 'background.paper', zIndex: 1, pl: 2.5 } }}>
            <TableHead>
              <TableRow>
                <TableCell>Mois</TableCell>
                <TableCell align="right">CA prévu</TableCell>
                <TableCell align="right">CA réel</TableCell>
                <TableCell align="right">Frais prévus</TableCell>
                <TableCell align="right">Frais réels</TableCell>
                <TableCell align="right">Heures prévues</TableCell>
                <TableCell align="right">Heures réelles</TableCell>
                <TableCell align="right">% FP prévu</TableCell>
                <TableCell align="right">% FP réel</TableCell>
                <TableCell align="right">Frais ÷ marge réel</TableCell>
                <TableCell align="right">CA par heure réel</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {s.lignes.map((l) => {
                const v = saisie?.[l.mois]
                const ecartFP = l.pctFPReel !== null && l.pctFPPrevu !== null ? l.pctFPReel - l.pctFPPrevu : null
                return (
                  <TableRow key={l.mois}>
                    <TableCell component="th" scope="row">{MOIS[l.mois - 1]}</TableCell>
                    <TableCell align="right">{euros(l.prevu.ca)}</TableCell>
                    <TableCell align="right">{euros(l.reel.ca)}</TableCell>
                    <TableCell align="right">{euros(l.prevu.personnel)}</TableCell>
                    <TableCell align="right">{v ? <ChampNombre libelle={`Frais de personnel de ${MOIS_LONGS[l.mois - 1]}`} valeur={v.frais} largeur={130} onChange={(x) => setSaisie((s0) => s0 && { ...s0, [l.mois]: { ...s0[l.mois], frais: x } })} /> : euros(l.reel.frais)}</TableCell>
                    <TableCell align="right">{heuresT(l.prevu.heures)}</TableCell>
                    <TableCell align="right">{v ? <ChampNombre libelle={`Heures de ${MOIS_LONGS[l.mois - 1]}`} valeur={v.heures} unite="h" largeur={110} onChange={(x) => setSaisie((s0) => s0 && { ...s0, [l.mois]: { ...s0[l.mois], heures: x } })} /> : heuresT(l.reel.heures)}</TableCell>
                    <TableCell align="right">{pct(l.pctFPPrevu)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, color: ecartFP === null ? undefined : ecartFP > 0.01 ? 'error.main' : ecartFP <= 0 ? 'success.dark' : undefined }}>{pct(l.pctFPReel)}</TableCell>
                    <TableCell align="right">{pct(l.fpMargeReel)}</TableCell>
                    <TableCell align="right">{parHeure(l.caHeureReel)}</TableCell>
                  </TableRow>
                )
              })}
              <TableRow sx={{ '& td, & th': { fontWeight: 700, borderTop: 2, borderColor: 'divider' } }}>
                <TableCell component="th" scope="row">{c.mois ? `Cumul ${c.mois} mois` : 'Année'}</TableCell>
                <TableCell align="right">{euros(c.mois ? c.caPrevu : s.annuel.ca)}</TableCell>
                <TableCell align="right">{c.mois ? euros(c.caReel) : '–'}</TableCell>
                <TableCell align="right">{euros(c.mois ? c.fpPrevu : s.annuel.personnel)}</TableCell>
                <TableCell align="right">{c.mois ? euros(c.fpReel) : '–'}</TableCell>
                <TableCell align="right">{heuresT(c.mois ? c.heuresPrevues : s.annuel.heures)}</TableCell>
                <TableCell align="right">{heuresT(c.heuresReelles)}</TableCell>
                <TableCell align="right">{pct(c.mois ? c.pctFPPrevu : s.annuel.pctFP)}</TableCell>
                <TableCell align="right">{pct(c.pctFPReel)}</TableCell>
                <TableCell align="right">{pct(c.fpMargeReel)}</TableCell>
                <TableCell align="right">{parHeure(c.caHeureReel)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
      {saisie && (
        <BarreEnregistrement changements={changements} onAnnuler={() => setSaisie(null)} onEnregistrer={enregistrer} occupe={occupe} desactive={!!erreurs.length || !changements} />
      )}

      {vueAffichee === 'tous' && (
        <ParMagasin magasins={magasins} communs={communs} />
      )}
      {vueAffichee === 'tous' && (
        <Card component="section" aria-label="Postes communs" sx={{ p: { xs: 2, md: 2.5 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 1.5 }}>
            <Typography variant="h3" component="h3" sx={{ flex: 1 }}>Postes communs<Aide sujet="postesCommuns" /></Typography>
            {ecriture && <Button variant="outlined" startIcon={<AddOutlined />} onClick={() => setPoste(nouveauPoste(groupe))} sx={{ minHeight: 48 }}>Ajouter un poste commun</Button>}
          </Box>
          {!communs.length ? (
            <Typography color="text.secondary">Aucun poste partagé entre ces magasins. Un gérant multisite ou une personne qui travaille pour plusieurs magasins se range ici, répartie au prorata du CA ou par clés.</Typography>
          ) : (
            <Stack spacing={1} component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
              {communs.map((x) => {
                const total = x.cout.reduce((a, b) => a + b, 0)
                return (
                  <Box component="li" key={x.poste.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', py: 1, borderBottom: 1, borderColor: 'divider' }}>
                    <Box sx={{ flex: '1 1 240px', minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 700 }}>{x.poste.personne.poste}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {categorieLibelle[x.poste.personne.categorie]} · {entier.format(x.poste.personne.heuresHebdo)} h par semaine · {montant(Math.round(total))} chargés sur l’année · {x.poste.repartition === 'ca' ? 'au prorata du CA' : 'par clés'} : {x.poste.magasins.map((n) => `${n} ${taux(x.parMagasin[n].reduce((a, b) => a + b, 0) / (total || 1))}`).join(', ')}
                      </Typography>
                    </Box>
                    {ecriture && <IconButton aria-label={`Modifier ${x.poste.personne.poste}`} onClick={() => setPoste(champsDuPoste(x.poste))} sx={{ width: 48, height: 48 }}><EditOutlined /></IconButton>}
                    {ecriture && <IconButton aria-label={`Retirer ${x.poste.personne.poste}`} onClick={() => setARetirer(x.poste)} sx={{ width: 48, height: 48 }}><DeleteOutlined /></IconButton>}
                  </Box>
                )
              })}
            </Stack>
          )}
        </Card>
      )}
      {poste && (
        <FichePosteCommun champs={poste} groupe={groupe} annee={annee} fermer={() => setPoste(null)}
          apres={(texte) => { setPoste(null); setMessage({ gravite: 'success', texte }); recharger() }} />
      )}
      <Dialog open={!!aRetirer} onClose={() => setARetirer(null)} maxWidth="xs">
        <DialogTitle>Retirer {aRetirer?.personne.poste} ?</DialogTitle>
        <DialogContent><Typography>Son coût ne sera plus réparti entre les magasins.</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setARetirer(null)} sx={{ minHeight: 48 }}>Garder</Button>
          <Button color="error" variant="contained" sx={{ minHeight: 48 }} onClick={async () => {
            const p = aRetirer
            setARetirer(null)
            if (!p?.id) return
            try { await supprimerPosteCommun(p.id); setMessage({ gravite: 'success', texte: `${p.personne.poste} retiré des postes communs.` }); recharger() }
            catch { setMessage({ gravite: 'error', texte: 'Le retrait n’a pas abouti. Vérifie ta connexion, puis réessaie.' }) }
          }}>Retirer</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}

// Garde de saisie : un composant pour l'appeler sans condition
function GardeSaisie({ actif }: { actif: boolean }) { useSaisieEnCours(actif); return null }
function useMemoSaisie(l: SaisiePersonnel[] | undefined) {
  return useMemo(() => JSON.stringify(Object.fromEntries(Array.from({ length: 12 }, (_, i) => { const x = (l ?? []).find((y) => y.mois === i + 1); return [i + 1, { frais: enTexte(x?.frais ?? null), heures: enTexte(x?.heures ?? null) }] }))), [l])
}

// Synthèse par magasin de la vue multisite : prévu de l'année, part des postes communs, réel cumulé
function ParMagasin({ magasins, communs }: { magasins: MagasinPersonnel[]; communs: ReturnType<typeof coutsCommuns> }) {
  const somme = (l: number[]) => l.reduce((a, b) => a + b, 0)
  return (
    <Card component="section" aria-label="Par magasin">
      <Typography variant="h3" component="h3" sx={{ px: 2.5, pt: 2, pb: 1 }}>Par magasin</Typography>
      <TableContainer>
        <Table size="small" sx={styleTableau}>
          <TableHead>
            <TableRow>
              <TableCell>Magasin</TableCell>
              <TableCell align="right">CA prévu</TableCell>
              <TableCell align="right">Frais prévus</TableCell>
              <TableCell align="right">Part des postes communs</TableCell>
              <TableCell align="right">% FP prévu</TableCell>
              <TableCell align="right">% FP réel à date</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {magasins.map((m) => {
              const part = (i: number) => somme(communs.map((c) => c.parMagasin[m.magasin]?.[i] ?? 0))
              const ca = somme(m.prevu.map((x) => x.ca)), fp = somme(m.prevu.map((x) => x.personnel)), parts = somme(m.prevu.map((_, i) => part(i)))
              const faits = m.reel.map((r, i) => ({ r, i })).filter(({ r }) => r.frais !== null && r.ca)
              const caR = somme(faits.map(({ r }) => r.ca!)), fpR = somme(faits.map(({ r, i }) => r.frais! + part(i)))
              return (
                <TableRow key={m.magasin}>
                  <TableCell component="th" scope="row">{m.magasin}</TableCell>
                  <TableCell align="right">{euros(ca)}</TableCell>
                  <TableCell align="right">{euros(fp)}</TableCell>
                  <TableCell align="right">{parts ? euros(parts) : '–'}</TableCell>
                  <TableCell align="right">{pct(ca ? (fp + parts) / ca : null)}</TableCell>
                  <TableCell align="right">{faits.length ? pct(caR ? fpR / caR : null) : '–'}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Card>
  )
}

// ── Fiche d'un poste commun
interface ChampsCommun { id?: number; poste: string; categorie: PosteCommun['personne']['categorie']; heures: string; brut: string; entree: string; sortie: string; magasins: string[]; repartition: 'ca' | 'cles'; cles: Record<string, string> }
const nouveauPoste = (groupe: string[]): ChampsCommun => ({ poste: 'Responsable multisite', categorie: 'cadre', heures: '35', brut: '', entree: '', sortie: '', magasins: groupe, repartition: 'ca', cles: {} })
const champsDuPoste = (p: PosteCommun): ChampsCommun => ({
  id: p.id, poste: p.personne.poste, categorie: p.personne.categorie, heures: enTexte(p.personne.heuresHebdo), brut: enTexte(p.personne.brutMensuel),
  entree: p.personne.entree ?? '', sortie: p.personne.sortie ?? '', magasins: p.magasins, repartition: p.repartition,
  cles: Object.fromEntries(Object.entries(p.cles).map(([k, v]) => [k, enTexte(v * 100)])),
})
function Libelle({ texte, children }: { texte: string; children: ReactNode }) {
  return <Box><Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>{texte}</Typography>{children}</Box>
}
const JOURS = Array.from({ length: 31 }, (_, i) => String(i + 1))
const select = { minWidth: 180, '& .MuiSelect-select': { minHeight: 48, boxSizing: 'border-box', display: 'flex', alignItems: 'center' } }

function FichePosteCommun({ champs, groupe, annee, fermer, apres }: { champs: ChampsCommun; groupe: string[]; annee: number; fermer: () => void; apres: (texte: string) => void }) {
  const [f, setF] = useState(champs)
  const [erreurs, setErreurs] = useState<string[]>([])
  const [occupe, setOccupe] = useState(false)
  const changer = (c: Partial<ChampsCommun>) => setF((x) => ({ ...x, ...c }))
  const moisPossibles = [annee - 1, annee, annee + 1].flatMap((a) => MOIS_LONGS.map((_, i) => `${a}-${String(i + 1).padStart(2, '0')}`))
  const nomMois = (m: string) => `${MOIS_LONGS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`
  const champDate = (cle: 'entree' | 'sortie', libelle: string, vide: string, libelleJour: string) => (
    <>
      <TextField select label={libelle} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }} value={f[cle].slice(0, 7)} onChange={(e) => changer({ [cle]: avecJour(e.target.value, f[cle].slice(8, 10)) })} sx={select}>
        <MenuItem value="" sx={{ minHeight: 48 }}>{vide}</MenuItem>
        {moisPossibles.map((m) => <MenuItem key={m} value={m} sx={{ minHeight: 48 }}>{nomMois(m)}</MenuItem>)}
      </TextField>
      {f[cle] && (
        <TextField select label={libelleJour} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }} value={f[cle].length >= 10 ? String(Number(f[cle].slice(8, 10))) : ''} onChange={(e) => changer({ [cle]: avecJour(f[cle], e.target.value) })} sx={{ ...select, minWidth: 140 }}>
          <MenuItem value="" sx={{ minHeight: 48 }}>Mois entier</MenuItem>
          {JOURS.slice(0, Number(dernierJour(f[cle].slice(0, 7)).slice(8, 10))).map((j) => <MenuItem key={j} value={j} sx={{ minHeight: 48 }}>{j === '1' ? '1er' : j}</MenuItem>)}
        </TextField>
      )}
    </>
  )
  const enregistrer = async () => {
    const e: string[] = []
    const heures = nombre(f.heures), brut = nombre(f.brut)
    if (!f.poste.trim()) e.push('Le poste est à renseigner.')
    if (heures === null || Number.isNaN(heures) || heures < 0 || heures > 70) e.push('Les heures par semaine sont à renseigner (entre 0 et 70).')
    if (brut === null || Number.isNaN(brut) || brut < 0) e.push(f.categorie === 'gerant_tns' ? 'La rémunération mensuelle est à renseigner.' : 'Le salaire brut mensuel est à renseigner.')
    if (f.magasins.length < 2) e.push('Un poste commun se partage entre au moins deux magasins.')
    const cles = Object.fromEntries(f.magasins.map((m) => [m, nombre(f.cles[m] ?? '') ?? 0]))
    if (f.repartition === 'cles' && Object.values(cles).reduce((a, b) => a + (Number.isNaN(b) ? 0 : b), 0) <= 0) e.push('Les clés de répartition sont à renseigner.')
    if (f.entree && f.sortie && dernierJour(f.sortie) < (f.entree.length >= 10 ? f.entree : `${f.entree}-01`)) e.push('Le départ est avant l’arrivée.')
    setErreurs(e)
    if (e.length) return
    // Clés ramenées à 100 %
    const total = Object.values(cles).reduce((a, b) => a + b, 0)
    setOccupe(true)
    try {
      await enregistrerPosteCommun({
        id: f.id, magasins: f.magasins, repartition: f.repartition, cles: f.repartition === 'cles' ? Object.fromEntries(Object.entries(cles).map(([k, v]) => [k, Math.round(v / total * 10_000) / 10_000])) : {},
        personne: { poste: f.poste.trim(), categorie: f.categorie, heuresHebdo: heures!, brutMensuel: brut!, primes: [], entree: f.entree || null, sortie: f.sortie || null },
      })
      apres(`${f.poste.trim()} enregistré dans les postes communs.`)
    } catch {
      setErreurs(['L’enregistrement n’a pas abouti. Vérifie ta connexion, puis réessaie.'])
    } finally {
      setOccupe(false)
    }
  }
  return (
    <Dialog open onClose={fermer} aria-labelledby="titre-poste-commun">
      <DialogTitle id="titre-poste-commun">{f.id ? `Modifier ${champs.poste}` : 'Nouveau poste commun'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {erreurs.length > 0 && <Alert severity="error">{erreurs.length === 1 ? erreurs[0] : <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{erreurs.map((t) => <li key={t}>{t}</li>)}</Box>}</Alert>}
          <TextField label="Poste" value={f.poste} onChange={(e) => changer({ poste: e.target.value })} slotProps={{ htmlInput: { maxLength: 80 } }} />
          <TextField select label="Catégorie" value={f.categorie} onChange={(e) => changer({ categorie: e.target.value as ChampsCommun['categorie'] })} sx={select}>
            {CATEGORIES.map((x) => <MenuItem key={x} value={x} sx={{ minHeight: 48 }}>{categorieLibelle[x]}</MenuItem>)}
          </TextField>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
            <Libelle texte="Heures par semaine"><ChampNombre libelle="Heures par semaine" valeur={f.heures} unite="h" largeur={150} onChange={(v) => changer({ heures: v })} /></Libelle>
            <Libelle texte={f.categorie === 'gerant_tns' ? 'Rémunération mensuelle' : 'Brut mensuel'}><ChampNombre libelle={f.categorie === 'gerant_tns' ? 'Rémunération mensuelle' : 'Brut mensuel'} valeur={f.brut} largeur={180} onChange={(v) => changer({ brut: v })} /></Libelle>
          </Stack>
          <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap' }}>
            {champDate('entree', 'Arrivée', 'Déjà en poste', 'Jour d’arrivée')}
            {champDate('sortie', 'Départ', 'Pas de départ prévu', 'Dernier jour')}
          </Stack>
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>Magasins concernés</Typography>
            <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
              {groupe.map((m) => {
                const actif = f.magasins.includes(m)
                return <Button key={m} variant={actif ? 'contained' : 'outlined'} aria-pressed={actif} onClick={() => changer({ magasins: actif ? f.magasins.filter((x) => x !== m) : [...f.magasins, m] })} sx={{ minHeight: 48 }}>{m}</Button>
              })}
            </Stack>
          </Box>
          <ToggleButtonGroup exclusive value={f.repartition} onChange={(_, v: 'ca' | 'cles' | null) => v && changer({ repartition: v })} aria-label="Répartition entre les magasins">
            <ToggleButton value="ca" sx={{ minHeight: 48, px: 2 }}>Au prorata du CA</ToggleButton>
            <ToggleButton value="cles" sx={{ minHeight: 48, px: 2 }}>Par clés en %</ToggleButton>
          </ToggleButtonGroup>
          {f.repartition === 'cles' && (
            <Stack spacing={1.5}>
              {f.magasins.map((m) => <Libelle key={m} texte={m}><ChampNombre libelle={`Clé de ${m}`} valeur={f.cles[m] ?? ''} unite="%" largeur={150} onChange={(v) => changer({ cles: { ...f.cles, [m]: v } })} /></Libelle>)}
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={fermer} sx={{ minHeight: 48 }}>Annuler</Button>
        <Button variant="contained" onClick={enregistrer} disabled={occupe} sx={{ minHeight: 48 }}>Enregistrer</Button>
      </DialogActions>
    </Dialog>
  )
}
