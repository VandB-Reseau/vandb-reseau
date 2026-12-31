import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link as RouterLink, Navigate, useSearchParams } from 'react-router-dom'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import Switch from '@mui/material/Switch'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import Tooltip from '@mui/material/Tooltip'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import BadgeOutlined from '@mui/icons-material/BadgeOutlined'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined'
import HistoryOutlined from '@mui/icons-material/HistoryOutlined'
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined'
import QueryStatsOutlined from '@mui/icons-material/QueryStatsOutlined'
import Checkbox from '@mui/material/Checkbox'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import AddBusinessOutlined from '@mui/icons-material/AddBusinessOutlined'
import CloseOutlined from '@mui/icons-material/CloseOutlined'
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined'
import KeyOutlined from '@mui/icons-material/KeyOutlined'
import LockOutlined from '@mui/icons-material/LockOutlined'
import LockOpenOutlined from '@mui/icons-material/LockOpenOutlined'
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined'
import { PageHeader } from '../components/PageHeader'
import { UsageApp } from '../components/UsageApp'
import { AvecReseau } from '../components/EtatDonnees'
import { EmptyState } from '../components/EmptyState'
import { Onglets } from '../components/Onglets'
import { CarteLignes, LigneCompacte, Pastille, type Ton } from '../components/Social'
import { Fenetre } from '../components/EditionEquipe'
import { ChampDate } from '../components/ChampDate'
import { DialogIdentifiants } from '../components/AccesFranchise'
import { BarreSelection, CaseEntete, CaseLigne, useSelection } from '../components/Selection'
import { useMessageAnnulable } from '../components/Annulable'
import { useAuth } from '../auth/AuthContext'
import { changerMagasinAcces, creerEtOuvrirAcces } from '../data/espaceFranchise'
import { franchises } from '../data/personnes'
import type { Reseau } from '../data/modele'
import {
  COLONNES_DROITS, ErreurUtilisateurs, compteReserve, designerAdministrateur, INTERRUPTEURS_DEFAUT, LIBELLE_NIVEAU, ROLES_COLLABORATEURS, couperAccesCompte, creerCompteCollaborateur, definirFinAcces, definirRole,
  etatCompte, libelleRoleCompte, lireInterrupteurs, lireJournal, listerUtilisateurs, messageUtilisateurs, nouveauMotDePasseCompte, reglerDroit, roleEffectif,
  rouvrirAcces, supprimerCompteUtilisateur, tableauDroits, type CleDroit, type EntreeJournal, type Etat, type Interrupteurs, type Niveau, type RoleCollaborateur,
  type Utilisateur,
} from '../data/utilisateurs'
import { dateCourte, dateHeure, lienFiche } from '../lib/format'
import { useReseau } from '../data/ReseauContext'
import { EVENEMENTS_NOTIFICATION, MENUS_DEFAUT, PAGES_MASQUABLES, ROLES_MENU, type ReglagesMenus, type RoleMenu, PROCESS_DEFAUT, raisonNonPropose, reglerProcess, ROLES_NOTIFICATION, type ReglagesProcess, type RoleDeploiement, type RoleNotification, type RoleOuverture } from '../data/process'

// Utilisateurs (Joseph, 11/12/2026) : tous les comptes et leurs droits se gèrent dans l'app, plus jamais dans Supabase.
// Collaborateurs et franchisés séparés (choix de Joseph), droits du réseau en tableau lisible avec deux interrupteurs
// généraux (« macro, pas case par case »), journal des accès. Directeur de réseau, ou un Administrateur (0060) qui ne
// touche ni aux Directeurs ni aux autres Administrateurs. Process (0060) : qui fait, qui valide, qui est prévenu.
type Vue = 'collaborateurs' | 'franchises' | 'droits' | 'process' | 'journal' | 'usage'
const emailValide = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

export function Utilisateurs() {
  const { profil } = useAuth()
  if (profil?.role !== 'directeur' && !profil?.administrateur) return <Navigate to="/" replace />
  return <AvecReseau>{(reseau) => <Contenu reseau={reseau} directeur={profil.role === 'directeur'} />}</AvecReseau>
}

const TON_ETAT: Record<Etat, Ton> = { actif: 'vert', coupe: 'gris', termine: 'rouge', sans_role: 'orange' }
function PastilleEtat({ u, jour }: { u: Utilisateur; jour: string }) {
  const e = etatCompte(u, jour)
  const libelle = e === 'coupe' ? 'Accès coupé' : e === 'termine' ? `Terminé le ${dateCourte(u.fin)}` : e === 'sans_role' ? 'Sans rôle' : u.fin ? `Jusqu’au ${dateCourte(u.fin)}` : 'Actif'
  return <Pastille ton={e === 'actif' && u.fin ? 'orange' : TON_ETAT[e]}>{libelle}</Pastille>
}

