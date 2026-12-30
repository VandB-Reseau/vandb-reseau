import { useEffect, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import ListSubheader from '@mui/material/ListSubheader'
import Paper from '@mui/material/Paper'
import Switch from '@mui/material/Switch'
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
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import AddOutlined from '@mui/icons-material/AddOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import SellOutlined from '@mui/icons-material/SellOutlined'
import FlagOutlined from '@mui/icons-material/FlagOutlined'
import SearchOutlined from '@mui/icons-material/SearchOutlined'
import { Fenetre } from './EditionEquipe'
import { Pastille } from './Social'
import { ChampDate } from './ChampDate'
import { ChampPorteur } from './Actions'
import { useMessageAnnulable } from './Annulable'
import { useAuth } from '../auth/AuthContext'
import { useApercu } from '../auth/Apercu'
import { useReseau } from '../data/ReseauContext'
import { chargerRelevesEnseignes, enregistrerActionLibre, enregistrerConcurrence, enregistrerConcurrenceFranchise } from '../data/chargement'
import { ajouterActionFranchise } from '../data/espaceFranchise'
import {
  CRITERES, FAMILLES, LIBELLES_NATURE, NIVEAUX, RAYONS, REPERES_DEFAUT, analyseVide, aRefaire, caConcurrent, chercherConcurrents, cleProduit, concurrentDepuis,
  derniersReleves, dernierPrixVandB, ecartReleve, enseignesRelevees, prixEnseigne, regionDe, panierParUnivers, prixVandBPropose, indicePrix, libelleDistance, libelleEcart, libelleFamille, libelleMontant, libellePrix, niveau, noteDepuisEcart,
  nouvelId, ordreMenace, tonEcart,
  type AnalyseConcurrence as Analyse, type Concurrent, type Critere, type Famille, type Releve, type ReleveEnseigne, type Repere, type Reperes,
} from '../data/concurrence'
import { TRANCHES } from '../data/marcheExterieur'
import type { Magasin, Reseau } from '../data/modele'

// Analyse de la concurrence d'un magasin (Joseph, 08/12/2026) : concurrents suivis (grande distribution, caves
// indépendantes, caves en réseau, bars), distance, CA marqué selon son origine, menace notée, riposte en tâche du magasin.
// Joseph (30/12/2026) : le franchisé la tient aussi sur ses magasins (ecrire_concurrence, 0070) et voit les prix relevés
// chez les enseignes connues dans sa région et en France (releves_enseignes, sans nom de magasin).
type Ecrire = (magasin: string, a: Analyse) => Promise<void>
const CLE_CACHE = 'vandb-reperage-concurrence-1'
const GARDE = 7 * 86400000
function lireCache(cle: string): Repere[] | null {
  try { const x = (JSON.parse(localStorage.getItem(CLE_CACHE) ?? '{}') as Record<string, { le: number; liste: Repere[] }>)[cle]; return x && Date.now() - x.le < GARDE ? x.liste : null } catch { return null }
}
function ecrireCache(cle: string, liste: Repere[]) {
  try { const t = JSON.parse(localStorage.getItem(CLE_CACHE) ?? '{}') as Record<string, unknown>; t[cle] = { le: Date.now(), liste }; localStorage.setItem(CLE_CACHE, JSON.stringify(t)) } catch { /* stockage indisponible */ }
}

function Titre({ children, action }: { children: string; action?: React.ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, flexWrap: 'wrap' }}>
      <Typography component="h2" variant="h6" sx={{ fontWeight: 700, mr: 'auto' }}>{children}</Typography>
      {action}
    </Box>
  )
}
function CA({ c, reseau }: { c: Concurrent; reseau: Reseau }) {
  const ca = caConcurrent(c, reseau.reperesConcurrence ?? REPERES_DEFAUT)
  if (!ca) return <Typography component="span" variant="body2" color="text.secondary">À estimer</Typography>
  return (
    <Box component="span" title={ca.detail} sx={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{libelleMontant(ca.montant)}</span>
      <Typography component="span" variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{LIBELLES_NATURE[ca.nature]}</Typography>
    </Box>
  )
}
const Menace = ({ c, jour }: { c: Concurrent; jour: string }) => { const n = NIVEAUX[niveau(c, jour)]; return <Pastille ton={n.ton}>{n.libelle}</Pastille> }
// Indice prix d'un concurrent : écart moyen de ses prix avec ceux de V and B
function IndicePrix({ c, jour }: { c: Concurrent; jour: string }) {
  const i = indicePrix(c, jour)
  if (i) return <Pastille ton={tonEcart(i.ecart)}>{`${libelleEcart(i.ecart)} · ${i.produits} produit${i.produits > 1 ? 's' : ''}`}</Pastille>
  if (c.releves.length && derniersReleves(c).every((r) => aRefaire(r, jour))) return <Pastille ton="gris">Relevés à refaire</Pastille>
  return <Typography component="span" variant="body2" color="text.secondary">Pas de relevé</Typography>
}

export function AnalyseConcurrence({ reseau, m }: { reseau: Reseau; m: Magasin }) {
  const { profil } = useAuth()
  const { apercu } = useApercu()
  const { recharger } = useReseau()
  const lecture = !!apercu || profil?.role === 'direction'
  const ecrire: Ecrire = profil?.role === 'franchise' ? enregistrerConcurrenceFranchise : enregistrerConcurrence
  const surPC = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const lu = reseau.concurrence[m.nom]
  const [analyse, setAnalyse] = useState<Analyse>(() => lu ?? analyseVide())
  useEffect(() => { setAnalyse(lu ?? analyseVide()) }, [lu])
  const [edition, setEdition] = useState<Concurrent | null | undefined>(undefined)
  const [riposte, setRiposte] = useState<Concurrent | null>(null)
  const { signaler, bandeau } = useMessageAnnulable()
  const enregistrer = async (a: Analyse, message: string) => {
    const avant = analyse
    setAnalyse(a)
    try { await ecrire(m.nom, a); signaler(message); void recharger() } catch { setAnalyse(avant); signaler('La liste n’a pas pu être enregistrée. Vérifie ta connexion et réessaie.') }
  }
  const jour = reseau.jour
  const suivis = ordreMenace(analyse.concurrents, jour)
  const reperes = reseau.reperesConcurrence ?? REPERES_DEFAUT
  const fortes = suivis.filter((c) => niveau(c, jour) === 'forte').length
  const [releve, setReleve] = useState<{ c: Concurrent | null; r: Releve | null } | null>(null)
  const proche = suivis.filter((c) => !c.complementaire && c.distance !== null).map((c) => c.distance!).sort((a, b) => a - b)[0]
  const taches = (reseau.actionsLibres?.[m.nom] ?? []).filter((t) => !t.faite && t.action.startsWith('Riposte à '))
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Pastille ton="type">{`${suivis.length} concurrent${suivis.length > 1 ? 's' : ''} suivi${suivis.length > 1 ? 's' : ''}`}</Pastille>
        {fortes > 0 && <Pastille ton="rouge">{`${fortes} menace${fortes > 1 ? 's' : ''} forte${fortes > 1 ? 's' : ''}`}</Pastille>}
        {proche !== undefined && <Pastille ton="type">{`Le plus proche à ${libelleDistance(proche)}`}</Pastille>}
        {taches.length > 0 && <Pastille ton="orange">{`${taches.length} riposte${taches.length > 1 ? 's' : ''} en cours`}</Pastille>}
      </Box>

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 } }}>
        <Titre action={!lecture && <Button variant="outlined" startIcon={<AddOutlined />} onClick={() => setEdition(null)} sx={{ minHeight: 48 }}>Ajouter un concurrent</Button>}>Concurrents suivis</Titre>
        {!suivis.length ? (
          <Typography color="text.secondary">Aucun concurrent suivi pour le moment.</Typography>
        ) : surPC ? (
          <TableContainer>
            <Table size="small" aria-label="Concurrents suivis">
              <TableHead><TableRow><TableCell>Concurrent</TableCell><TableCell>Famille</TableCell><TableCell align="right">Distance</TableCell><TableCell align="right">CA annuel</TableCell><TableCell>Prix face à V and B</TableCell><TableCell>Menace</TableCell><TableCell /></TableRow></TableHead>
              <TableBody>
                {suivis.map((c) => (
                  <TableRow key={c.id} hover>
                    <TableCell><Typography sx={{ fontWeight: 600 }}>{c.nom}</Typography><Typography variant="body2" color="text.secondary">{[c.activite, c.adresse].filter(Boolean).join(' · ')}</Typography>{c.remarque && <Typography variant="body2">« {c.remarque} »</Typography>}</TableCell>
                    <TableCell><Pastille ton="type">{c.enseigne ? `${libelleFamille(c.famille)} · ${c.enseigne}` : libelleFamille(c.famille)}</Pastille></TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{libelleDistance(c.distance) || '—'}</TableCell>
                    <TableCell align="right"><CA c={c} reseau={reseau} /></TableCell>
                    <TableCell><IndicePrix c={c} jour={jour} /></TableCell>
                    <TableCell><Menace c={c} jour={jour} /></TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {!lecture && <IconButton onClick={() => setRiposte(c)} aria-label={`Riposte à ${c.nom}`} sx={{ width: 48, height: 48 }}><FlagOutlined /></IconButton>}
                      {!lecture && <IconButton onClick={() => setEdition(c)} aria-label={`Modifier ${c.nom}`} sx={{ width: 48, height: 48 }}><EditOutlined /></IconButton>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Box component="ul" aria-label="Concurrents suivis" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {suivis.map((c) => (
              <Box component="li" key={c.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }}>{c.nom}</Typography>
                  <Typography variant="body2" color="text.secondary">{[libelleFamille(c.famille), c.enseigne, libelleDistance(c.distance)].filter(Boolean).join(' · ')}</Typography>
                  {c.remarque && <Typography variant="body2">« {c.remarque} »</Typography>}
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 0.5, flexWrap: 'wrap' }}><Menace c={c} jour={jour} /><IndicePrix c={c} jour={jour} /><CA c={c} reseau={reseau} /></Box>
                </Box>
                {!lecture && <IconButton onClick={() => setRiposte(c)} aria-label={`Riposte à ${c.nom}`} sx={{ width: 48, height: 48 }}><FlagOutlined /></IconButton>}
                {!lecture && <IconButton onClick={() => setEdition(c)} aria-label={`Modifier ${c.nom}`} sx={{ width: 48, height: 48 }}><EditOutlined /></IconButton>}
              </Box>
            ))}
          </Box>
        )}
      </Paper>

      <RelevesPrix analyse={analyse} reperes={reperes} jour={jour} lecture={lecture} surPC={surPC} ouvrir={(c, r) => setReleve({ c, r })} />

      <PrixEnseignes reseau={reseau} m={m} analyse={analyse} reperes={reperes} surPC={surPC} />

      {!lecture && <Reperage m={m} analyse={analyse} reperes={reperes} enregistrer={enregistrer} par={profil?.nom ?? ''} le={reseau.jour} />}

      {edition !== undefined && <FenetreConcurrent ecrire={ecrire} reseau={reseau} analyse={analyse} c={edition} par={profil?.nom ?? ''} le={reseau.jour} m={m} onFermer={(msg) => { setEdition(undefined); if (msg) signaler(msg) }} />}
      {releve && <FenetreReleve ecrire={ecrire} analyse={analyse} reperes={reperes} c={releve.c} r={releve.r} par={profil?.nom ?? ''} jour={jour} m={m} onFermer={(msg) => { setReleve(null); if (msg) signaler(msg) }} />}
      {riposte && <FenetreRiposte reseau={reseau} magasin={m.nom} c={riposte} onFermer={(msg) => { setRiposte(null); if (msg) signaler(msg) }} />}
      {bandeau}
    </Box>
  )
}

