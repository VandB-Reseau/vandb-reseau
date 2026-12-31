// Mon journal (Joseph, 30/12/2026) : les magasins où le Directeur est passé, la date et un commentaire général, pour
// le souvenir et pour voir ceux qu'il n'a pas encore vus. Lu par son seul compte (migration 0071), jamais en « Voir comme ».
import { useMemo, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Skeleton from '@mui/material/Skeleton'
import Snackbar from '@mui/material/Snackbar'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import AddOutlined from '@mui/icons-material/AddOutlined'
import AutoStoriesOutlined from '@mui/icons-material/AutoStoriesOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import IconButton from '@mui/material/IconButton'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { AvecReseau } from '../components/EtatDonnees'
import { Fenetre } from '../components/EditionEquipe'
import { ChampDate } from '../components/ChampDate'
import { Puces } from '../components/Social'
import { ChampRecherche } from '../components/Outils'
import { RechercheFiltres } from '../components/RechercheFiltres'
import { NomMagasin } from '../components/Entites'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import { useAuth } from '../auth/AuthContext'
import { useApercu } from '../auth/Apercu'
import { derniersPassages, enregistrerPassage, supprimerPassage, useJournalPerso, type DernierPassage, type Passage } from '../data/journalPerso'
import { dateCourte } from '../lib/format'
import type { Reseau } from '../data/modele'

type Filtre = 'tous' | 'vus' | 'pasvus'
interface Ligne { nom: string; dernier: DernierPassage | null }
const sansAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function JournalPerso() {
  const { profil } = useAuth()
  const { apercu, equipe } = useApercu()
  if (profil?.role !== 'directeur' || apercu || equipe) return <Navigate to="/" replace />
  return <AvecReseau>{(reseau) => <Journal reseau={reseau} />}</AvecReseau>
}

function Journal({ reseau }: { reseau: Reseau }) {
  const { liste, recharger } = useJournalPerso()
  const [params, setParams] = useSearchParams()
  const filtre: Filtre = (['vus', 'pasvus'] as const).find((f) => f === params.get('filtre')) ?? 'tous'
  const [recherche, setRecherche] = useState('')
  const [saisie, setSaisie] = useState<{ magasin: string; passage?: Passage } | null>(null)
  const [message, setMessage] = useState('')
  const telephone = !useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })

  const derniers = useMemo(() => derniersPassages(liste ?? []), [liste])
  // Magasins en activité ou en préparation, plus ceux du journal sortis du réseau depuis
  const lignes = useMemo<Ligne[]>(() => {
    const noms = new Set(reseau.magasins.filter((m) => m.statut !== 'avenir').map((m) => m.nom))
    derniers.forEach((_d, n) => noms.add(n))
    return [...noms].map((nom) => ({ nom, dernier: derniers.get(nom) ?? null }))
      .sort((a, b) => (b.dernier?.le ?? '').localeCompare(a.dernier?.le ?? '') || a.nom.localeCompare(b.nom, 'fr'))
  }, [reseau, derniers])

  const nouveau = <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setSaisie({ magasin: '' })} sx={{ minHeight: 48 }} disabled={liste === null}>Noter un passage</Button>
  if (liste === undefined) return <><PageHeader titre="Mon journal" /><Skeleton variant="rounded" height={320} /></>
  if (liste === null) return <><PageHeader titre="Mon journal" /><EmptyState icone={<AutoStoriesOutlined />} titre="Journal pas encore activé" texte="Ton journal des magasins s’ouvrira dès que la base sera à jour." /></>

  const vus = lignes.filter((l) => l.dernier).length
  const comptes: Record<Filtre, number> = { tous: lignes.length, vus, pasvus: lignes.length - vus }
  const q = sansAccents(recherche.trim())
  const visibles = lignes.filter((l) => (filtre === 'tous' || (filtre === 'vus') === !!l.dernier)
    && (!q || sansAccents(`${l.nom} ${l.dernier?.commentaire ?? ''}`).includes(q)))
  const ouvrir = (nom: string) => setSaisie({ magasin: nom })
  const changerFiltre = (f: Filtre) => { const p = new URLSearchParams(params); if (f === 'tous') p.delete('filtre'); else p.set('filtre', f); setParams(p, { replace: true }) }

  return (
    <>
      <PageHeader titre="Mon journal" sousTitre={`${vus} magasin${vus > 1 ? 's' : ''} vu${vus > 1 ? 's' : ''} sur ${lignes.length} · ${comptes.pasvus} pas encore vu${comptes.pasvus > 1 ? 's' : ''}`} actions={nouveau} />
      <RechercheFiltres recherche={<ChampRecherche valeur={recherche} onChange={setRecherche} placeholder="Magasin, commentaire" libelle="Rechercher dans mon journal" />}>
        <Puces label="Magasins vus" valeur={filtre} onChange={changerFiltre} options={[
          { v: 'tous', libelle: `Tous · ${comptes.tous}` }, { v: 'vus', libelle: `Vus · ${comptes.vus}` }, { v: 'pasvus', libelle: `Pas encore vus · ${comptes.pasvus}` },
        ]} />
      </RechercheFiltres>
      {visibles.length === 0 ? (
        <EmptyState icone={<AutoStoriesOutlined />} titre={filtre === 'vus' && !q ? 'Aucun magasin noté' : filtre === 'pasvus' && !q ? 'Tu as vu tous les magasins' : 'Aucun magasin ne correspond'}
          texte={filtre === 'vus' && !q ? 'Note ton premier passage : le magasin, la date et ce que tu en retiens.' : filtre === 'pasvus' && !q ? 'Chaque magasin du réseau a au moins un passage dans ton journal.' : 'Essaie un autre mot.'}
          action={filtre === 'vus' && !q ? nouveau : undefined} />
      ) : telephone ? (
        <Box component="ul" aria-label="Magasins de mon journal" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {visibles.map((l) => (
            <Box component="li" key={l.nom} onClick={() => ouvrir(l.nom)} sx={{ py: 1.25, minHeight: 48, borderBottom: '1px solid', borderColor: 'divider', cursor: 'pointer' }}>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'baseline' }}>
                <Typography sx={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{l.nom}</Typography>
                <Typography variant="body2" sx={{ color: l.dernier ? 'text.primary' : 'text.secondary', fontWeight: l.dernier ? 600 : 400 }}>{l.dernier ? `Vu le ${dateCourte(l.dernier.le)}` : 'Pas encore vu'}</Typography>
              </Box>
              {l.dernier?.commentaire && <Typography variant="body2" color="text.secondary" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.dernier.commentaire}</Typography>}
            </Box>
          ))}
        </Box>
      ) : (
        <Card>
          <TableContainer>
            <Table size="small" aria-label="Magasins de mon journal">
              <TableHead><TableRow>
                <TableCell>Magasin</TableCell><TableCell>Dernier passage</TableCell><TableCell>Commentaire</TableCell><TableCell align="right">Passages</TableCell><TableCell />
              </TableRow></TableHead>
              <TableBody>
                {visibles.map((l) => (
                  <TableRow key={l.nom} hover onClick={() => ouvrir(l.nom)} sx={{ cursor: 'pointer' }}>
                    <TableCell onClick={(e) => e.stopPropagation()}><NomMagasin reseau={reseau} nom={l.nom} /></TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap', color: l.dernier ? undefined : 'text.secondary' }}>{l.dernier ? dateCourte(l.dernier.le) : 'Pas encore vu'}</TableCell>
                    <TableCell sx={{ maxWidth: 520 }}><Typography variant="body2" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.dernier?.commentaire || '—'}</Typography></TableCell>
                    <TableCell align="right">{l.dernier?.passages ?? 0}</TableCell>
                    <TableCell align="right" sx={{ width: 64 }}><IconButton aria-label={`Noter un passage à ${l.nom}`} onClick={(e) => { e.stopPropagation(); ouvrir(l.nom) }} sx={{ width: 48, height: 48 }}><AddOutlined /></IconButton></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}
      {saisie && <DialogPassage reseau={reseau} liste={liste} magasins={lignes.map((l) => l.nom).sort((a, b) => a.localeCompare(b, 'fr'))} depart={saisie}
        onFermer={(m) => { setSaisie(null); if (m) { setMessage(m); void recharger() } }} />}
      <Snackbar open={!!message} autoHideDuration={5000} onClose={() => setMessage('')} message={message} />
    </>
  )
}