function Contenu({ reseau, directeur }: { reseau: Reseau; directeur: boolean }) {
  const [params, setParams] = useSearchParams()
  const v = params.get('vue')
  const vue: Vue = v === 'franchises' || v === 'droits' || v === 'process' || v === 'journal' || (v === 'usage' && directeur) ? v : 'collaborateurs'
  const [liste, setListe] = useState<Utilisateur[] | null | undefined>(undefined)
  const [ajout, setAjout] = useState(false)
  const [aOuvrir, setAOuvrir] = useState<SansAcces | null>(null)
  const { signaler, bandeau } = useMessageAnnulable()
  const lire = useCallback(() => listerUtilisateurs().then(setListe).catch(() => setListe(null)), [])
  useEffect(() => { void lire() }, [lire])
  const franchisesListe = liste?.filter((u) => roleEffectif(u) === 'franchise') ?? []
  const collaborateurs = liste?.filter((u) => roleEffectif(u) !== 'franchise') ?? []
  const actifs = (l: Utilisateur[]) => l.filter((u) => etatCompte(u, reseau.jour) === 'actif').length
  const action = vue === 'collaborateurs' ? <Button variant="contained" startIcon={<PersonAddAltOutlined />} onClick={() => setAjout(true)} sx={{ minHeight: 48 }}>Ajouter un collaborateur</Button>
    : vue === 'franchises' ? <Button variant="contained" startIcon={<LockOpenOutlined />} onClick={() => setAjout(true)} sx={{ minHeight: 48 }}>Ouvrir un accès</Button> : undefined
  return (
    <Box>
      <PageHeader titre="Utilisateurs" actions={liste ? action : undefined}
        sousTitre={liste ? `${actifs(collaborateurs)} collaborateur${actifs(collaborateurs) > 1 ? 's' : ''} et ${actifs(franchisesListe)} franchisé${actifs(franchisesListe) > 1 ? 's' : ''} avec un accès ouvert` : undefined} />
      <Onglets valeur={vue} onChange={(x) => setParams(x === 'collaborateurs' ? {} : { vue: x }, { replace: true })} libelle="Utilisateurs" rubriques={[
        { vue: 'collaborateurs', libelle: 'Collaborateurs', icone: <BadgeOutlined /> },
        { vue: 'franchises', libelle: 'Franchisés', icone: <StorefrontOutlined /> },
        { vue: 'droits', libelle: 'Droits', icone: <AdminPanelSettingsOutlined /> },
        { vue: 'process', libelle: 'Process', icone: <AccountTreeOutlined /> },
        { vue: 'journal', libelle: 'Journal', icone: <HistoryOutlined /> },
        // Usage de l'app (0073) : Directeur seul
        ...(directeur ? [{ vue: 'usage' as const, libelle: 'Usage', icone: <QueryStatsOutlined /> }] : []),
      ]} />
      <Box sx={{ mt: 2 }}>
        {(vue === 'collaborateurs' || vue === 'franchises') && liste === undefined && <Skeleton variant="rounded" height={240} />}
        {(vue === 'collaborateurs' || vue === 'franchises') && liste === null && (
          <EmptyState icone={<BadgeOutlined />} titre="Gestion des utilisateurs pas encore activée" texte="Elle s’ouvre dès que la mise à jour 0059 de la base est passée." />
        )}
        {liste && vue === 'collaborateurs' && <ListeComptes reseau={reseau} directeur={directeur} comptes={collaborateurs} genre="collaborateurs" relire={lire} signaler={signaler} />}
        {liste && vue === 'collaborateurs' && <EquipeSansAcces personnes={sansAcces(reseau, liste)} ouvrir={setAOuvrir} />}
        {liste && vue === 'franchises' && <ListeComptes reseau={reseau} directeur={directeur} comptes={franchisesListe} genre="franchises" relire={lire} signaler={signaler} />}
        {vue === 'droits' && <Droits signaler={signaler} />}
        {vue === 'droits' && <PagesVisibles reseau={reseau} signaler={signaler} />}
        {vue === 'process' && <Process reseau={reseau} signaler={signaler} />}
        {vue === 'journal' && <JournalAcces />}
        {vue === 'usage' && liste === undefined && <Skeleton variant="rounded" height={240} />}
        {vue === 'usage' && liste === null && <EmptyState icone={<QueryStatsOutlined />} titre="Gestion des utilisateurs pas encore activée" texte="Elle s’ouvre dès que la mise à jour 0059 de la base est passée." />}
        {vue === 'usage' && liste && <UsageApp reseau={reseau} comptes={liste} />}
      </Box>
      {ajout && liste && vue === 'collaborateurs' && <AjoutCollaborateur reseau={reseau} directeur={directeur} comptes={liste} onFermer={(m) => { setAjout(false); if (m) { signaler(m); void lire() } }} />}
      {aOuvrir && liste && <AjoutCollaborateur reseau={reseau} directeur={directeur} comptes={liste} initial={aOuvrir} onFermer={(m) => { setAOuvrir(null); if (m) { signaler(m); void lire() } }} />}
      {ajout && liste && vue === 'franchises' && <AjoutFranchise reseau={reseau} comptes={liste} onFermer={(m) => { setAjout(false); if (m) { signaler(m); void lire() } }} />}
      {bandeau}
    </Box>
  )
}