// ── Repérage autour du magasin ──────────────────────────────────────
function Reperage({ m, analyse, reperes, enregistrer, par, le }: { m: Magasin; analyse: Analyse; reperes: typeof REPERES_DEFAUT; enregistrer: (a: Analyse, message: string) => Promise<void>; par: string; le: string }) {
  const [etat, setEtat] = useState<'' | 'recherche' | 'erreur' | 'partiel'>('')
  const [liste, setListe] = useState<Repere[] | null>(null)
  const [famille, setFamille] = useState<Famille | 'tout'>('tout')
  const sansPosition = m.lat === null || m.lon === null || m.positionApprochee
  const cle = `${m.lat?.toFixed(4)},${m.lon?.toFixed(4)}|${analyse.rayon}`
  useEffect(() => { setListe(lireCache(cle)) }, [cle])
  const chercher = async () => {
    if (sansPosition) return
    setEtat('recherche')
    try {
      const r = await chercherConcurrents(m.lat!, m.lon!, analyse.rayon, reperes)
      setListe(r.liste); ecrireCache(cle, r.liste); setEtat(r.echecs ? 'partiel' : '')
    } catch { setEtat('erreur') }
  }
  const suivis = new Set(analyse.concurrents.map((c) => c.id))
  const basculer = (x: Repere) => {
    if (suivis.has(x.id)) void enregistrer({ ...analyse, concurrents: analyse.concurrents.filter((c) => c.id !== x.id) }, `${x.nom} n’est plus suivi.`)
    else void enregistrer({ ...analyse, concurrents: [...analyse.concurrents, concurrentDepuis(x, par, le)] }, `${x.nom} ajouté aux concurrents suivis.`)
  }
  const compte = (f: Famille) => (liste ?? []).filter((x) => x.famille === f).length
  const vues = (liste ?? []).filter((x) => famille === 'tout' || x.famille === famille)
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 } }}>
      <Titre>Repérage autour du magasin</Titre>
      {sansPosition ? (
        <Typography color="text.secondary">Le magasin n’est pas encore placé précisément sur la carte : complète son adresse dans sa fiche pour lancer le repérage. L’ajout à la main reste possible.</Typography>
      ) : (
        <>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', mb: 2 }}>
            <ToggleButtonGroup exclusive value={analyse.rayon} onChange={(_, v: number | null) => { if (v) void enregistrer({ ...analyse, rayon: v }, `Rayon de ${v} km.`) }} aria-label="Rayon du repérage">
              {RAYONS.map((r) => <ToggleButton key={r} value={r} sx={{ minHeight: 48, px: 2 }}>{`${r} km`}</ToggleButton>)}
            </ToggleButtonGroup>
            <Button variant="contained" startIcon={<SearchOutlined />} onClick={() => void chercher()} disabled={etat === 'recherche'} sx={{ minHeight: 48 }}>{liste ? 'Relancer la recherche' : 'Chercher les concurrents'}</Button>
          </Box>
          {etat === 'recherche' && <Typography color="text.secondary">Recherche dans l’Annuaire des entreprises…</Typography>}
          {etat === 'erreur' && <Typography color="text.secondary">L’Annuaire des entreprises ne répond pas pour le moment. Réessaie dans quelques minutes, ou ajoute le concurrent à la main.</Typography>}
          {etat === 'partiel' && <Typography color="text.secondary" sx={{ mb: 1 }}>Une partie de la recherche n’a pas abouti : relance-la pour compléter la liste.</Typography>}
          {liste && etat !== 'recherche' && (
            <>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }} role="group" aria-label="Familles">
                <Button variant={famille === 'tout' ? 'contained' : 'outlined'} onClick={() => setFamille('tout')} sx={{ minHeight: 48, borderRadius: 999 }}>{`Tous · ${liste.length}`}</Button>
                {FAMILLES.map((f) => <Button key={f.cle} variant={famille === f.cle ? 'contained' : 'outlined'} onClick={() => setFamille(f.cle)} sx={{ minHeight: 48, borderRadius: 999 }}>{`${f.pluriel} · ${compte(f.cle)}`}</Button>)}
              </Box>
              {!vues.length ? <Typography color="text.secondary">Rien trouvé de ce type dans ce rayon. Élargis le rayon, ou ajoute le concurrent à la main.</Typography> : (
                <Box component="ul" aria-label="Repérage des concurrents" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                  {vues.map((x) => (
                    <Box component="li" key={x.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.75, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                      <Checkbox checked={suivis.has(x.id)} onChange={() => basculer(x)} slotProps={{ input: { 'aria-label': `Suivre ${x.nom}` } }} sx={{ width: 48, height: 48 }} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 600 }}>{x.nom}</Typography>
                        <Typography variant="body2" color="text.secondary">{[x.enseigne ? `${libelleFamille(x.famille)} · ${x.enseigne}` : libelleFamille(x.famille), x.activite, x.tranche ? `${TRANCHES[x.tranche].libelle} sur le site` : '', x.caPublie ? `CA publié ${libelleMontant(x.caPublie.montant)} (${x.caPublie.annee})` : '', x.adresse].filter(Boolean).join(' · ')}</Typography>
                      </Box>
                      <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{libelleDistance(x.distance)}</Typography>
                    </Box>
                  ))}
                </Box>
              )}
            </>
          )}
        </>
      )}
    </Paper>
  )
}

