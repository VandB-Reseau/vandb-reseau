import { useMemo } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import PlaceOutlined from '@mui/icons-material/PlaceOutlined'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import StoreMallDirectoryOutlined from '@mui/icons-material/StoreMallDirectoryOutlined'
import SellOutlined from '@mui/icons-material/SellOutlined'
import { PageHeader } from '../components/PageHeader'
import { AvecReseau } from '../components/EtatDonnees'
import { EmptyState } from '../components/EmptyState'
import { Onglets } from '../components/Onglets'
import { Pastille } from '../components/Social'
import { AnalyseConcurrence } from '../components/AnalyseConcurrence'
import { useAuth } from '../auth/AuthContext'
import { useDroits } from '../auth/Droits'
import {
  REPERES_DEFAUT, ecartsParEnseigne, expositions, libelleDistance, libelleEcart, libelleFamille, libelleMontant, libellePrix, panierParUnivers, presences,
  suiviPanier, tonEcart,
} from '../data/concurrence'
import type { Reseau } from '../data/modele'
import { dateCourte, lienFiche } from '../lib/format'

// Concurrence du réseau (Joseph, 08/12/2026, proposition 7) : les magasins les plus exposés, les enseignes concurrentes
// qu'on retrouve le plus souvent et les prix. Les repères (CA par salarié, CA moyen des enseignes, panier de référence) se
// règlent dans Paramètres › Réglages › Concurrence depuis le 11/12/2026 : l'ancien onglet « Repères » renvoie aux magasins.
// Un magasin (Joseph, 30/12/2026) : comme la Prospection, on choisit le magasin et on tient son analyse sur place
// (concurrents, notes, relevés de prix) ; c'est la même analyse que l'onglet Concurrence de la fiche magasin.
type Vue = 'magasin' | 'magasins' | 'enseignes' | 'prix'
const CLE_MAGASIN = 'vandb-concurrence-magasin'
const lireDernier = () => { try { return localStorage.getItem(CLE_MAGASIN) } catch { return null } }
const ecrireDernier = (nom: string) => { try { localStorage.setItem(CLE_MAGASIN, nom) } catch { /* stockage indisponible */ } }
const bouton = { sx: { width: 48, height: 48 } }

export function PageConcurrence() {
  return <AvecReseau>{(reseau) => <Contenu reseau={reseau} />}</AvecReseau>
}

function Contenu({ reseau }: { reseau: Reseau }) {
  const [params, setParams] = useSearchParams()
  const v = params.get('vue')
  const vue: Vue = v === 'magasins' || v === 'enseignes' || v === 'prix' ? v : 'magasin'
  const noms = reseau.magasins.map((m) => m.nom)
  const reperes = reseau.reperesConcurrence ?? REPERES_DEFAUT
  const expo = expositions(reseau.concurrence, noms, reperes, reseau.jour)
  return (
    <Box>
      <PageHeader titre="Concurrence" sousTitre={`${expo.length} magasin${expo.length > 1 ? 's' : ''} avec des concurrents suivis`} />
      <Onglets valeur={vue} onChange={(x) => setParams((p) => { const n = new URLSearchParams(); const mg = p.get('magasin'); if (x === 'magasin' && mg) n.set('magasin', mg); if (x !== 'magasin') n.set('vue', x); return n }, { replace: true })} libelle="Concurrence" rubriques={[
        { vue: 'magasin', libelle: 'Un magasin', court: 'Magasin', icone: <PlaceOutlined /> },
        { vue: 'magasins', libelle: 'Magasins exposés', court: 'Magasins', icone: <StorefrontOutlined /> },
        { vue: 'enseignes', libelle: 'Enseignes', icone: <StoreMallDirectoryOutlined /> },
        { vue: 'prix', libelle: 'Prix', icone: <SellOutlined /> },
      ]} />
      <Box sx={{ mt: 2 }}>
        {vue === 'magasin' && <UnMagasin reseau={reseau} />}
        {vue === 'magasins' && <Magasins reseau={reseau} />}
        {vue === 'enseignes' && <Enseignes reseau={reseau} />}
        {vue === 'prix' && <Prix reseau={reseau} />}
      </Box>
    </Box>
  )
}

