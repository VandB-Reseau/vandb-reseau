import { useState } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import AddOutlined from '@mui/icons-material/AddOutlined'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import StoreMallDirectoryOutlined from '@mui/icons-material/StoreMallDirectoryOutlined'
import TuneOutlined from '@mui/icons-material/TuneOutlined'
import SellOutlined from '@mui/icons-material/SellOutlined'
import { PageHeader } from '../components/PageHeader'
import { AvecReseau } from '../components/EtatDonnees'
import { EmptyState } from '../components/EmptyState'
import { Onglets } from '../components/Onglets'
import { Pastille } from '../components/Social'
import { Fenetre } from '../components/EditionEquipe'
import { useMessageAnnulable } from '../components/Annulable'
import { useAuth } from '../auth/AuthContext'
import { useDroits } from '../auth/Droits'
import { enregistrerReperesConcurrence } from '../data/chargement'
import {
  FAMILLES, REPERES_DEFAUT, ecartsParEnseigne, enseigneDefautDe, expositions, libelleDistance, libelleEcart, libelleFamille, libelleMontant, presences,
  produitsPlusChers, tonEcart, type Enseigne, type Famille, type ProduitPanier, type Reperes,
} from '../data/concurrence'
import type { Reseau } from '../data/modele'
import { lienFiche } from '../lib/format'

// Concurrence du réseau (Joseph, 08/12/2026, proposition 7) : les magasins les plus exposés, les enseignes concurrentes
// qu'on retrouve le plus souvent, et les repères qui servent aux estimations de CA (réglés par le Directeur).
type Vue = 'magasins' | 'enseignes' | 'prix' | 'reperes'

export function PageConcurrence() {
  return <AvecReseau>{(reseau) => <Contenu reseau={reseau} />}</AvecReseau>
}

function Contenu({ reseau }: { reseau: Reseau }) {
  const [params, setParams] = useSearchParams()
  const v = params.get('vue')
  const vue: Vue = v === 'enseignes' || v === 'prix' || v === 'reperes' ? v : 'magasins'
  const noms = reseau.magasins.map((m) => m.nom)
  const reperes = reseau.reperesConcurrence ?? REPERES_DEFAUT
  const expo = expositions(reseau.concurrence, noms, reperes, reseau.jour)
  return (
    <Box>
      <PageHeader titre="Concurrence" sousTitre={`${expo.length} magasin${expo.length > 1 ? 's' : ''} avec des concurrents suivis`} />
      <Onglets valeur={vue} onChange={(x) => setParams(x === 'magasins' ? {} : { vue: x }, { replace: true })} libelle="Concurrence" rubriques={[
        { vue: 'magasins', libelle: 'Magasins exposés', court: 'Magasins', icone: <StorefrontOutlined /> },
        { vue: 'enseignes', libelle: 'Enseignes', icone: <StoreMallDirectoryOutlined /> },
        { vue: 'prix', libelle: 'Prix', icone: <SellOutlined /> },
        { vue: 'reperes', libelle: 'Repères', icone: <TuneOutlined /> },
      ]} />
      <Box sx={{ mt: 2 }}>
        {vue === 'magasins' && <Magasins reseau={reseau} />}
        {vue === 'enseignes' && <Enseignes reseau={reseau} />}
        {vue === 'prix' && <Prix reseau={reseau} />}
        {vue === 'reperes' && <ReperesReseau reperes={reperes} />}
      </Box>
    </Box>
  )
}

const lienConcurrence = (nom: string) => `${lienFiche(nom)}?vue=concurrence`