// ── Fiche d'un concurrent ───────────────────────────────────────────
const entier = (v: string) => (v.trim() && Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.round(Number(v)) : null)
function FenetreConcurrent({ ecrire, reseau, analyse, c, par, le, m, onFermer }: { ecrire: Ecrire; reseau: Reseau; analyse: Analyse; c: Concurrent | null; par: string; le: string; m: Magasin; onFermer: (msg?: string) => void }) {
  const reperes = reseau.reperesConcurrence ?? REPERES_DEFAUT
  const [nom, setNom] = useState(c?.nom ?? '')
  const [famille, setFamille] = useState<Famille>(c?.famille ?? 'independante')
  const [enseigne, setEnseigne] = useState(c?.enseigne ?? '')
  const [adresse, setAdresse] = useState(c?.adresse ?? '')
  const [km, setKm] = useState(c?.distance != null ? String(c.distance / 1000).replace('.', ',') : '')
  const [caSaisi, setCaSaisi] = useState(c?.caSaisi != null ? String(c.caSaisi) : '')
  const [complementaire, setComplementaire] = useState(!!c?.complementaire)
  const [notes, setNotes] = useState<Partial<Record<Critere, number>>>(c?.notes ?? {})
  const [remarque, setRemarque] = useState(c?.remarque ?? '')
  const enseignes = useMemo(() => reperes.enseignes.map((e) => e.nom), [reperes])
  const distanceSaisie = km.trim() ? Number(km.replace(',', '.')) : null
  const valide = !!nom.trim() && (distanceSaisie === null || (Number.isFinite(distanceSaisie) && distanceSaisie >= 0))
  const enregistrer = async () => {
    const base: Concurrent = c ?? { id: nouvelId(), nom: '', famille, enseigne: '', activite: '', adresse: '', distance: null, siren: '', source: 'saisie', tranche: '', caPublie: null, caSaisi: null, complementaire: false, notes: {}, remarque: '', par, le, releves: [] }
    const ligne: Concurrent = {
      ...base, nom: nom.trim().slice(0, 160), famille, enseigne: famille === 'reseau' || famille === 'bar' ? enseigne : '', adresse: adresse.trim().slice(0, 200),
      distance: base.source === 'annuaire' ? base.distance : distanceSaisie === null ? null : Math.round(distanceSaisie * 1000),
      caSaisi: entier(caSaisi), complementaire: famille === 'bar' && complementaire, notes, remarque: remarque.trim().slice(0, 500),
    }
    await ecrire(m.nom, { ...analyse, concurrents: c ? analyse.concurrents.map((x) => (x.id === c.id ? ligne : x)) : [...analyse.concurrents, ligne] })
    return c ? 'Concurrent enregistré.' : 'Concurrent ajouté.'
  }
  const retirer = c ? async () => { await ecrire(m.nom, { ...analyse, concurrents: analyse.concurrents.filter((x) => x.id !== c.id) }); return `${c.nom} n’est plus suivi.` } : undefined
  const estime = c ? caConcurrent({ ...c, caSaisi: null }, reperes) : null
  const indice = c ? indicePrix(c, le) : null
  return (
    <Fenetre titre={c ? c.nom : 'Ajouter un concurrent'} ouvert onFermer={onFermer} valide={valide} enregistrer={enregistrer}
      supprimer={retirer} libelleSuppression={c ? `Ne plus suivre « ${c.nom} » ? Ses notes et ses relevés de prix partent avec.` : undefined}>
      <TextField label="Nom" value={nom} onChange={(e) => setNom(e.target.value)} required autoFocus={!c} slotProps={{ htmlInput: { maxLength: 160 } }} />
      <TextField select label="Famille" value={famille} onChange={(e) => setFamille(e.target.value as Famille)}>
        {FAMILLES.map((f) => <MenuItem key={f.cle} value={f.cle} sx={{ minHeight: 48 }}>{f.libelle}</MenuItem>)}
      </TextField>
      {(famille === 'reseau' || famille === 'bar') && (
        <TextField select label="Enseigne" value={enseignes.includes(enseigne) ? enseigne : ''} onChange={(e) => setEnseigne(e.target.value)}>
          <MenuItem value="" sx={{ minHeight: 48 }}>Aucune enseigne connue</MenuItem>
          {enseignes.map((e) => <MenuItem key={e} value={e} sx={{ minHeight: 48 }}>{e}</MenuItem>)}
        </TextField>
      )}
      {famille === 'bar' && <FormControlLabel control={<Switch checked={complementaire} onChange={(e) => setComplementaire(e.target.checked)} />} label="Complémentaire : il nous amène des clients (bar de nuit, before chez nous)" sx={{ minHeight: 48, ml: 0 }} />}
      <TextField label="Adresse" value={adresse} onChange={(e) => setAdresse(e.target.value)} slotProps={{ htmlInput: { maxLength: 200 } }} />
      {(!c || c.source === 'saisie') && <TextField label="Distance du magasin (km)" value={km} onChange={(e) => setKm(e.target.value.replace(/[^\d,.]/g, ''))} slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 6 } }} />}
      <TextField label="CA annuel connu (€ HT)" value={caSaisi} onChange={(e) => setCaSaisi(e.target.value.replace(/[^\d]/g, ''))} slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 11 } }}
        helperText={estime ? `Sans saisie : ${libelleMontant(estime.montant)}, ${LIBELLES_NATURE[estime.nature].toLowerCase()} (${estime.detail})` : 'Celui du point de vente, jamais celui du groupe'} />
      {!complementaire && (
        <Box>
          <Typography sx={{ fontWeight: 600, mb: 0.5 }}>Menace, de 1 (faible) à 5 (forte)</Typography>
          {CRITERES.map((k) => k.cle === 'prix' && indice ? (
            <Box key={k.cle} sx={{ py: 0.75 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{k.libelle}</Typography>
              <Typography variant="body2">{`Note ${noteDepuisEcart(indice.ecart)}, d’après les relevés : ${libelleEcart(indice.ecart)} en moyenne face à V and B sur ${indice.produits} produit${indice.produits > 1 ? 's' : ''}`}</Typography>
            </Box>
          ) : (
            <Box key={k.cle} sx={{ py: 0.75 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{k.libelle}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>{k.question}</Typography>
              <ToggleButtonGroup exclusive size="small" value={notes[k.cle] ?? null} onChange={(_, v: number | null) => setNotes((n) => { const x = { ...n }; if (v) x[k.cle] = v; else delete x[k.cle]; return x })} aria-label={k.libelle}>
                {[1, 2, 3, 4, 5].map((v) => <ToggleButton key={v} value={v} aria-label={`${k.libelle} ${v}`} sx={{ minWidth: 48, minHeight: 48 }}>{v}</ToggleButton>)}
              </ToggleButtonGroup>
            </Box>
          ))}
          <Typography variant="body2" color="text.secondary">La proximité compte aussi, d’après la distance.</Typography>
        </Box>
      )}
      <TextField label="Remarque" value={remarque} onChange={(e) => setRemarque(e.target.value)} multiline minRows={2} slotProps={{ htmlInput: { maxLength: 500 } }} />
    </Fenetre>
  )
}

// ── Relevés de prix (Joseph, 10/12/2026) ────────────────────────────
// Synthèse produit × concurrent : dernier prix relevé, écart avec V and B, le moins cher en évidence, relevés anciens grisés
interface LigneProduit { cle: string; libelle: string; vandb: number | null; cases: Map<string, Releve> }
function lignesProduits(analyse: Analyse, reperes: Reperes, cs: Concurrent[]): LigneProduit[] {
  const m = new Map<string, LigneProduit>()
  for (const p of panierParUnivers(reperes.panier).flatMap((g) => g.produits)) m.set(p.id, { cle: p.id, libelle: p.libelle, vandb: null, cases: new Map() })
  const libres: LigneProduit[] = []
  for (const c of cs) for (const r of derniersReleves(c)) {
    const k = cleProduit(r)
    let l = m.get(k)
    if (!l) { l = { cle: k, libelle: r.produit, vandb: null, cases: new Map() }; m.set(k, l); libres.push(l) }
    l.cases.set(c.id, r)
  }
  const l = [...m.values()].filter((x) => x.cases.size)
  for (const x of l) x.vandb = dernierPrixVandB(analyse, x.cle)
  const ordre = (x: LigneProduit) => (libres.includes(x) ? 1 : 0)
  return l.sort((a, b) => ordre(a) - ordre(b) || (ordre(a) ? a.libelle.localeCompare(b.libelle, 'fr') : 0))
}
function PrixReleve({ r, jour, moinsCher }: { r: Releve; jour: string; moinsCher: boolean }) {
  const vieux = aRefaire(r, jour), e = ecartReleve(r)
  return (
    <Box component="span" sx={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', color: vieux ? 'text.secondary' : 'text.primary' }}>
      <span style={{ fontWeight: moinsCher ? 700 : 600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{libellePrix(r.prix)}</span>
      <Typography component="span" variant="body2" sx={{ whiteSpace: 'nowrap', color: vieux || e === null ? 'text.secondary' : tonEcart(e) === 'rouge' ? 'error.main' : tonEcart(e) === 'orange' ? 'warning.dark' : 'success.dark', fontWeight: 600 }}>
        {[e !== null ? libelleEcart(e) : '', r.promo ? 'promo' : '', vieux ? 'à refaire' : '', moinsCher ? 'le moins cher' : ''].filter(Boolean).join(' · ')}
      </Typography>
    </Box>
  )
}
function RelevesPrix({ analyse, reperes, jour, lecture, surPC, ouvrir }: { analyse: Analyse; reperes: Reperes; jour: string; lecture: boolean; surPC: boolean; ouvrir: (c: Concurrent | null, r: Releve | null) => void }) {
  const cs = ordreMenace(analyse.concurrents, jour).filter((c) => c.releves.length)
  const lignes = lignesProduits(analyse, reperes, cs)
  const anciens = cs.reduce((n, c) => n + derniersReleves(c).filter((r) => aRefaire(r, jour)).length, 0)
  const releves = new Set(lignes.map((l) => l.cle))
  const manquants = reperes.panier.filter((p) => !releves.has(p.id))
  // Le moins cher d'une ligne, parmi les prix à jour (hors promotions) et celui de V and B
  const moinsCher = (l: LigneProduit) => {
    const prix = [...l.cases.values()].filter((r) => !r.promo && !aRefaire(r, jour)).map((r) => r.prix)
    if (l.vandb !== null) prix.push(l.vandb)
    return prix.length > 1 ? Math.min(...prix) : null
  }
  const caseReleve = (c: Concurrent, l: LigneProduit, min: number | null) => {
    const r = l.cases.get(c.id)
    if (!r) return <Typography component="span" color="text.secondary">—</Typography>
    const contenu = <PrixReleve r={r} jour={jour} moinsCher={min !== null && !r.promo && !aRefaire(r, jour) && r.prix === min} />
    return lecture ? contenu : <Button onClick={() => ouvrir(c, r)} aria-label={`Relevé ${l.libelle} chez ${c.nom}`} sx={{ minHeight: 48, color: 'inherit', textTransform: 'none', px: 1 }}>{contenu}</Button>
  }
  const prixVandB = (l: LigneProduit, min: number | null) => (l.vandb === null ? <Typography component="span" color="text.secondary">—</Typography> : (
    <Box component="span" sx={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      <span style={{ fontWeight: 700, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{libellePrix(l.vandb)}</span>
      {min !== null && l.vandb === min && <Typography component="span" variant="body2" sx={{ color: 'success.dark', fontWeight: 600, whiteSpace: 'nowrap' }}>le moins cher</Typography>}
    </Box>
  ))
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 } }}>
      <Titre action={!lecture && analyse.concurrents.length > 0 && <Button variant="outlined" startIcon={<SellOutlined />} onClick={() => ouvrir(null, null)} sx={{ minHeight: 48 }}>Ajouter un relevé</Button>}>Relevés de prix</Titre>
      {!analyse.concurrents.length ? (
        <Typography color="text.secondary">Les relevés de prix se font chez les concurrents suivis : commence par en ajouter un.</Typography>
      ) : !lignes.length ? (
        <Typography color="text.secondary">Aucun relevé pour le moment. Relève en priorité les produits du panier de référence du réseau.</Typography>
      ) : (
        <>
          {anciens > 0 && <Box sx={{ mb: 1.5 }}><Pastille ton="orange">{`${anciens} relevé${anciens > 1 ? 's' : ''} de plus de 6 mois à refaire`}</Pastille></Box>}
          {surPC ? (
            <TableContainer>
              <Table size="small" aria-label="Relevés de prix">
                <TableHead><TableRow><TableCell>Produit</TableCell><TableCell align="right">V and B</TableCell>{cs.map((c) => <TableCell key={c.id} align="right">{c.nom}</TableCell>)}</TableRow></TableHead>
                <TableBody>
                  {lignes.map((l) => { const min = moinsCher(l); return (
                    <TableRow key={l.cle} hover>
                      <TableCell sx={{ fontWeight: 600 }}>{l.libelle}</TableCell>
                      <TableCell align="right">{prixVandB(l, min)}</TableCell>
                      {cs.map((c) => <TableCell key={c.id} align="right">{caseReleve(c, l, min)}</TableCell>)}
                    </TableRow>
                  ) })}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Box component="ul" aria-label="Relevés de prix" sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {lignes.map((l) => { const min = moinsCher(l); return (
                <Box component="li" key={l.cle} sx={{ py: 1, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Typography sx={{ fontWeight: 600, flex: 1 }}>{l.libelle}</Typography><Typography variant="body2" color="text.secondary">V and B</Typography>{prixVandB(l, min)}</Box>
                  {cs.filter((c) => l.cases.has(c.id)).map((c) => (
                    <Box key={c.id} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Typography variant="body2" sx={{ flex: 1, minWidth: 0 }}>{c.nom}</Typography>{caseReleve(c, l, min)}</Box>
                  ))}
                </Box>
              ) })}
            </Box>
          )}
          {manquants.length > 0 && <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>{`Panier de référence pas encore relevé : ${manquants.map((p) => p.libelle).join(', ')}.`}</Typography>}
        </>
      )}
    </Paper>
  )
}

const LIBRE = '__libre'
const montant = (v: string) => { const n = Number(v.replace(/\s/g, '').replace(',', '.')); return v.trim() && Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null }
const texteMontant = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))
function FenetreReleve({ ecrire: ecrireAnalyse, analyse, reperes, c, r, par, jour, m, onFermer }: { ecrire: Ecrire; analyse: Analyse; reperes: Reperes; c: Concurrent | null; r: Releve | null; par: string; jour: string; m: Magasin; onFermer: (msg?: string) => void }) {
  const [concurrent, setConcurrent] = useState(c?.id ?? (analyse.concurrents.length === 1 ? analyse.concurrents[0].id : ''))
  const [produit, setProduit] = useState(r ? (r.ref && reperes.panier.some((p) => p.id === r.ref) ? r.ref : LIBRE) : '')
  const [libre, setLibre] = useState(r && !(r.ref && reperes.panier.some((p) => p.id === r.ref)) ? r.produit : '')
  const [prix, setPrix] = useState(texteMontant(r?.prix ?? null))
  const [prixVandB, setPrixVandB] = useState(texteMontant(r?.prixVandB ?? null))
  const [le, setLe] = useState(r?.le ?? jour)
  const [promo, setPromo] = useState(!!r?.promo)
  const choisir = (v: string) => {
    setProduit(v)
    const ref = reperes.panier.find((x) => x.id === v)
    if (ref && !prixVandB.trim()) setPrixVandB(texteMontant(prixVandBPropose(analyse, ref)))
  }
  const libelle = produit === LIBRE ? libre.trim().slice(0, 120) : reperes.panier.find((p) => p.id === produit)?.libelle ?? ''
  const p = montant(prix), pv = montant(prixVandB)
  const e = p !== null && pv !== null ? ecartReleve({ prix: p, prixVandB: pv }) : null
  const valide = !!concurrent && !!libelle && p !== null && (!prixVandB.trim() || pv !== null) && /^\d{4}-\d{2}-\d{2}$/.test(le) && le <= jour
  const cible = analyse.concurrents.find((x) => x.id === concurrent)
  const ecrire = (releves: (x: Concurrent) => Releve[]) => ecrireAnalyse(m.nom, { ...analyse, concurrents: analyse.concurrents.map((x) => (x.id === concurrent ? { ...x, releves: releves(x) } : x)) })
  const enregistrer = async () => {
    const ligne: Releve = { id: r?.id ?? nouvelId(), ref: produit === LIBRE ? '' : produit, produit: libelle, prix: p!, prixVandB: pv, promo, le, par: r?.par || par }
    await ecrire((x) => (r ? x.releves.map((y) => (y.id === r.id ? ligne : y)) : [...x.releves, ligne]))
    return r ? 'Relevé enregistré.' : `Relevé ajouté chez ${cible?.nom ?? 'le concurrent'}.`
  }
  const supprimer = r ? async () => { await ecrire((x) => x.releves.filter((y) => y.id !== r.id)); return 'Relevé supprimé.' } : undefined
  return (
    <Fenetre titre={r ? `Relevé chez ${c?.nom ?? ''}` : 'Ajouter un relevé de prix'} ouvert onFermer={onFermer} valide={valide} enregistrer={enregistrer}
      supprimer={supprimer} libelleSuppression={r ? `Supprimer le relevé « ${r.produit} » du ${r.le.split('-').reverse().join('/')} ?` : undefined}>
      <TextField select label="Concurrent" value={concurrent} onChange={(x) => setConcurrent(x.target.value)} disabled={!!r} required>
        {ordreMenace(analyse.concurrents, jour).map((x) => <MenuItem key={x.id} value={x.id} sx={{ minHeight: 48 }}>{x.nom}</MenuItem>)}
      </TextField>
      <TextField select label="Produit" value={produit} onChange={(x) => choisir(x.target.value)} required>
        {panierParUnivers(reperes.panier).flatMap((g) => [
          <ListSubheader key={g.univers}>{g.libelle}</ListSubheader>,
          ...g.produits.map((x) => <MenuItem key={x.id} value={x.id} sx={{ minHeight: 48 }}>{x.libelle}</MenuItem>),
        ])}
        <MenuItem value={LIBRE} sx={{ minHeight: 48 }}>Autre produit</MenuItem>
      </TextField>
      {produit === LIBRE && <TextField label="Produit relevé (marque, format)" value={libre} onChange={(x) => setLibre(x.target.value)} required slotProps={{ htmlInput: { maxLength: 120 } }} />}
      <TextField label={`Prix chez ${cible?.nom ?? 'le concurrent'} (€ TTC)`} value={prix} onChange={(x) => setPrix(x.target.value.replace(/[^\d,.]/g, ''))} required slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 9 } }} />
      <TextField label="Prix V and B (€ TTC)" value={prixVandB} onChange={(x) => setPrixVandB(x.target.value.replace(/[^\d,.]/g, ''))} slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 9 } }}
        helperText={e !== null ? `Écart : ${libelleEcart(e)} ${e < 0 ? '(moins cher que nous)' : e > 0 ? '(plus cher que nous)' : '(même prix)'}` : 'Sans lui, le relevé ne compte pas dans la comparaison'} />
      <ChampDate label="Date du relevé" value={le} onChange={(x) => setLe(x.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: jour } }} />
      <FormControlLabel control={<Switch checked={promo} onChange={(x) => setPromo(x.target.checked)} />} label="Prix promotionnel : affiché, mais hors de l’écart moyen" sx={{ minHeight: 48, ml: 0 }} />
    </Fenetre>
  )
}