// Un passage à noter ou à modifier ; les passages déjà notés du magasin sont listés au-dessus
function DialogPassage({ reseau, liste, magasins, depart, onFermer }: { reseau: Reseau; liste: Passage[]; magasins: string[]; depart: { magasin: string; passage?: Passage }; onFermer: (m?: string) => void }) {
  const [edite, setEdite] = useState<Passage | undefined>(depart.passage)
  const [magasin, setMagasin] = useState(depart.magasin)
  const [le, setLe] = useState(depart.passage?.le ?? reseau.jour)
  const [commentaire, setCommentaire] = useState(depart.passage?.commentaire ?? '')
  const anciens = liste.filter((p) => p.magasin === magasin && p.id !== edite?.id)
  const modifier = (p: Passage) => { setEdite(p); setLe(p.le); setCommentaire(p.commentaire) }
  return (
    <Fenetre titre={edite ? `Passage du ${dateCourte(edite.le)}` : depart.magasin ? `Passage à ${depart.magasin}` : 'Noter un passage'} ouvert onFermer={onFermer} sansRechargement
      valide={!!magasin && /^\d{4}-\d{2}-\d{2}$/.test(le)}
      enregistrer={async () => { await enregistrerPassage({ id: edite?.id, magasin, le, commentaire }); return edite ? 'Passage modifié.' : 'Passage noté dans ton journal.' }}
      supprimer={edite ? async () => { await supprimerPassage(edite.id); return 'Passage supprimé.' } : undefined}
      libelleSuppression="Supprimer ce passage de ton journal ?">
      {!depart.magasin && !edite && (
        <Autocomplete options={magasins} value={magasin || null} onChange={(_e, v) => setMagasin(v ?? '')} autoHighlight
          renderInput={(p) => <TextField {...p} label="Magasin" autoFocus />} slotProps={{ listbox: { sx: { '& li': { minHeight: 48 } } } }} />
      )}
      <ChampDate label="Vu le" value={le} onChange={(e) => setLe(e.target.value)} />
      <TextField label="Commentaire" value={commentaire} onChange={(e) => setCommentaire(e.target.value)} multiline minRows={3} autoFocus={!!depart.magasin} slotProps={{ htmlInput: { maxLength: 5000 } }} />
      {anciens.length > 0 && (
        <Box>
          <Typography variant="subtitle2" sx={{ mb: 0.5 }}>Déjà noté</Typography>
          <Box component="ul" aria-label="Passages déjà notés" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {anciens.map((p) => (
              <Box component="li" key={p.id} sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', py: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>{dateCourte(p.le)}</Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{p.commentaire || 'Sans commentaire'}</Typography>
                </Box>
                <IconButton aria-label={`Modifier le passage du ${dateCourte(p.le)}`} onClick={() => modifier(p)} sx={{ width: 48, height: 48 }}><EditOutlined /></IconButton>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Fenetre>
  )
}