// ── Listes : tableau sur PC, lignes sur téléphone ; puces pour filtrer ; actions en masse par cases à cocher (PC)
type Filtre = 'tous' | 'actifs' | 'coupes' | RoleCollaborateur
function ListeComptes({ reseau, directeur, comptes, genre, relire, signaler }: { reseau: Reseau; directeur: boolean; comptes: Utilisateur[]; genre: 'collaborateurs' | 'franchises'; relire: () => Promise<void>; signaler: (m: string, annuler?: () => void) => void }) {
  const theme = useTheme()
  const telephone = useMediaQuery(theme.breakpoints.down('md'))
  const [filtre, setFiltre] = useState<Filtre>('tous')
  const [ouvert, setOuvert] = useState<Utilisateur | null>(null)
  const [finEnMasse, setFinEnMasse] = useState(false)
  const jour = reseau.jour
  const puces: { f: Filtre; libelle: string }[] = [
    { f: 'tous', libelle: 'Tous' },
    ...(genre === 'collaborateurs' ? ROLES_COLLABORATEURS.filter((r) => comptes.some((u) => roleEffectif(u) === r.role)).map((r) => ({ f: r.role as Filtre, libelle: r.libelle })) : [{ f: 'actifs' as Filtre, libelle: 'Accès ouverts' }]),
    { f: 'coupes', libelle: 'Coupés ou terminés' },
  ]
  const visibles = comptes.filter((u) => filtre === 'tous' || (filtre === 'coupes' ? ['coupe', 'termine'].includes(etatCompte(u, jour)) : filtre === 'actifs' ? etatCompte(u, jour) === 'actif' : roleEffectif(u) === filtre))
  const nomDe = (u: Utilisateur) => (genre === 'franchises' ? u.franchise || u.nomAvant : roleEffectif(u) === 'rr' ? nomAffiche(reseau, 'rr', u.nom || u.nomAvant) : u.nom || u.nomAvant) || u.email
  // Un Administrateur ne gère ni les Directeurs ni les autres Administrateurs : ces lignes restent en lecture
  const fige = (u: Utilisateur) => u.moi || (!directeur && compteReserve(u))
  const cles = useMemo(() => visibles.filter((u) => !fige(u)).map((u) => u.userId), [visibles, directeur]) // eslint-disable-line react-hooks/exhaustive-deps
  const sel = useSelection(cles)
  const choisis = comptes.filter((u) => sel.choisis.has(u.userId))
  const enMasse = async (action: (u: Utilisateur) => Promise<void>, message: string) => {
    let echecs = 0
    for (const u of choisis) await action(u).catch(() => { echecs++ })
    sel.vider()
    await relire()
    signaler(echecs ? `${message} ${echecs} compte${echecs > 1 ? 's' : ''} n’${echecs > 1 ? 'ont' : 'a'} pas pu changer.` : message)
  }
  if (!comptes.length) {
    return genre === 'collaborateurs'
      ? <EmptyState icone={<BadgeOutlined />} titre="Aucun collaborateur" texte="Ajoute un Coach, un Responsable Régional, un Directeur, la Direction ou le contrôle de gestion." />
      : <EmptyState icone={<StorefrontOutlined />} titre="Aucun franchisé n’a d’accès" texte="Ouvre un accès pour qu’un franchisé retrouve ses magasins dans l’app." />
  }
  const role = (u: Utilisateur) => genre === 'franchises' ? (u.magasins.join(', ') || 'Aucun magasin') : `${libelleRoleCompte(roleEffectif(u))}${u.controleGestion && roleEffectif(u) !== 'controle_gestion' ? ' · contrôle de gestion' : ''}${u.administrateur ? ' · Administrateur' : ''}`
  const connexion = (u: Utilisateur) => (u.derniereConnexion ? dateCourte(u.derniereConnexion) : 'Jamais connecté')
  const ouvrir = (u: Utilisateur) => { if (!fige(u)) setOuvert(u) }
  return (
    <>
      <Box role="group" aria-label="Filtrer les comptes" sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
        {puces.map((p) => <Chip key={p.f} label={p.libelle} color={filtre === p.f ? 'primary' : 'default'} variant={filtre === p.f ? 'filled' : 'outlined'} onClick={() => setFiltre(p.f)} aria-pressed={filtre === p.f} sx={{ minHeight: 40 }} />)}
      </Box>
      {!visibles.length && <Typography color="text.secondary">Aucun compte dans ce filtre.</Typography>}
      {visibles.length > 0 && telephone && (
        <CarteLignes label={genre === 'franchises' ? 'Franchisés' : 'Collaborateurs'}>
          {visibles.map((u) => (
            <LigneCompacte key={u.userId} titre={nomDe(u)} detail={`${role(u)} · ${connexion(u)}`} fin={u.moi ? <Pastille ton="type">Toi</Pastille> : <PastilleEtat u={u} jour={jour} />}
              onClick={fige(u) ? undefined : () => ouvrir(u)} label={fige(u) ? undefined : `Gérer l’accès de ${nomDe(u)}`} />
          ))}
        </CarteLignes>
      )}
      {visibles.length > 0 && !telephone && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label={genre === 'franchises' ? 'Franchisés' : 'Collaborateurs'}>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox"><CaseEntete s={sel} /></TableCell>
                <TableCell>{genre === 'franchises' ? 'Franchisé' : 'Nom'}</TableCell>
                <TableCell>{genre === 'franchises' ? 'Magasins' : 'Rôle'}</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Dernière connexion</TableCell>
                <TableCell>Accès</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visibles.map((u) => (
                <TableRow key={u.userId} hover={!fige(u)} onClick={() => ouvrir(u)} sx={{ cursor: fige(u) ? 'default' : 'pointer' }}>
                  <TableCell padding="checkbox">{!fige(u) && <CaseLigne s={sel} cle={u.userId} nom={nomDe(u)} />}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>
                    {fige(u) ? nomDe(u) : <Box component="button" type="button" onClick={(e) => { e.stopPropagation(); ouvrir(u) }} aria-label={`Gérer l’accès de ${nomDe(u)}`}
                      sx={{ all: 'unset', cursor: 'pointer', fontWeight: 600, minHeight: 40, display: 'inline-flex', alignItems: 'center', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}>{nomDe(u)}</Box>}
                  </TableCell>
                  <TableCell>{role(u)}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{u.email}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{connexion(u)}</TableCell>
                  <TableCell>{u.moi ? <Pastille ton="type">Toi</Pastille> : <PastilleEtat u={u} jour={jour} />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <BarreSelection s={sel} quoi="compte sélectionné">
        <Button variant="outlined" startIcon={<LockOutlined />} onClick={() => void enMasse((u) => couperAccesCompte(u.userId), 'Accès coupés.')}>Couper l’accès</Button>
        <Button variant="outlined" startIcon={<LockOpenOutlined />} onClick={() => void enMasse((u) => rouvrirAcces(u.userId), 'Accès rouverts.')}>Rouvrir</Button>
        <Button variant="outlined" startIcon={<EventBusyOutlined />} onClick={() => setFinEnMasse(true)}>Fin d’accès</Button>
      </BarreSelection>
      {finEnMasse && <DialogFinEnMasse nombre={choisis.length} onFermer={(fin) => { setFinEnMasse(false); if (fin !== null) void enMasse((u) => definirFinAcces(u.userId, fin), fin ? `Fin d’accès au ${dateCourte(fin)}.` : 'Fins d’accès retirées.') }} />}
      {ouvert && <FicheCompte reseau={reseau} directeur={directeur} u={ouvert} nom={nomDe(ouvert)} onFermer={(m, annuler) => { setOuvert(null); if (m) { signaler(m, annuler); void relire() } }} />}
    </>
  )
}

function DialogFinEnMasse({ nombre, onFermer }: { nombre: number; onFermer: (fin: string | null) => void }) {
  const [fin, setFin] = useState('')
  return (
    <Dialog open onClose={() => onFermer(null)} fullWidth maxWidth="xs" aria-labelledby="titre-fin-masse">
      <DialogTitle id="titre-fin-masse">{`Fin d’accès de ${nombre} compte${nombre > 1 ? 's' : ''}`}</DialogTitle>
      <DialogContent><ChampDate label="Dernier jour d’accès" value={fin} onChange={(e) => setFin(e.target.value)} fullWidth sx={{ mt: 1 }} helperText="Vide : accès sans date de fin." /></DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={() => onFermer(null)} sx={{ minHeight: 48 }}>Annuler</Button>
        <Button variant="contained" onClick={() => onFermer(fin)} sx={{ minHeight: 48 }}>Enregistrer</Button>
      </DialogActions>
    </Dialog>
  )
}

// Choix du nom selon le rôle : un Coach ou un RR du référentiel, sinon un nom libre
function ChampNom({ reseau, role, nom, setNom }: { reseau: Reseau; role: RoleCollaborateur; nom: string; setNom: (n: string) => void }) {
  if (role === 'coach' || role === 'rr') {
    const options = role === 'coach' ? reseau.equipe.filter((c) => !c.fictif).map((c) => ({ v: c.nom, l: c.nom })) : reseau.rrs.map((r) => ({ v: r.id, l: r.nom }))
    return (
      <TextField select required label={role === 'coach' ? 'Coach' : 'Responsable Régional'} value={options.some((o) => o.v === nom) ? nom : ''} onChange={(e) => setNom(e.target.value)} fullWidth
        helperText={options.length ? undefined : 'Ajoute d’abord la personne dans Équipe.'}>
        {options.map((o) => <MenuItem key={o.v} value={o.v} sx={{ minHeight: 48 }}>{o.l}</MenuItem>)}
      </TextField>
    )
  }
  return <TextField required label="Nom" value={nom} onChange={(e) => setNom(e.target.value.slice(0, 80))} fullWidth />
}
const nomValide = (reseau: Reseau, role: RoleCollaborateur, nom: string) =>
  role === 'coach' ? reseau.equipe.some((c) => c.nom === nom) : role === 'rr' ? reseau.rrs.some((r) => r.id === nom) : !!nom.trim()
const nomAffiche = (reseau: Reseau, role: RoleCollaborateur, nom: string) => (role === 'rr' ? reseau.rrs.find((r) => r.id === nom)?.nom ?? nom : nom.trim())

const rolesPermis = (directeur: boolean) => ROLES_COLLABORATEURS.filter((r) => directeur || r.role !== 'directeur')

function AjoutCollaborateur({ reseau, directeur, comptes, initial, onFermer }: { reseau: Reseau; directeur: boolean; comptes: Utilisateur[]; initial?: SansAcces; onFermer: (m?: string) => void }) {
  const [role, setRole] = useState<RoleCollaborateur>(initial?.role ?? 'coach')
  const [nom, setNom] = useState(initial?.cle ?? '')
  const [email, setEmail] = useState(initial?.email ?? '')
  const [fin, setFin] = useState('')
  const [identifiants, setIdentifiants] = useState<{ email: string; motDePasse: string; message: string } | null>(null)
  const valide = emailValide(email) && nomValide(reseau, role, nom)
  if (identifiants) return <DialogIdentifiants nom={nomAffiche(reseau, role, nom)} email={identifiants.email} motDePasse={identifiants.motDePasse} onFermer={() => onFermer(identifiants.message)} />
  return (
    <Fenetre titre={initial ? `Ouvrir l’accès de ${initial.nom}` : 'Ajouter un collaborateur'} ouvert onFermer={(m) => { if (m !== '') onFermer(m) }} valide={valide} sansRechargement enregistrer={async () => {
      const adresse = email.trim().toLowerCase()
      const existant = comptes.find((u) => u.email.toLowerCase() === adresse)
      if (existant && roleEffectif(existant) === 'franchise') throw new ErreurUtilisateurs('Ce compte est l’accès d’un franchisé. Coupe d’abord cet accès.')
      if (existant && !directeur && compteReserve(existant)) throw new ErreurUtilisateurs('Le compte d’un Directeur ou d’un Administrateur se gère par le Directeur de réseau.')
      const compte = existant ? { userId: existant.userId, motDePasse: '' } : await creerCompteCollaborateur(adresse)
      await definirRole(compte.userId, role, nom)
      if (fin) await definirFinAcces(compte.userId, fin)
      const message = `${nomAffiche(reseau, role, nom)} est ${libelleRoleCompte(role)}.`
      if (compte.motDePasse) { setIdentifiants({ email: adresse, motDePasse: compte.motDePasse, message }); return '' }
      return message
    }}>
      <TextField select required label="Rôle" value={role} onChange={(e) => { setRole(e.target.value as RoleCollaborateur); setNom('') }} fullWidth>
        {rolesPermis(directeur).map((r) => <MenuItem key={r.role} value={r.role} sx={{ minHeight: 48 }}>{r.libelle}</MenuItem>)}
      </TextField>
      <ChampNom reseau={reseau} role={role} nom={nom} setNom={setNom} />
      <TextField required label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth />
      <ChampDate label="Dernier jour d’accès" value={fin} onChange={(e) => setFin(e.target.value)} fullWidth helperText="Vide : accès sans date de fin." />
    </Fenetre>
  )
}

// Coachs et RR de l'équipe qui n'ont pas encore de compte (ni ouvert, ni coupé) : un accès à ouvrir depuis leur fiche
interface SansAcces { role: 'coach' | 'rr'; cle: string; nom: string; email: string }
function sansAcces(reseau: Reseau, comptes: Utilisateur[]): SansAcces[] {
  const a = (role: string, cle: string) => comptes.some((u) => (u.role === role && u.nom === cle) || (u.role === 'sans_acces' && u.roleAvant === role && u.nomAvant === cle))
  const email = (cle: string, e?: string) => String(e || reseau.personnes[cle]?.email || '')
  return [
    ...reseau.rrs.filter((r) => !a('rr', r.id)).map((r) => ({ role: 'rr' as const, cle: r.id, nom: r.nom, email: email(`rr:${r.id}`, r.email) })),
    ...reseau.equipe.filter((c) => !c.fictif && !a('coach', c.nom)).map((c) => ({ role: 'coach' as const, cle: c.nom, nom: c.nom, email: email(`coach:${c.nom}`, c.email) })),
  ].sort((x, y) => x.nom.localeCompare(y.nom, 'fr'))
}
function EquipeSansAcces({ personnes, ouvrir }: { personnes: SansAcces[]; ouvrir: (p: SansAcces) => void }) {
  const theme = useTheme()
  const telephone = useMediaQuery(theme.breakpoints.down('md'))
  if (!personnes.length) return null
  const bouton = (p: SansAcces) => <Button variant="outlined" size="small" startIcon={<LockOpenOutlined />} onClick={() => ouvrir(p)} aria-label={`Ouvrir l’accès de ${p.nom}`} sx={{ minHeight: 40, whiteSpace: 'nowrap' }}>Ouvrir l’accès</Button>
  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h2" sx={{ fontSize: '1.125rem', mb: 1 }}>{`Équipe sans accès (${personnes.length})`}</Typography>
      {telephone ? (
        <CarteLignes label="Équipe sans accès">
          {personnes.map((p) => <LigneCompacte key={`${p.role}:${p.cle}`} titre={p.nom} detail={`${libelleRoleCompte(p.role)}${p.email ? ` · ${p.email}` : ''}`} onClick={() => ouvrir(p)} label={`Ouvrir l’accès de ${p.nom}`} fin={<Pastille ton="orange">Sans accès</Pastille>} />)}
        </CarteLignes>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-label="Équipe sans accès">
            <TableHead><TableRow><TableCell>Nom</TableCell><TableCell>Rôle</TableCell><TableCell>Email</TableCell><TableCell /></TableRow></TableHead>
            <TableBody>
              {personnes.map((p) => (
                <TableRow key={`${p.role}:${p.cle}`}>
                  <TableCell sx={{ fontWeight: 600 }}>{p.nom}</TableCell>
                  <TableCell>{libelleRoleCompte(p.role)}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{p.email || 'À renseigner'}</TableCell>
                  <TableCell align="right">{bouton(p)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  )
}

function AjoutFranchise({ reseau, comptes, onFermer }: { reseau: Reseau; comptes: Utilisateur[]; onFermer: (m?: string) => void }) {
  const ouverts = new Set(comptes.filter((u) => u.role === 'franchise').map((u) => u.franchise))
  const candidats = franchises(reseau).filter((f) => !ouverts.has(f.nom))
  const [nom, setNom] = useState('')
  const [email, setEmail] = useState('')
  const [fin, setFin] = useState('')
  const [identifiants, setIdentifiants] = useState<{ email: string; motDePasse: string; message: string } | null>(null)
  const choisi = candidats.find((f) => f.nom === nom)
  const choisir = (n: string) => { setNom(n); const e = reseau.personnes[`franchise:${n}`]?.email; if (e && !email) setEmail(String(e)) }
  if (identifiants) return <DialogIdentifiants nom={nom} email={identifiants.email} motDePasse={identifiants.motDePasse} onFermer={() => onFermer(identifiants.message)} />
  return (
    <Fenetre titre="Ouvrir un accès franchisé" ouvert onFermer={(m) => { if (m !== '') onFermer(m) }} valide={!!choisi && emailValide(email)} sansRechargement enregistrer={async () => {
      const magasins = choisi!.magasins.map((m) => m.nom)
      const mot = await creerEtOuvrirAcces(email, nom, magasins)
      if (fin) {
        const compte = (await listerUtilisateurs())?.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
        if (compte) await definirFinAcces(compte.userId, fin)
      }
      const message = `Accès ouvert pour ${nom}.`
      if (mot) { setIdentifiants({ email: email.trim(), motDePasse: mot, message }); return '' }
      return message
    }}>
      <TextField select required label="Franchisé" value={choisi ? nom : ''} onChange={(e) => choisir(e.target.value)} fullWidth
        helperText={candidats.length ? (choisi ? `Magasins : ${choisi.magasins.map((m) => m.nom).join(', ')}` : undefined) : 'Tous les franchisés ont déjà un accès.'}>
        {candidats.map((f) => <MenuItem key={f.nom} value={f.nom} sx={{ minHeight: 48 }}>{f.nom}</MenuItem>)}
      </TextField>
      <TextField required label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth />
      <ChampDate label="Dernier jour d’accès" value={fin} onChange={(e) => setFin(e.target.value)} fullWidth helperText="Vide : accès sans date de fin." />
    </Fenetre>
  )
}

// Panneau d'un compte : rôle, fin d'accès, mot de passe, couper ou rouvrir, supprimer
function FicheCompte({ reseau, directeur, u, nom: titre, onFermer }: { reseau: Reseau; directeur: boolean; u: Utilisateur; nom: string; onFermer: (m?: string, annuler?: () => void) => void }) {
  const franchise = roleEffectif(u) === 'franchise'
  const coupe = u.role === 'sans_acces'
  const roleDepart = (ROLES_COLLABORATEURS.some((r) => r.role === roleEffectif(u)) ? roleEffectif(u) : 'coach') as RoleCollaborateur
  const [role, setRole] = useState<RoleCollaborateur>(roleDepart)
  const [nom, setNom] = useState(coupe ? u.nomAvant : u.nom)
  const [fin, setFin] = useState(u.fin)
  const [admin, setAdmin] = useState(u.administrateur)
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [identifiants, setIdentifiants] = useState('')
  const roleChange = !franchise && !coupe && (role !== roleEffectif(u) || nom !== u.nom)
  // Administrateur (0060) : désigné par le Directeur, seulement sur un RR, un Coach ou la Direction
  const adminPossible = directeur && !franchise && !coupe && ['rr', 'coach', 'direction'].includes(role)
  const adminChange = adminPossible ? admin !== u.administrateur : false
  const valide = franchise || coupe || nomValide(reseau, role, nom)
  const agir = async (action: () => Promise<string | void>, message: string, annuler?: () => void) => {
    setEnvoi(true); setErreur('')
    try { await action(); onFermer(message, annuler) } catch (e) { setErreur(messageUtilisateurs(e)) } finally { setEnvoi(false) }
  }
  if (identifiants) return <DialogIdentifiants nom={titre} email={u.email} motDePasse={identifiants} onFermer={() => onFermer(`Nouveau mot de passe provisoire pour ${titre}.`)} />
  return (
    <Fenetre titre={titre} ouvert onFermer={(m) => onFermer(m)} valide={valide} sansRechargement libelleSuppression={`Supprimer le compte ${u.email} ? La personne ne pourra plus se connecter, et le compte ne se récupère pas.`}
      supprimer={async () => { await supprimerCompteUtilisateur(u.userId); return `Compte de ${titre} supprimé.` }}
      enregistrer={async () => {
        if (roleChange) await definirRole(u.userId, role, nom)
        if (fin !== u.fin) await definirFinAcces(u.userId, fin)
        if (adminChange) await designerAdministrateur(u.userId, admin)
        if (adminChange && !roleChange && fin === u.fin) return admin ? `${titre} est Administrateur.` : `${titre} n’est plus Administrateur.`
        return roleChange ? `${nomAffiche(reseau, role, nom)} est ${libelleRoleCompte(role)}.` : fin !== u.fin ? (fin ? `Accès de ${titre} jusqu’au ${dateCourte(fin)}.` : `Accès de ${titre} sans date de fin.`) : ''
      }}>
      <Typography variant="body2" color="text.secondary">{`${u.email} · ${u.derniereConnexion ? `connecté le ${dateCourte(u.derniereConnexion)}` : 'jamais connecté'}`}</Typography>
      {coupe && <Alert severity="info">{u.roleAvant ? `Accès coupé. En le rouvrant, ${titre} retrouve son rôle : ${libelleRoleCompte(u.roleAvant)}.` : 'Accès coupé, sans rôle à rendre.'}</Alert>}
      {franchise && <MagasinsAcces reseau={reseau} u={u} modifiable={directeur && !coupe} />}
      {!franchise && !coupe && (
        <>
          <TextField select required label="Rôle" value={role} onChange={(e) => { setRole(e.target.value as RoleCollaborateur); setNom('') }} fullWidth>
            {rolesPermis(directeur).map((r) => <MenuItem key={r.role} value={r.role} sx={{ minHeight: 48 }}>{r.libelle}</MenuItem>)}
          </TextField>
          <ChampNom reseau={reseau} role={role} nom={nom} setNom={setNom} />
          {adminPossible && <FormControlLabel control={<Switch checked={admin} onChange={(e) => setAdmin(e.target.checked)} />}
            label="Administrateur : gère aussi les utilisateurs, les droits et les process" sx={{ minHeight: 48, m: 0 }} />}
        </>
      )}
      <ChampDate label="Dernier jour d’accès" value={fin} onChange={(e) => setFin(e.target.value)} fullWidth helperText="Vide : accès sans date de fin." />
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button variant="outlined" startIcon={<KeyOutlined />} disabled={envoi} onClick={async () => {
          setEnvoi(true); setErreur('')
          try { setIdentifiants(await nouveauMotDePasseCompte(u.userId)) } catch (e) { setErreur(messageUtilisateurs(e)) } finally { setEnvoi(false) }
        }} sx={{ minHeight: 48 }}>Nouveau mot de passe</Button>
        {coupe || etatCompte(u, reseau.jour) === 'termine'
          ? (u.roleAvant || !coupe) && <Button variant="outlined" startIcon={<LockOpenOutlined />} disabled={envoi} onClick={() => void agir(() => rouvrirAcces(u.userId), `Accès de ${titre} rouvert.`)} sx={{ minHeight: 48 }}>Rouvrir l’accès</Button>
          : <Button variant="outlined" color="error" startIcon={<LockOutlined />} disabled={envoi} onClick={() => void agir(() => couperAccesCompte(u.userId), `Accès de ${titre} coupé.`, () => void rouvrirAcces(u.userId))} sx={{ minHeight: 48 }}>Couper l’accès</Button>}
      </Box>
      {erreur && <Alert severity="error">{erreur}</Alert>}
    </Fenetre>
  )
}

// Magasins d'un accès franchisé (Joseph, 31/12/2026) : ils suivent les associés de chaque magasin. Chaque magasin mène
// à ses associés ; le Directeur rattache ou retire un magasin d'ici, ce qui inscrit ou fait sortir la personne des associés.
function MagasinsAcces({ reseau, u, modifiable }: { reseau: Reseau; u: Utilisateur; modifiable: boolean }) {
  const { recharger } = useReseau()
  const [magasins, setMagasins] = useState(u.magasins)
  const [ajout, setAjout] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [message, setMessage] = useState('')
  const [erreur, setErreur] = useState('')
  const possibles = reseau.magasins.filter((m) => m.franchise && !m.fermeture && !magasins.includes(m.nom))
  const changer = async (magasin: string, rattacher: boolean) => {
    setEnvoi(true); setErreur(''); setMessage('')
    try {
      setMagasins(await changerMagasinAcces(reseau, { userId: u.userId, franchise: u.franchise, magasins }, magasin, rattacher))
      setAjout('')
      setMessage(rattacher ? `${magasin} est rattaché : ${u.franchise} y est inscrit comme associé.` : `${magasin} est retiré : ${u.franchise} sort de ses associés aujourd’hui.`)
      await recharger()
    } catch { setErreur('Le changement n’a pas pu être enregistré. Réessaie dans un instant.') } finally { setEnvoi(false) }
  }
  return (
    <Box role="region" aria-label="Magasins de l’accès" sx={{ display: 'grid', gap: 1 }}>
      <Typography component="h3" variant="subtitle2" sx={{ fontWeight: 700 }}>Magasins</Typography>
      {magasins.length ? magasins.map((n) => (
        <Box key={n} sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 48 }}>
          <Link component={RouterLink} to={`${lienFiche(n)}?infos=1`} sx={{ mr: 'auto', fontWeight: 600 }}>{n}</Link>
          {modifiable && <Tooltip title="Retirer ce magasin"><span><IconButton aria-label={`Retirer ${n}`} disabled={envoi} onClick={() => void changer(n, false)} sx={{ width: 48, height: 48 }}><CloseOutlined /></IconButton></span></Tooltip>}
        </Box>
      )) : <Typography variant="body2" color="text.secondary">Aucun magasin rattaché.</Typography>}
      <Typography variant="body2" color="text.secondary">Ils suivent les associés de la fiche du magasin.</Typography>
      {modifiable && possibles.length > 0 && (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <TextField select label="Rattacher un autre magasin" value={ajout} onChange={(e) => setAjout(e.target.value)} sx={{ flex: '1 1 220px' }}>
            {possibles.map((m) => <MenuItem key={m.nom} value={m.nom} sx={{ minHeight: 48 }}>{m.nom}</MenuItem>)}
          </TextField>
          <Button variant="outlined" startIcon={<AddBusinessOutlined />} disabled={!ajout || envoi} onClick={() => void changer(ajout, true)} sx={{ minHeight: 56 }}>Rattacher</Button>
        </Box>
      )}
      {message && <Alert severity="success">{message}</Alert>}
      {erreur && <Alert severity="error">{erreur}</Alert>}
    </Box>
  )
}

// ── Droits : deux interrupteurs généraux, puis le tableau « qui voit, qui modifie quoi »
const TON_NIVEAU: Record<Niveau, Ton> = { tout: 'vert', perimetre: 'vert', siens: 'vert', lecture: 'gris', reperes: 'gris', admin: 'gris', non: 'type' }
function Droits({ signaler }: { signaler: (m: string) => void }) {
  const [i, setI] = useState<Interrupteurs | null | undefined>(undefined)
  const [erreur, setErreur] = useState('')
  useEffect(() => { lireInterrupteurs().then(setI).catch(() => setI(null)) }, [])
  const valeurs = i ?? INTERRUPTEURS_DEFAUT
  const regler = async (cle: CleDroit, actif: boolean) => {
    setErreur('')
    const avant = valeurs
    setI({ ...valeurs, [cle]: actif })
    try { await reglerDroit(cle, actif); signaler('Droit enregistré.') } catch (e) { setI(avant); setErreur(messageUtilisateurs(e)) }
  }
  const lignes = tableauDroits(valeurs)
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Paper variant="outlined" sx={{ p: 2, display: 'grid', gap: 1 }} role="region" aria-label="Interrupteurs du réseau">
        {i === undefined ? <Skeleton variant="rounded" height={48} /> : (
          <>
            <FormControlLabel disabled={i === null} control={<Switch checked={valeurs.controle_gestion_parametres} onChange={(e) => void regler('controle_gestion_parametres', e.target.checked)} />}
              label="Le contrôle de gestion modifie les paramètres des budgets" sx={{ minHeight: 48, m: 0 }} />
            {i === null && <Typography variant="body2" color="text.secondary">Ces réglages s’ouvrent dès que la mise à jour 0059 de la base est passée.</Typography>}
          </>
        )}
        {erreur && <Alert severity="error">{erreur}</Alert>}
      </Paper>
      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label="Qui voit, qui modifie quoi">
          <TableHead><TableRow><TableCell>Sujet</TableCell>{COLONNES_DROITS.map((c) => <TableCell key={c}>{c}</TableCell>)}</TableRow></TableHead>
          <TableBody>
            {lignes.map((l) => (
              <TableRow key={l.sujet}>
                <TableCell sx={{ fontWeight: 600 }}>{l.sujet}</TableCell>
                {l.niveaux.map((n, k) => <TableCell key={COLONNES_DROITS[k]}><Pastille ton={TON_NIVEAU[n]}>{LIBELLE_NIVEAU[n]}</Pastille></TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}

// ── Accès aux modules par rôle (Joseph, 30/12/2026, 0069) : cocher = ce rôle a accès au module (menu, recherche, adresse)
const LIBELLE_ROLE_MENU: Record<RoleMenu, string> = { directeur: 'Directeur de réseau', direction: 'Direction', rr: 'Responsable Régional', coach: 'Coach', franchise: 'Franchisé' }
function PagesVisibles({ reseau, signaler }: { reseau: Reseau; signaler: (m: string) => void }) {
  const { recharger } = useReseau()
  const [menus, setMenus] = useState<ReglagesMenus>(reseau.process?.menus ?? MENUS_DEFAUT)
  const [erreur, setErreur] = useState('')
  const changer = async (chemin: string, role: RoleMenu, voit: boolean) => {
    setErreur('')
    const avant = menus
    const caches = (menus[chemin] ?? []).filter((r) => r !== role)
    const suivant: ReglagesMenus = { ...menus, [chemin]: voit ? caches : [...caches, role] }
    setMenus(suivant)
    // Toutes les pages envoyées : une page décochée puis recochée reste visible, même la Gamme cachée par défaut
    const complet = Object.fromEntries(PAGES_MASQUABLES.map((p) => [p.chemin, suivant[p.chemin] ?? []])) as ReglagesMenus
    try { await reglerProcess('menus', complet); await recharger(); signaler(voit ? 'Accès au module ouvert.' : 'Accès au module retiré.') } catch (e) { setMenus(avant); setErreur(messageUtilisateurs(e)) }
  }
  return (
    <Box sx={{ display: 'grid', gap: 1, mt: 2 }}>
      <Typography variant="h3" sx={{ fontSize: '1rem', fontWeight: 700 }}>Accès aux modules</Typography>
      {erreur && <Alert severity="error">{erreur}</Alert>}
      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label="Accès aux modules par rôle">
          <TableHead><TableRow><TableCell>Module</TableCell>{ROLES_MENU.map((r) => <TableCell key={r} align="center">{LIBELLE_ROLE_MENU[r]}</TableCell>)}</TableRow></TableHead>
          <TableBody>
            {PAGES_MASQUABLES.map((p) => (
              <TableRow key={p.chemin}>
                <TableCell sx={{ fontWeight: 600 }}>{p.libelle}{p.franchise && p.franchise !== p.libelle ? <Typography component="span" variant="body2" color="text.secondary">{` · « ${p.franchise} » chez le franchisé`}</Typography> : null}</TableCell>
                {ROLES_MENU.map((r) => (
                  <TableCell key={r} align="center" padding="none">
                    {r === 'franchise' && !p.franchise
                      ? <Tooltip title="Module réservé à l’équipe : le franchisé n’y a jamais accès." describeChild enterTouchDelay={0}><span><Checkbox disabled checked={false} slotProps={{ input: { 'aria-label': `${p.libelle} · ${LIBELLE_ROLE_MENU[r]}` } }} /></span></Tooltip>
                      : <Checkbox checked={!(menus[p.chemin] ?? []).includes(r)} onChange={(e) => void changer(p.chemin, r, e.target.checked)}
                          slotProps={{ input: { 'aria-label': `${p.libelle} · ${LIBELLE_ROLE_MENU[r]}` } }} sx={{ width: 48, height: 48 }} />}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}

// ── Process : qui fait, qui valide, qui est prévenu (0060). Le budget garde sa validation ; seul le Coach se règle.
const LIBELLE_ROLE_PROCESS: Record<RoleOuverture, string> = { directeur: 'Directeur de réseau', rr: 'Responsable Régional', coach: 'Coach' }
const LIBELLE_ROLE_NOTIFICATION: Record<RoleNotification, string> = { porteur: 'Son porteur', directeur: 'Directeur de réseau', direction: 'Direction', rr: 'Responsable Régional', coach: 'Coach', administrateur: 'Administrateur', franchise: 'Franchisé' }
function LigneProcess({ quoi, children, large }: { quoi: string; children: ReactNode; large?: boolean }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: `${large ? 300 : 200}px 1fr` }, gap: { xs: 0.5, md: 2 }, alignItems: 'center', py: 1, borderTop: '1px solid', borderColor: 'divider' }}>
      <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{quoi}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2 }}>{children}</Box>
    </Box>
  )
}
function CarteProcess({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <Paper variant="outlined" component="section" aria-label={titre} sx={{ px: 2, pt: 1.5, pb: 0.5 }}>
      <Typography variant="h3" sx={{ fontSize: '1rem', fontWeight: 700, mb: 1 }}>{titre}</Typography>
      {children}
    </Paper>
  )
}
function Process({ reseau, signaler }: { reseau: Reseau; signaler: (m: string) => void }) {
  const { recharger } = useReseau()
  const [p, setP] = useState<ReglagesProcess>(reseau.process ?? PROCESS_DEFAUT)
  const [i, setI] = useState<Interrupteurs | null | undefined>(undefined)
  const [erreur, setErreur] = useState('')
  useEffect(() => { lireInterrupteurs().then(setI).catch(() => setI(null)) }, [])
  const enregistrer = async <K extends keyof ReglagesProcess>(cle: K, valeur: ReglagesProcess[K]) => {
    setErreur('')
    const avant = p
    setP({ ...p, [cle]: valeur })
    try { await reglerProcess(cle, valeur); await recharger(); signaler('Process enregistré.') } catch (e) { setP(avant); setErreur(messageUtilisateurs(e)) }
  }
  const coachValide = async (actif: boolean) => {
    setErreur('')
    const avant = i
    setI({ ...(i ?? INTERRUPTEURS_DEFAUT), coach_valide_budget: actif })
    try { await reglerDroit('coach_valide_budget', actif); signaler('Process enregistré.') } catch (e) { setI(avant); setErreur(messageUtilisateurs(e)) }
  }
  const basculer = <T extends string>(liste: T[], x: T, oui: boolean): T[] => (oui ? [...liste, x] : liste.filter((y) => y !== x))
  const caseRole = (libelle: string, coche: boolean, changer?: (oui: boolean) => void) => (
    <FormControlLabel key={libelle} disabled={!changer} control={<Checkbox checked={coche} onChange={(e) => changer?.(e.target.checked)} />} label={libelle} sx={{ minHeight: 48, m: 0 }} />
  )
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {erreur && <Alert severity="error">{erreur}</Alert>}
      <CarteProcess titre="Budget annuel">
        <LigneProcess quoi="Qui fait">
          <Typography variant="body2">Coach, Responsable Régional ou Directeur de réseau, discuté avec le franchisé</Typography>
        </LigneProcess>
        <LigneProcess quoi="Qui valide">
          {caseRole('Directeur de réseau', true)}
          {caseRole('Responsable Régional (ses magasins)', true)}
          {i === undefined ? <Skeleton variant="rounded" width={200} height={32} />
            : caseRole('Coach (ses magasins)', (i ?? INTERRUPTEURS_DEFAUT).coach_valide_budget, i === null ? undefined : (oui) => void coachValide(oui))}
        </LigneProcess>
        <LigneProcess quoi="Qui est prévenu">
          <Typography variant="body2" color="text.secondary">Commentaires et alertes du budget : voir Notifications</Typography>
        </LigneProcess>
      </CarteProcess>
      <CarteProcess titre="Ouvertures et reprises">
        <LigneProcess quoi="Qui fait">
          <Typography variant="body2">Le responsable de chaque étape, réglé avec les étapes dans Paramètres</Typography>
        </LigneProcess>
        <LigneProcess quoi="Qui valide">
          <Typography variant="body2" color="text.secondary">Pas de validation</Typography>
        </LigneProcess>
        <LigneProcess quoi="Prévenu d’un retard">
          {(['directeur', 'rr', 'coach'] as RoleOuverture[]).map((r) => caseRole(LIBELLE_ROLE_PROCESS[r], p.ouvertures.prevenus.includes(r),
            (oui) => void enregistrer('ouvertures', { prevenus: basculer(p.ouvertures.prevenus, r, oui) })))}
        </LigneProcess>
      </CarteProcess>
      <CarteProcess titre="Déploiements">
        <LigneProcess quoi="Qui fait">
          <TextField select size="small" label="Porteur par défaut" value={p.deploiements.porteur} sx={{ minWidth: 260, my: 0.5 }}
            onChange={(e) => void enregistrer('deploiements', { ...p.deploiements, porteur: e.target.value === 'rr' ? 'rr' : 'coach' })}>
            <MenuItem value="coach" sx={{ minHeight: 48 }}>Coach du magasin</MenuItem>
            <MenuItem value="rr" sx={{ minHeight: 48 }}>Responsable Régional du magasin</MenuItem>
          </TextField>
        </LigneProcess>
        <LigneProcess quoi="Qui valide">
          <Typography variant="body2" color="text.secondary">Pas de validation</Typography>
        </LigneProcess>
        <LigneProcess quoi="Prévenu d’un retard">
          {caseRole('Le porteur', true)}
          {(['rr', 'directeur'] as RoleDeploiement[]).map((r) => caseRole(LIBELLE_ROLE_PROCESS[r], p.deploiements.prevenus.includes(r),
            (oui) => void enregistrer('deploiements', { ...p.deploiements, prevenus: basculer(p.deploiements.prevenus, r, oui) })))}
        </LigneProcess>
      </CarteProcess>
      <CarteProcess titre="Notifications">
        <LigneProcess large quoi="Tâche confiée">
          <Typography variant="body2">La personne à qui elle est confiée</Typography>
        </LigneProcess>
        <LigneProcess large quoi="Mention ou réponse dans le carnet">
          <Typography variant="body2">La personne citée ou qui suit la discussion</Typography>
        </LigneProcess>
        <LigneProcess large quoi="Étape d’ouverture ou de déploiement en retard">
          <Typography variant="body2" color="text.secondary">Réglé dans Ouvertures et reprises, et dans Déploiements</Typography>
        </LigneProcess>
        {EVENEMENTS_NOTIFICATION.map((e) => (
          <LigneProcess large key={e.cle} quoi={e.libelle}>
            <Box role="group" aria-label={e.libelle} sx={{ display: 'contents' }}>
              {(e.permis.includes('porteur') ? ['porteur' as const, ...ROLES_NOTIFICATION] : ROLES_NOTIFICATION).map((r) => e.permis.includes(r)
                ? caseRole(LIBELLE_ROLE_NOTIFICATION[r], p.notifications[e.cle].includes(r),
                  (oui) => void enregistrer('notifications', { ...p.notifications, [e.cle]: basculer(p.notifications[e.cle], r, oui) }))
                // Rôle sans accès à l'information : case grisée, la raison au survol (ou au toucher sur téléphone)
                : <Tooltip key={r} title={raisonNonPropose(e, r)} describeChild enterTouchDelay={0}><span>{caseRole(LIBELLE_ROLE_NOTIFICATION[r], false)}</span></Tooltip>)}
            </Box>
          </LigneProcess>
        ))}
      </CarteProcess>
    </Box>
  )
}

// ── Journal des accès : qui a ouvert, changé ou coupé quel compte, et quand
function JournalAcces() {
  const [l, setL] = useState<EntreeJournal[] | null | undefined>(undefined)
  useEffect(() => { lireJournal().then(setL).catch(() => setL(null)) }, [])
  if (l === undefined) return <Skeleton variant="rounded" height={240} />
  if (l === null) return <EmptyState icone={<HistoryOutlined />} titre="Journal pas encore activé" texte="Il s’ouvre dès que la mise à jour 0059 de la base est passée." />
  if (!l.length) return <EmptyState icone={<HistoryOutlined />} titre="Aucun changement d’accès" texte="Chaque ouverture, changement de rôle, coupure ou fin d’accès s’inscrira ici." />
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Journal des accès">
        <TableHead><TableRow><TableCell>Quand</TableCell><TableCell>Par</TableCell><TableCell>Action</TableCell><TableCell>Compte</TableCell><TableCell>Détail</TableCell></TableRow></TableHead>
        <TableBody>
          {l.map((e) => (
            <TableRow key={e.id}>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>{dateHeure(e.le)}</TableCell>
              <TableCell>{e.par || 'Système'}</TableCell>
              <TableCell sx={{ fontWeight: 600 }}>{e.action}</TableCell>
              <TableCell>{e.cible || '—'}</TableCell>
              <TableCell sx={{ color: 'text.secondary' }}>{e.detail}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}