// ── Riposte : une tâche du magasin ──────────────────────────────────
function FenetreRiposte({ reseau, magasin, c, onFermer }: { reseau: Reseau; magasin: string; c: Concurrent; onFermer: (msg?: string) => void }) {
  const { profil } = useAuth()
  const [texte, setTexte] = useState('')
  const [porteur, setPorteur] = useState('')
  const [echeance, setEcheance] = useState('')
  const propre = texte.trim().replace(/\s+/g, ' ').slice(0, 900)
  const enregistrer = async () => {
    const action = `Riposte à ${c.nom} : ${propre}`
    if (profil?.role === 'franchise') await ajouterActionFranchise(magasin, action, porteur.trim(), echeance)
    else await enregistrerActionLibre(magasin, { action, porteur: porteur.trim(), echeance, creeLe: reseau.jour, ...(profil?.nom ? { auteur: profil.nom } : {}) })
    return 'Riposte ajoutée aux tâches du magasin.'
  }
  return (
    <Fenetre titre={`Riposte à ${c.nom}`} ouvert onFermer={onFermer} valide={!!propre && (!echeance || /^\d{4}-\d{2}-\d{2}$/.test(echeance))} enregistrer={enregistrer}>
      <TextField label="Action" value={texte} onChange={(e) => setTexte(e.target.value)} multiline minRows={2} autoFocus slotProps={{ htmlInput: { maxLength: 900 } }}
        placeholder={c.famille === 'bar' ? 'Soirée dégustation le même soir, offre « before »…' : 'Aligner le prix des 10 références communes, dégustation mensuelle…'} />
      <ChampPorteur reseau={reseau} magasin={magasin} valeur={porteur} changer={setPorteur} />
      <ChampDate label="Échéance" value={echeance} onChange={(e) => setEcheance(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
    </Fenetre>
  )
}

// ── Prix des enseignes dans le réseau (Joseph, 30/12/2026) ─────────
// Relevés faits chez une enseigne connue par tous les magasins, sans nom de magasin : médiane dans la région du magasin
// et en France, face au prix V and B relevé au magasin
function PrixEnseignes({ reseau, m, analyse, reperes, surPC }: { reseau: Reseau; m: Magasin; analyse: Analyse; reperes: Reperes; surPC: boolean }) {
  const [releves, setReleves] = useState<ReleveEnseigne[] | null>(null)
  useEffect(() => { let actif = true; void chargerRelevesEnseignes().then((l) => { if (actif) setReleves(l) }); return () => { actif = false } }, [])
  const suivies = useMemo(() => analyse.concurrents.map((c) => c.enseigne).filter(Boolean), [analyse])
  const enseignes = useMemo(() => enseignesRelevees(releves ?? [], suivies), [releves, suivies])
  const [choix, setChoix] = useState('')
  const enseigne = enseignes.some((e) => e.nom === choix) ? choix : enseignes[0]?.nom ?? ''
  const region = regionDe(m.departement)
  const lignes = enseigne && releves ? prixEnseigne(releves, enseigne, region, reseau.jour, reperes, analyse) : []
  const mesure = (x: { mediane: number; n: number } | null) => (!x ? <Typography component="span" color="text.secondary">—</Typography> : (
    <Box component="span" sx={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      <span style={{ fontWeight: 600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{libellePrix(x.mediane)}</span>
      <Typography component="span" variant="body2" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{`${x.n} relevé${x.n > 1 ? 's' : ''}`}</Typography>
    </Box>
  ))
  // Écart du prix de référence (région, sinon France) avec V and B : négatif = l'enseigne est moins chère que nous
  const ecart = (l: { region: { mediane: number } | null; france: { mediane: number }; vandb: number | null }) => {
    if (!l.vandb) return <Typography component="span" color="text.secondary">—</Typography>
    const e = (((l.region ?? l.france).mediane - l.vandb) / l.vandb) * 100
    return <Pastille ton={tonEcart(e)}>{libelleEcart(e)}</Pastille>
  }
  if (releves === null) return null
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 } }} component="section" aria-label="Prix des enseignes dans le réseau">
      <Titre>Prix des enseignes dans le réseau</Titre>
      {!enseignes.length ? (
        <Typography color="text.secondary">Aucun relevé de prix chez une enseigne connue pour le moment, ni ici ni ailleurs dans le réseau. Chaque relevé fait chez une enseigne (Nicolas, Cavavin, My Beers…) profite à tous les magasins.</Typography>
      ) : (
        <>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }} role="group" aria-label="Enseignes relevées">
            {enseignes.map((e) => <Button key={e.nom} variant={e.nom === enseigne ? 'contained' : 'outlined'} onClick={() => setChoix(e.nom)} sx={{ minHeight: 48, borderRadius: 999 }}>{`${e.nom} · ${e.n}`}</Button>)}
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{`Prix médians TTC des 6 derniers mois, hors promotions${region ? ` : ${region} et France entière` : ' : France entière'}.`}</Typography>
          {!lignes.length ? (
            <Typography color="text.secondary">{`Les relevés chez ${enseigne} ont plus de 6 mois ou sont des promotions : à refaire.`}</Typography>
          ) : surPC ? (
            <TableContainer>
              <Table size="small" aria-label={`Prix ${enseigne} dans le réseau`}>
                <TableHead><TableRow><TableCell>Produit</TableCell><TableCell align="right">V and B</TableCell>{region && <TableCell align="right">{region}</TableCell>}<TableCell align="right">France</TableCell><TableCell>Face à V and B</TableCell></TableRow></TableHead>
                <TableBody>
                  {lignes.map((l) => (
                    <TableRow key={l.cle} hover>
                      <TableCell sx={{ fontWeight: 600 }}>{l.libelle}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{l.vandb !== null ? libellePrix(l.vandb) : <Typography component="span" color="text.secondary">—</Typography>}</TableCell>
                      {region && <TableCell align="right">{mesure(l.region)}</TableCell>}
                      <TableCell align="right">{mesure(l.france)}</TableCell>
                      <TableCell>{ecart(l)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Box component="ul" aria-label={`Prix ${enseigne} dans le réseau`} sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {lignes.map((l) => (
                <Box component="li" key={l.cle} sx={{ py: 1, borderBottom: '1px solid', borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Typography sx={{ fontWeight: 600, flex: 1 }}>{l.libelle}</Typography>{ecart(l)}</Box>
                  <Typography variant="body2" color="text.secondary">
                    {[l.vandb !== null ? `V and B ${libellePrix(l.vandb)}` : '', region && l.region ? `${region} ${libellePrix(l.region.mediane)} (${l.region.n})` : '', `France ${libellePrix(l.france.mediane)} (${l.france.n})`].filter(Boolean).join(' · ')}
                  </Typography>
                </Box>
              ))}
            </Box>
          )}
        </>
      )}
    </Paper>
  )
}