function Magasins({ reseau }: { reseau: Reseau }) {
  const reperes = reseau.reperesConcurrence ?? REPERES_DEFAUT
  const l = expositions(reseau.concurrence, reseau.magasins.map((m) => m.nom), reperes, reseau.jour)
  if (!l.length) return <EmptyState icone={<StorefrontOutlined />} titre="Aucun concurrent suivi" texte="Les concurrents se repèrent et se notent dans l’onglet Concurrence de chaque fiche magasin." />
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Magasins exposés">
        <TableHead><TableRow><TableCell>Magasin</TableCell><TableCell align="right">Concurrents suivis</TableCell><TableCell>Menaces fortes</TableCell><TableCell align="right">Le plus proche</TableCell><TableCell align="right">CA cumulé des concurrents</TableCell></TableRow></TableHead>
        <TableBody>
          {l.map((e) => (
            <TableRow key={e.magasin} hover>
              <TableCell><Link component={RouterLink} to={lienConcurrence(e.magasin)} sx={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', minHeight: 48 }}>{e.magasin}</Link></TableCell>
              <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{e.suivis}</TableCell>
              <TableCell>{e.fortes ? <Pastille ton="rouge">{`${e.fortes} forte${e.fortes > 1 ? 's' : ''}`}</Pastille> : <Pastille ton="gris">Aucune</Pastille>}</TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{libelleDistance(e.plusProche) || '—'}</TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{e.caConcurrent ? libelleMontant(e.caConcurrent) : '—'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

function Enseignes({ reseau }: { reseau: Reseau }) {
  const l = presences(reseau.concurrence, reseau.magasins.map((m) => m.nom))
  if (!l.length) return <EmptyState icone={<StoreMallDirectoryOutlined />} titre="Aucune enseigne repérée" texte="Les caves en réseau et les chaînes de bars apparaissent ici dès qu’un magasin les suit." />
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Enseignes concurrentes">
        <TableHead><TableRow><TableCell>Enseigne</TableCell><TableCell>Famille</TableCell><TableCell align="right">Magasins concernés</TableCell><TableCell>Magasins</TableCell></TableRow></TableHead>
        <TableBody>
          {l.map((p) => (
            <TableRow key={p.nom} hover>
              <TableCell sx={{ fontWeight: 600 }}>{p.nom}</TableCell>
              <TableCell><Pastille ton="type">{libelleFamille(p.famille)}</Pastille></TableCell>
              <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{p.magasins.length}</TableCell>
              <TableCell>{p.magasins.map((m, i) => <span key={m}>{i > 0 && ', '}<Link component={RouterLink} to={lienConcurrence(m)}>{m}</Link></span>)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

// Prix (Joseph, 10/12/2026) : écart moyen par enseigne et produits du panier où V and B est le plus souvent plus cher, sur les
// relevés de moins de 6 mois, hors promotions
const Ecart = ({ e }: { e: number }) => <Pastille ton={tonEcart(e)}>{libelleEcart(e)}</Pastille>
function Prix({ reseau }: { reseau: Reseau }) {
  const noms = reseau.magasins.map((m) => m.nom)
  const reperes = reseau.reperesConcurrence ?? REPERES_DEFAUT
  const enseignes = ecartsParEnseigne(reseau.concurrence, noms, reseau.jour)
  const produits = produitsPlusChers(reseau.concurrence, noms, reperes.panier, reseau.jour)
  if (!enseignes.length) return <EmptyState icone={<SellOutlined />} titre="Aucun relevé de prix" texte="Les relevés se saisissent dans l’onglet Concurrence de chaque fiche magasin, de préférence sur les produits du panier de référence." />
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
      <TableContainer component={Paper} variant="outlined">
        <Typography component="h2" variant="h6" sx={{ fontWeight: 700, px: 2, pt: 2, pb: 1 }}>Écart de prix par enseigne</Typography>
        <Table size="small" aria-label="Écart de prix par enseigne">
          <TableHead><TableRow><TableCell>Enseigne</TableCell><TableCell>Écart face à V and B</TableCell><TableCell align="right">Produits relevés</TableCell><TableCell>Magasins</TableCell></TableRow></TableHead>
          <TableBody>
            {enseignes.map((e) => (
              <TableRow key={e.nom} hover>
                <TableCell><Typography sx={{ fontWeight: 600 }}>{e.nom}</Typography><Typography variant="body2" color="text.secondary">{libelleFamille(e.famille)}</Typography></TableCell>
                <TableCell><Ecart e={e.ecart} /></TableCell>
                <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{e.releves}</TableCell>
                <TableCell>{e.magasins.map((m, i) => <span key={m}>{i > 0 && ', '}<Link component={RouterLink} to={lienConcurrence(m)}>{m}</Link></span>)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <TableContainer component={Paper} variant="outlined">
        <Typography component="h2" variant="h6" sx={{ fontWeight: 700, px: 2, pt: 2, pb: 1 }}>Produits du panier où nous sommes plus chers</Typography>
        {!produits.length ? <Typography color="text.secondary" sx={{ px: 2, pb: 2 }}>Aucun produit du panier de référence relevé pour le moment.</Typography> : (
          <Table size="small" aria-label="Produits du panier">
            <TableHead><TableRow><TableCell>Produit</TableCell><TableCell align="right">Concurrent moins cher</TableCell><TableCell>Écart moyen</TableCell></TableRow></TableHead>
            <TableBody>
              {produits.map((p) => (
                <TableRow key={p.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{p.libelle}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{`${p.plusCher} relevé${p.plusCher > 1 ? 's' : ''} sur ${p.releves}`}</TableCell>
                  <TableCell><Ecart e={p.ecart} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableContainer>
    </Box>
  )
}

// Repères : visibles de toute l'équipe, modifiés par le Directeur
function ReperesReseau({ reperes }: { reperes: Reperes }) {
  const { profil } = useAuth()
  const { referentiels } = useDroits()
  const peut = profil?.role === 'directeur' && referentiels
  const [edition, setEdition] = useState(false)
  const [panier, setPanier] = useState(false)
  const { signaler, bandeau } = useMessageAnnulable()
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
      <Paper variant="outlined" sx={{ p: 2.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Typography component="h2" variant="h6" sx={{ fontWeight: 700, mr: 'auto' }}>CA moyen par salarié</Typography>
          {peut && <Button onClick={() => setEdition(true)} sx={{ minHeight: 48 }}>Modifier</Button>}
        </Box>
        <Table size="small" aria-label="CA moyen par salarié">
          <TableBody>{FAMILLES.map((f) => <TableRow key={f.cle}><TableCell>{f.libelle}</TableCell><TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{`${libelleMontant(reperes.caParSalarie[f.cle])} HT`}</TableCell></TableRow>)}</TableBody>
        </Table>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Typography component="h2" variant="h6" sx={{ fontWeight: 700, mr: 'auto' }}>Enseignes</Typography>
          {peut && <Button onClick={() => setEdition(true)} sx={{ minHeight: 48 }}>Modifier</Button>}
        </Box>
        <Table size="small" aria-label="Enseignes du réseau">
          <TableHead><TableRow><TableCell>Enseigne</TableCell><TableCell>Famille</TableCell><TableCell align="right">CA moyen d’une boutique</TableCell></TableRow></TableHead>
          <TableBody>{reperes.enseignes.map((e) => <TableRow key={e.nom}><TableCell>{e.nom}{e.caMoyen ? <Typography variant="body2" color="text.secondary">{e.source || 'Réglé par le Directeur'}</Typography> : null}</TableCell><TableCell>{libelleFamille(e.famille)}</TableCell><TableCell align="right">{e.caMoyen ? `${libelleMontant(e.caMoyen)} HT` : <Typography component="span" variant="body2" color="text.secondary">À renseigner</Typography>}</TableCell></TableRow>)}</TableBody>
        </Table>
      </Paper>
      <Paper variant="outlined" sx={{ p: 2.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Typography component="h2" variant="h6" sx={{ fontWeight: 700, mr: 'auto' }}>Panier de référence</Typography>
          {peut && <Button onClick={() => setPanier(true)} sx={{ minHeight: 48 }}>Modifier</Button>}
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Les produits à relever chez les concurrents de tous les magasins.</Typography>
        {!reperes.panier.length ? <Typography color="text.secondary">Aucun produit dans le panier.</Typography> : (
          <Box component="ol" aria-label="Panier de référence" sx={{ m: 0, pl: 3 }}>{reperes.panier.map((p) => <li key={p.id}><Typography>{p.libelle}</Typography></li>)}</Box>
        )}
      </Paper>
      {edition && <FenetreReperes reperes={reperes} onFermer={(msg) => { setEdition(false); if (msg) signaler(msg) }} />}
      {panier && <FenetrePanier reperes={reperes} onFermer={(msg) => { setPanier(false); if (msg) signaler(msg) }} />}
      {bandeau}
    </Box>
  )
}

function FenetreReperes({ reperes, onFermer }: { reperes: Reperes; onFermer: (msg?: string) => void }) {
  const [ratios, setRatios] = useState<Record<Famille, string>>(() => Object.fromEntries(FAMILLES.map((f) => [f.cle, String(reperes.caParSalarie[f.cle])])) as Record<Famille, string>)
  type Ligne = { nom: string; famille: Famille; caMoyen: string; source: string }
  const [enseignes, setEnseignes] = useState<Ligne[]>(() => reperes.enseignes.map((e) => ({ nom: e.nom, famille: e.famille, caMoyen: e.caMoyen ? String(e.caMoyen) : '', source: e.source ?? '' })))
  // Une enseigne proposée par défaut et retirée ici ne revient pas à la prochaine mise à jour de la liste
  const [retirees, setRetirees] = useState<string[]>(() => reperes.retirees ?? [])
  const entier = (v: string) => (v.trim() && Number(v) > 0 ? Math.round(Number(v)) : null)
  const valide = FAMILLES.every((f) => entier(ratios[f.cle]) !== null)
  const enregistrer = async () => {
    const vus = new Set<string>()
    const liste: Enseigne[] = enseignes.map((e) => ({ nom: e.nom.trim().slice(0, 80), famille: e.famille, caMoyen: entier(e.caMoyen), ...(e.source && entier(e.caMoyen) ? { source: e.source } : {}) }))
      .filter((e) => e.nom && !vus.has(e.nom.toLowerCase()) && (vus.add(e.nom.toLowerCase()), true))
    const gardees = new Set(liste.map((e) => (enseigneDefautDe(e.nom)?.nom ?? e.nom).toLowerCase()))
    await enregistrerReperesConcurrence({
      caParSalarie: Object.fromEntries(FAMILLES.map((f) => [f.cle, entier(ratios[f.cle])!])) as Record<Famille, number>, enseignes: liste,
      retirees: [...new Set(retirees)].filter((n) => !gardees.has(n.toLowerCase())), panier: reperes.panier,
    })
    return 'Repères enregistrés.'
  }
  // Un CA corrigé à la main n'a plus la source du chiffre proposé
  const changer = (i: number, x: Partial<Ligne>) => setEnseignes((l) => l.map((e, j) => (j === i ? { ...e, ...x, ...('caMoyen' in x ? { source: '' } : {}) } : e)))
  const retirer = (i: number) => {
    const d = enseigneDefautDe(enseignes[i].nom)
    if (d) setRetirees((r) => [...r, d.nom])
    setEnseignes((l) => l.filter((_, j) => j !== i))
  }
  return (
    <Fenetre titre="Repères de la concurrence" ouvert onFermer={onFermer} valide={valide} enregistrer={enregistrer} large>
      <Typography sx={{ fontWeight: 600 }}>CA moyen par salarié (€ HT)</Typography>
      {FAMILLES.map((f) => <TextField key={f.cle} label={f.libelle} value={ratios[f.cle]} onChange={(e) => setRatios((r) => ({ ...r, [f.cle]: e.target.value.replace(/[^\d]/g, '') }))} slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 8 } }} />)}
      <Typography sx={{ fontWeight: 600, mt: 1 }}>Enseignes</Typography>
      {enseignes.map((e, i) => (
        <Box key={i} sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField label="Enseigne" value={e.nom} onChange={(x) => changer(i, { nom: x.target.value })} sx={{ flex: '2 1 160px' }} slotProps={{ htmlInput: { maxLength: 80 } }} />
          <TextField select label="Famille" value={e.famille} onChange={(x) => changer(i, { famille: x.target.value as Famille })} sx={{ flex: '1 1 140px' }}>
            {FAMILLES.filter((f) => f.cle === 'reseau' || f.cle === 'bar').map((f) => <MenuItem key={f.cle} value={f.cle} sx={{ minHeight: 48 }}>{f.libelle}</MenuItem>)}
          </TextField>
          <TextField label="CA moyen d’une boutique (€ HT)" helperText={e.source || undefined} value={e.caMoyen} onChange={(x) => changer(i, { caMoyen: x.target.value.replace(/[^\d]/g, '') })} sx={{ flex: '1 1 160px' }} slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 10 } }} />
          <IconButton onClick={() => retirer(i)} aria-label={`Retirer ${e.nom || 'cette enseigne'}`} sx={{ width: 48, height: 48 }}><DeleteOutlined /></IconButton>
        </Box>
      ))}
      <Button startIcon={<AddOutlined />} onClick={() => setEnseignes((l) => [...l, { nom: '', famille: 'reseau', caMoyen: '', source: '' }])} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>Ajouter une enseigne</Button>
    </Fenetre>
  )
}

// Panier de référence : 10 à 15 produits phares, dont le libellé précise la marque et le format suivis
function FenetrePanier({ reperes, onFermer }: { reperes: Reperes; onFermer: (msg?: string) => void }) {
  const [l, setL] = useState<ProduitPanier[]>(() => reperes.panier.map((p) => ({ ...p })))
  const enregistrer = async () => {
    const panier = l.map((p) => ({ id: p.id, libelle: p.libelle.trim().slice(0, 120) })).filter((p) => p.libelle)
    await enregistrerReperesConcurrence({ ...reperes, panier })
    return 'Panier de référence enregistré.'
  }
  return (
    <Fenetre titre="Panier de référence" ouvert onFermer={onFermer} valide enregistrer={enregistrer}>
      {l.map((p, i) => (
        <Box key={p.id} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <TextField label={`Produit ${i + 1}`} value={p.libelle} onChange={(x) => setL((a) => a.map((y, j) => (j === i ? { ...y, libelle: x.target.value } : y)))} sx={{ flex: 1 }} slotProps={{ htmlInput: { maxLength: 120 } }} />
          <IconButton onClick={() => setL((a) => a.filter((_, j) => j !== i))} aria-label={`Retirer ${p.libelle || 'ce produit'}`} sx={{ width: 48, height: 48 }}><DeleteOutlined /></IconButton>
        </Box>
      ))}
      <Button startIcon={<AddOutlined />} onClick={() => setL((a) => [...a, { id: `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, libelle: '' }])} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>Ajouter un produit</Button>
    </Fenetre>
  )
}