// Depuis les rapports, un magasin s'ouvre dans l'onglet « Un magasin » de cette page
const lienConcurrence = (nom: string) => `/concurrence?magasin=${encodeURIComponent(nom)}`

function UnMagasin({ reseau }: { reseau: Reseau }) {
  const [params, setParams] = useSearchParams()
  const noms = useMemo(() => reseau.magasins.filter((m) => m.statut !== 'avenir').map((m) => m.nom).sort((a, b) => a.localeCompare(b, 'fr')), [reseau])
  const demande = params.get('magasin') ?? lireDernier()
  const nom = demande && noms.includes(demande) ? demande : noms[0]
  const m = reseau.magasins.find((x) => x.nom === nom)
  if (!m) return <EmptyState icone={<StorefrontOutlined />} titre="Aucun magasin dans ton périmètre" texte="L’analyse de la concurrence s’ouvre sur les magasins qui te sont rattachés. Le Directeur de réseau peut les rattacher depuis ta fiche." />
  const choisir = (x: string | null) => {
    if (!x) return
    ecrireDernier(x)
    setParams({ magasin: x }, { replace: true })
  }
  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Box className="pas-a-l-impression" sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
        <Autocomplete options={noms} value={nom} disableClearable onChange={(_, x) => choisir(x)}
          openText="Ouvrir la liste" closeText="Fermer la liste" noOptionsText="Aucun magasin de ce nom"
          slotProps={{ popupIndicator: bouton }} sx={{ minWidth: 260, flex: '1 1 260px', maxWidth: 400 }}
          renderInput={(x) => <TextField {...x} label="Magasin" sx={{ '& .MuiInputBase-root': { py: 0 }, '& input': { height: 48, boxSizing: 'border-box' } }} />} />
        <Button component={RouterLink} to={lienFiche(nom)} startIcon={<StorefrontOutlined />} sx={{ minHeight: 48 }}>Fiche du magasin</Button>
      </Box>
      <AnalyseConcurrence key={m.nom} reseau={reseau} m={m} />
    </Box>
  )
}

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
  const reperes = reseau.reperesConcurrence ?? REPERES_DEFAUT
  const caMoyen = (nom: string) => reperes.enseignes.find((e) => e.nom === nom)?.caMoyen ?? null
  const reglage = useReglageConcurrence()
  if (!l.length) return <EmptyState icone={<StoreMallDirectoryOutlined />} titre="Aucune enseigne repérée" texte="Les caves en réseau et les chaînes de bars apparaissent ici dès qu’un magasin les suit." />
  return (
    <TableContainer component={Paper} variant="outlined">
      {reglage && <Box sx={{ display: 'flex', justifyContent: 'flex-end', px: 1, pt: 0.5 }}><Button component={RouterLink} to={reglage} sx={{ minHeight: 48 }}>Modifier les CA moyens</Button></Box>}
      <Table size="small" aria-label="Enseignes concurrentes">
        <TableHead><TableRow><TableCell>Enseigne</TableCell><TableCell>Famille</TableCell><TableCell align="right">CA moyen d’une boutique</TableCell><TableCell align="right">Magasins concernés</TableCell><TableCell>Magasins</TableCell></TableRow></TableHead>
        <TableBody>
          {l.map((p) => (
            <TableRow key={p.nom} hover>
              <TableCell sx={{ fontWeight: 600 }}>{p.nom}</TableCell>
              <TableCell><Pastille ton="type">{libelleFamille(p.famille)}</Pastille></TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{caMoyen(p.nom) ? `${libelleMontant(caMoyen(p.nom)!)} HT` : '—'}</TableCell>
              <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{p.magasins.length}</TableCell>
              <TableCell>{p.magasins.map((m, i) => <span key={m}>{i > 0 && ', '}<Link component={RouterLink} to={lienConcurrence(m)}>{m}</Link></span>)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

// Prix (Joseph, 10/12/2026) : écart moyen par enseigne sur les relevés de moins de 6 mois, hors promotions, et suivi du panier
// de référence rangé par univers (Joseph, 11/12/2026) : qui l'a relevé, où nous sommes plus chers, le dernier relevé
const Ecart = ({ e }: { e: number }) => <Pastille ton={tonEcart(e)}>{libelleEcart(e)}</Pastille>
function Prix({ reseau }: { reseau: Reseau }) {
  const noms = reseau.magasins.map((m) => m.nom)
  const reperes = reseau.reperesConcurrence ?? REPERES_DEFAUT
  const enseignes = ecartsParEnseigne(reseau.concurrence, noms, reseau.jour)
  const suivi = suiviPanier(reseau.concurrence, noms, reperes.panier, reseau.jour)
  const groupes = panierParUnivers(reperes.panier)
  const reglage = useReglageConcurrence()
  const nombre = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <TableContainer component={Paper} variant="outlined">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, pt: 1.5, pb: 1, minHeight: 48 }}>
          <Typography component="h2" variant="h6" sx={{ fontWeight: 700, mr: 'auto' }}>Panier de référence</Typography>
          {reglage && <Button component={RouterLink} to={reglage} sx={{ minHeight: 48 }}>Modifier</Button>}
        </Box>
        {!groupes.length ? <Typography color="text.secondary" sx={{ px: 2, pb: 2 }}>Aucun produit dans le panier de référence.</Typography> : (
          <Table size="small" aria-label="Panier de référence">
            <TableHead><TableRow><TableCell>Produit</TableCell><TableCell align="right">Prix conseillé</TableCell><TableCell align="right">Magasins</TableCell><TableCell align="right">Concurrent moins cher</TableCell><TableCell>Écart moyen</TableCell><TableCell align="right">Dernier relevé</TableCell></TableRow></TableHead>
            {groupes.map((g) => (
              <TableBody key={g.univers}>
                <TableRow><TableCell colSpan={6} sx={{ fontWeight: 700, bgcolor: 'action.hover' }}>{g.libelle}</TableCell></TableRow>
                {g.produits.map((p) => { const x = suivi.find((y) => y.id === p.id)!; return (
                  <TableRow key={p.id} hover>
                    <TableCell sx={{ fontWeight: 600 }}>{p.libelle}</TableCell>
                    <TableCell align="right" sx={nombre}>{p.prixConseille !== null ? libellePrix(p.prixConseille) : '—'}</TableCell>
                    <TableCell align="right" sx={nombre}>{x.magasins || <Typography component="span" color="text.secondary">Jamais relevé</Typography>}</TableCell>
                    <TableCell align="right" sx={nombre}>{x.releves ? `${x.plusCher} relevé${x.plusCher > 1 ? 's' : ''} sur ${x.releves}` : '—'}</TableCell>
                    <TableCell>{x.ecart !== null ? <Ecart e={x.ecart} /> : '—'}</TableCell>
                    <TableCell align="right" sx={nombre}>{x.dernier ? dateCourte(x.dernier) : '—'}</TableCell>
                  </TableRow>
                ) })}
              </TableBody>
            ))}
          </Table>
        )}
      </TableContainer>
      {!enseignes.length ? <EmptyState icone={<SellOutlined />} titre="Aucun relevé de prix" texte="Les relevés se saisissent dans l’onglet Concurrence de chaque fiche magasin, de préférence sur les produits du panier de référence." /> : (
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
      )}
    </Box>
  )
}

// Les repères se règlent dans les Paramètres, par le Directeur seul (Joseph, 11/12/2026)
const REGLAGE_CONCURRENCE = '/parametres/reglages?rubrique=concurrence'
function useReglageConcurrence() {
  const { profil } = useAuth()
  const { referentiels } = useDroits()
  return profil?.role === 'directeur' && referentiels ? REGLAGE_CONCURRENCE : null
}
