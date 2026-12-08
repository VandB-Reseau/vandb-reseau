import { useEffect, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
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
import { enregistrerActionLibre, enregistrerConcurrence } from '../data/chargement'
import {
  CRITERES, FAMILLES, LIBELLES_NATURE, NIVEAUX, RAYONS, REPERES_DEFAUT, analyseVide, caConcurrent, chercherConcurrents, concurrentDepuis,
  libelleDistance, libelleFamille, libelleMontant, niveau, nouvelId, ordreMenace,
  type AnalyseConcurrence as Analyse, type Concurrent, type Critere, type Famille, type Repere,
} from '../data/concurrence'
import { TRANCHES } from '../data/marcheExterieur'
import type { Magasin, Reseau } from '../data/modele'

// Analyse de la concurrence d'un magasin (Joseph, 08/12/2026) : concurrents suivis (grande distribution, caves
// indépendantes, caves en réseau, bars), distance, CA marqué selon son origine, menace notée, riposte en tâche du magasin.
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
const Menace = ({ c }: { c: Concurrent }) => { const n = NIVEAUX[niveau(c)]; return <Pastille ton={n.ton}>{n.libelle}</Pastille> }

export function AnalyseConcurrence({ reseau, m }: { reseau: Reseau; m: Magasin }) {
  const { profil } = useAuth()
  const { apercu } = useApercu()
  const { recharger } = useReseau()
  const lecture = !!apercu || profil?.role === 'direction' || profil?.role === 'franchise'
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
    try { await enregistrerConcurrence(m.nom, a); signaler(message); void recharger() } catch { setAnalyse(avant); signaler('La liste n’a pas pu être enregistrée. Vérifie ta connexion et réessaie.') }
  }
  const suivis = ordreMenace(analyse.concurrents)
  const reperes = reseau.reperesConcurrence ?? REPERES_DEFAUT
  const fortes = suivis.filter((c) => niveau(c) === 'forte').length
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
              <TableHead><TableRow><TableCell>Concurrent</TableCell><TableCell>Famille</TableCell><TableCell align="right">Distance</TableCell><TableCell align="right">CA annuel</TableCell><TableCell>Menace</TableCell><TableCell /></TableRow></TableHead>
              <TableBody>
                {suivis.map((c) => (
                  <TableRow key={c.id} hover>
                    <TableCell><Typography sx={{ fontWeight: 600 }}>{c.nom}</Typography><Typography variant="body2" color="text.secondary">{[c.activite, c.adresse].filter(Boolean).join(' · ')}</Typography>{c.remarque && <Typography variant="body2">« {c.remarque} »</Typography>}</TableCell>
                    <TableCell><Pastille ton="type">{c.enseigne ? `${libelleFamille(c.famille)} · ${c.enseigne}` : libelleFamille(c.famille)}</Pastille></TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{libelleDistance(c.distance) || '—'}</TableCell>
                    <TableCell align="right"><CA c={c} reseau={reseau} /></TableCell>
                    <TableCell><Menace c={c} /></TableCell>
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
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mt: 0.5, flexWrap: 'wrap' }}><Menace c={c} /><CA c={c} reseau={reseau} /></Box>
                </Box>
                {!lecture && <IconButton onClick={() => setRiposte(c)} aria-label={`Riposte à ${c.nom}`} sx={{ width: 48, height: 48 }}><FlagOutlined /></IconButton>}
                {!lecture && <IconButton onClick={() => setEdition(c)} aria-label={`Modifier ${c.nom}`} sx={{ width: 48, height: 48 }}><EditOutlined /></IconButton>}
              </Box>
            ))}
          </Box>
        )}
      </Paper>

      {!lecture && <Reperage m={m} analyse={analyse} reperes={reperes} enregistrer={enregistrer} par={profil?.nom ?? ''} le={reseau.jour} />}

      {edition !== undefined && <FenetreConcurrent reseau={reseau} analyse={analyse} c={edition} par={profil?.nom ?? ''} le={reseau.jour} m={m} onFermer={(msg) => { setEdition(undefined); if (msg) signaler(msg) }} />}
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
function FenetreConcurrent({ reseau, analyse, c, par, le, m, onFermer }: { reseau: Reseau; analyse: Analyse; c: Concurrent | null; par: string; le: string; m: Magasin; onFermer: (msg?: string) => void }) {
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
    const base: Concurrent = c ?? { id: nouvelId(), nom: '', famille, enseigne: '', activite: '', adresse: '', distance: null, siren: '', source: 'saisie', tranche: '', caPublie: null, caSaisi: null, complementaire: false, notes: {}, remarque: '', par, le }
    const ligne: Concurrent = {
      ...base, nom: nom.trim().slice(0, 160), famille, enseigne: famille === 'reseau' || famille === 'bar' ? enseigne : '', adresse: adresse.trim().slice(0, 200),
      distance: base.source === 'annuaire' ? base.distance : distanceSaisie === null ? null : Math.round(distanceSaisie * 1000),
      caSaisi: entier(caSaisi), complementaire: famille === 'bar' && complementaire, notes, remarque: remarque.trim().slice(0, 500),
    }
    await enregistrerConcurrence(m.nom, { ...analyse, concurrents: c ? analyse.concurrents.map((x) => (x.id === c.id ? ligne : x)) : [...analyse.concurrents, ligne] })
    return c ? 'Concurrent enregistré.' : 'Concurrent ajouté.'
  }
  const retirer = c ? async () => { await enregistrerConcurrence(m.nom, { ...analyse, concurrents: analyse.concurrents.filter((x) => x.id !== c.id) }); return `${c.nom} n’est plus suivi.` } : undefined
  const estime = c ? caConcurrent({ ...c, caSaisi: null }, reperes) : null
  return (
    <Fenetre titre={c ? c.nom : 'Ajouter un concurrent'} ouvert onFermer={onFermer} valide={valide} enregistrer={enregistrer}
      supprimer={retirer} libelleSuppression={c ? `Ne plus suivre « ${c.nom} » ? Ses notes partent avec.` : undefined}>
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
          {CRITERES.map((k) => (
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

// ── Riposte : une tâche du magasin ──────────────────────────────────
function FenetreRiposte({ reseau, magasin, c, onFermer }: { reseau: Reseau; magasin: string; c: Concurrent; onFermer: (msg?: string) => void }) {
  const { profil } = useAuth()
  const [texte, setTexte] = useState('')
  const [porteur, setPorteur] = useState('')
  const [echeance, setEcheance] = useState('')
  const propre = texte.trim().replace(/\s+/g, ' ').slice(0, 900)
  const enregistrer = async () => {
    await enregistrerActionLibre(magasin, { action: `Riposte à ${c.nom} : ${propre}`, porteur: porteur.trim(), echeance, creeLe: reseau.jour, ...(profil?.nom ? { auteur: profil.nom } : {}) })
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
