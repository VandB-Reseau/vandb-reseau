// Déploiements du réseau (Joseph, 07/12/2026) : concept 2.0, corners, équipements… Une entrée du menu, une carte par
// chantier (avancement, retards, date visée), puis la fiche du chantier : ses magasins et leur étape, le planning sur PC,
// l'impact sur le chiffre avant et après la mise en place. Le Directeur crée les chantiers (magasins concernés, étapes,
// dates, partage avec les franchisés) ; l'équipe date les étapes et choisit le porteur sur ses magasins.
import { useMemo, useRef, useState } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Card from '@mui/material/Card'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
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
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined'
import ArrowUpwardOutlined from '@mui/icons-material/ArrowUpwardOutlined'
import CallMergeOutlined from '@mui/icons-material/CallMergeOutlined'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import EventOutlined from '@mui/icons-material/EventOutlined'
import RocketLaunchOutlined from '@mui/icons-material/RocketLaunchOutlined'
import { PageHeader } from '../components/PageHeader'
import { AvecReseau } from '../components/EtatDonnees'
import { EmptyState } from '../components/EmptyState'
import { Onglets } from '../components/Onglets'
import { OngletsSante, SousOnglets } from '../components/OngletsParc'
import { CarteLignes, Initiales, LigneCompacte, Pastille, Puces, TitreSection } from '../components/Social'
import { Fenetre } from '../components/EditionEquipe'
import { ChampDate } from '../components/ChampDate'
import { BarreSelection, CaseEntete, CaseLigne, useSelection } from '../components/Selection'
import { useMessageAnnulable } from '../components/Annulable'
import { EffacerTriFiltres, Entete, LigneSansResultat, useTableau, type ColonneTri } from '../components/TableauTri'
import { TableauDeploiements } from './SanteParc'
import { useAuth } from '../auth/AuthContext'
import { useDroits } from '../auth/Droits'
import { useReseau } from '../data/ReseauContext'
import { porteursDu } from '../data/actions'
import { coachA } from '../data/charge'
import { enregistrerAvancement, enregistrerChantier, enregistrerRegroupement, restaurerDeploiements } from '../data/chargement'
import { formatPourcent, decalerMois, libelleMois, libelleMoisCourt } from '../data/chiffres'
import { adhesionDe, chantierDuVolet, groupesVolets, chantierProche, datesEtapes, etapesParDefaut, libelleEtape, nomCommun, nomDuVolet, rangerParVolet, voletsDe, libelleAdhesion, raisonsAttente, tonAdhesion, impactChantier, IMPACT_MINIMUM, IMPACT_MOIS, libelleEtatMagasin, magasinsDuChantier, nouvelId, resumeChantier, suiviMagasin, tonEtatMagasin, type EtatMagasin, type ResumeChantier, type SuiviMagasin } from '../data/deploiements'
import { magasinsDu } from '../data/perimetre'
import type { Magasin, Reseau } from '../data/modele'
import type { Adhesion, AdhesionChantier, DatesEtape, Deploiements, EtapeChantier, Thematique } from '../data/sante'
import { dateCourte, lienFiche } from '../lib/format'

type Vue = 'chantiers' | 'magasins'
type VueChantier = 'magasins' | 'planning' | 'impact'

export function Deploiements() {
  return <AvecReseau>{(reseau) => <Contenu reseau={reseau} />}</AvecReseau>
}

// Écrire l'avancement : l'équipe (Directeur, RR, Coach) ; créer un chantier : le Directeur
function useDroitsDeploiements() {
  const { profil } = useAuth()
  const { referentiels } = useDroits()
  const role = profil?.role ?? ''
  return { avancement: ['directeur', 'rr', 'coach'].includes(role), chantiers: role === 'directeur' && referentiels }
}

function Contenu({ reseau }: { reseau: Reseau }) {
  const [params, setParams] = useSearchParams()
  const droits = useDroitsDeploiements()
  const { signaler, bandeau } = useMessageAnnulable()
  const { recharger } = useReseau()
  const [edition, setEdition] = useState<Thematique | null | undefined>(undefined)
  const [ajoutVolet, setAjoutVolet] = useState('')
  const [regrouper, setRegrouper] = useState(false)
  const id = params.get('chantier')
  const t = id ? reseau.deploiements.thematiques.find((x) => x.id === id) : undefined
  const vue: Vue = params.get('vue') === 'magasins' ? 'magasins' : 'chantiers'
  const fermer = (msg?: string) => { setEdition(undefined); setAjoutVolet(''); if (msg) signaler(msg) }
  // Garde-fou : le nom saisi ressemble à un chantier existant, on y ajoute un volet plutôt que d'en créer un autre
  const versVolet = (t: Thematique, nom: string) => { setAjoutVolet(nomDuVolet(nom.trim(), t.libelle)); setEdition(t) }
  const panneau = edition !== undefined && <PanneauChantier key={edition?.id ?? 'nouveau'} chantier={edition} ajoutVolet={ajoutVolet} versVolet={versVolet}
    onFermer={(msg, supprime) => { fermer(msg); if (supprime) setParams({}, { replace: true }) }} />
  const panneauRegrouper = regrouper && <PanneauRegrouper reseau={reseau} onFermer={(msg, avant) => {
    setRegrouper(false)
    if (msg) signaler(msg, avant ? () => { void restaurerDeploiements(avant).then(recharger, () => signaler('Le regroupement n’a pas pu être annulé. Réessaie dans un instant.')) } : undefined)
  }} />

  if (t) {
    return (
      <>
        <FicheChantier reseau={reseau} t={t} droits={droits} modifier={() => setEdition(t)} signaler={signaler} retour={() => setParams({}, { replace: false })} />
        {panneau}
        {bandeau}
      </>
    )
  }
  const chantiers = reseau.deploiements.thematiques
  return (
    <Box>
      <PageHeader titre="Santé du parc" sousTitre={`${chantiers.length} chantier${chantiers.length > 1 ? 's' : ''} en déploiement`}
        actions={droits.chantiers ? <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {chantiers.length > 1 && <Button variant="outlined" startIcon={<CallMergeOutlined />} onClick={() => setRegrouper(true)} sx={{ minHeight: 48 }}>Regrouper</Button>}
          <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setEdition(null)} sx={{ minHeight: 48 }}>Nouveau chantier</Button>
        </Box> : undefined} />
      <OngletsSante valeur="deploiements" />
      <SousOnglets valeur={vue} onChange={(v) => setParams(v === 'chantiers' ? {} : { vue: v }, { replace: true })} libelle="Déploiements" rubriques={[
        { vue: 'chantiers', libelle: 'Chantiers' },
        { vue: 'magasins', libelle: 'Par magasin' },
      ]} />
      <Box sx={{ mt: 2 }}>
        {vue === 'magasins' ? <TableauDeploiements reseau={reseau} /> : <ListeChantiers reseau={reseau} ouvrir={(c) => setParams({ chantier: c.id })} />}
      </Box>
      {panneau}
      {panneauRegrouper}
      {bandeau}
    </Box>
  )
}

// ── Cartes des chantiers ──
function BarreAvancement({ r, hauteur = 8 }: { r: ResumeChantier; hauteur?: number }) {
  const part = (n: number) => (r.total ? (n / r.total) * 100 : 0)
  return (
    <Box role="img" aria-label={`${r.termines} faits, ${r.encours} en cours, ${r.retard} en retard, ${r.afaire} à venir sur ${r.total}`}
      sx={{ display: 'flex', height: hauteur, borderRadius: hauteur / 2, overflow: 'hidden', bgcolor: 'action.hover' }}>
      <Box sx={{ width: `${part(r.termines)}%`, bgcolor: 'success.main' }} />
      <Box sx={{ width: `${part(r.encours)}%`, bgcolor: 'primary.light' }} />
      <Box sx={{ width: `${part(r.retard)}%`, bgcolor: 'error.main' }} />
    </Box>
  )
}

const periode = (t: Thematique) => (t.debut && t.cible ? `Du ${dateCourte(t.debut)} au ${dateCourte(t.cible)}` : t.cible ? `Pour le ${dateCourte(t.cible)}` : t.debut ? `Depuis le ${dateCourte(t.debut)}` : 'Sans date visée')

function ListeChantiers({ reseau, ouvrir }: { reseau: Reseau; ouvrir: (t: Thematique) => void }) {
  const lignes = useMemo(() => reseau.deploiements.thematiques.map((t) => ({ t, r: resumeChantier(reseau, t) }))
    // En retard d'abord, puis les moins avancés ; les chantiers finis à la fin
    .sort((a, b) => Number(a.r.pct === 100) - Number(b.r.pct === 100) || b.r.retard - a.r.retard || a.r.pct - b.r.pct), [reseau])
  if (!lignes.length) return <EmptyState icone={<RocketLaunchOutlined />} titre="Aucun chantier de déploiement" texte="Un chantier suit la mise en place d’un concept, d’un corner ou d’un équipement dans les magasins concernés." />
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' } }}>
      {lignes.map(({ t, r }) => (
        <Card key={t.id} component="article" aria-label={t.libelle} sx={{ display: 'flex' }}>
          <ButtonBase onClick={() => ouvrir(t)} aria-label={`Ouvrir ${t.libelle}`} sx={{ display: 'block', textAlign: 'left', width: '100%', p: 2, fontFamily: 'inherit', '&:hover': { bgcolor: 'action.hover' } }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 1 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography component="h2" sx={{ fontWeight: 700, fontSize: '1.0625rem' }} noWrap>{t.libelle}</Typography>
                <Typography variant="body2" color="text.secondary">{periode(t)}</Typography>
              </Box>
              {r.retard > 0 ? <Pastille ton="rouge">{r.retard} en retard</Pastille> : r.total && r.pct === 100 ? <Pastille ton="vert">Fait</Pastille> : null}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 0.75 }}>
              <Typography sx={{ fontSize: '1.75rem', fontWeight: 700, lineHeight: 1.1 }}>{r.pct} %</Typography>
              <Typography variant="body2" color="text.secondary">{r.termines} magasin{r.termines > 1 ? 's' : ''} sur {r.total}</Typography>
            </Box>
            <BarreAvancement r={r} />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {[r.encours && `${r.encours} en cours`, r.afaire && `${r.afaire} à venir`, r.prochaine && `prochaine étape le ${dateCourte(r.prochaine)}`, voletsDe(t).length > 1 && `${voletsDe(t).length} volets`, t.etapes?.length && `${t.etapes.length} étapes`].filter(Boolean).join(' · ') || 'Aucune étape à venir'}
            </Typography>
          </ButtonBase>
        </Card>
      ))}
    </Box>
  )
}

// ── Fiche d'un chantier ──
const FILTRES: { v: 'tous' | EtatMagasin; libelle: string }[] = [
  { v: 'tous', libelle: 'Tous' }, { v: 'retard', libelle: 'En retard' }, { v: 'encours', libelle: 'En cours' }, { v: 'afaire', libelle: 'À venir' }, { v: 'termine', libelle: 'Fait' },
]
type FiltreAdhesion = 'toutes' | Adhesion | 'aucune'
const FILTRES_ADHESION: { v: FiltreAdhesion; libelle: string }[] = [
  { v: 'toutes', libelle: 'Toute adhésion' }, { v: 'partant', libelle: 'Partant' }, { v: 'attente', libelle: 'En attente' }, { v: 'reticent', libelle: 'Réticent' }, { v: 'aucune', libelle: 'Non renseignée' },
]
const filtreAdhesionDe = (s: SuiviMagasin): FiltreAdhesion => s.adhesion.adhesion ?? 'aucune'
const ORDRE_ADHESION: FiltreAdhesion[] = ['partant', 'attente', 'reticent', 'aucune']
const RANG_ETAT: Record<EtatMagasin, number> = { retard: 0, encours: 1, afaire: 2, termine: 3 }
// Adhésion lue d'un coup d'œil : « En attente · Financement »
const texteAdhesion = (a: AdhesionChantier) => (a.adhesion ? [libelleAdhesion[a.adhesion], a.raison].filter(Boolean).join(' · ') : '')
// Date cible propre au magasin, sinon rien (celle du chantier est déjà dans l'en-tête)
const cibleMagasin = (s: SuiviMagasin) => (s.adhesion.cible ? dateCourte(s.adhesion.cible) : '')

function FicheChantier({ reseau, t, droits, modifier, signaler, retour }: { reseau: Reseau; t: Thematique; droits: { avancement: boolean; chantiers: boolean }; modifier: () => void; signaler: (m: string) => void; retour: () => void }) {
  const surPC = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const [vue, setVue] = useState<VueChantier>('magasins')
  // Volets (Joseph, 11/12/2026) : un seul chantier, filtré au besoin sur l'un de ses volets
  const volets = voletsDe(t)
  const [volet, setVolet] = useState('')
  const voletVu = volets.includes(volet) ? volet : ''
  const tv = useMemo(() => (voletVu ? chantierDuVolet(t, voletVu) : t), [t, voletVu])
  const suivis = useMemo(() => magasinsDuChantier(reseau, tv).map((m) => suiviMagasin(reseau, m, tv)), [reseau, tv])
  const r = resumeChantier(reseau, t, useMemo(() => magasinsDuChantier(reseau, t).map((m) => suiviMagasin(reseau, m, t)), [reseau, t]))
  const parVolet = useMemo(() => volets.map((v) => ({ v, r: resumeChantier(reseau, chantierDuVolet(t, v)) })), [reseau, t, volets.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  const chiffre = (libelle: string, n: number, couleur: string) => (
    <Box>
      <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: couleur, lineHeight: 1.2 }}>{n}</Typography>
      <Typography variant="body2" color="text.secondary">{libelle}</Typography>
    </Box>
  )
  const vueVisible = vue === 'planning' && !surPC ? 'magasins' : vue
  return (
    <Box>
      <Button startIcon={<ArrowBackOutlined />} onClick={retour} sx={{ minHeight: 48, mb: 0.5, ml: -1 }}>Tous les chantiers</Button>
      <PageHeader titre={t.libelle} sousTitre={periode(t)}
        actions={droits.chantiers ? <Button variant="outlined" startIcon={<EditOutlined />} onClick={modifier} sx={{ minHeight: 48 }}>Modifier</Button> : undefined} />
      {t.description && <Typography color="text.secondary" sx={{ mb: 2, whiteSpace: 'pre-line' }}>{t.description}</Typography>}
      <Card component="section" aria-label="Avancement du chantier" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(5, minmax(0, 1fr))' }, gap: 2, mb: 1.5 }}>
          <Box>
            <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.2 }}>{r.pct} %</Typography>
            <Typography variant="body2" color="text.secondary">{r.total} magasin{r.total > 1 ? 's' : ''} concerné{r.total > 1 ? 's' : ''}</Typography>
          </Box>
          {chiffre('Faits', r.termines, 'success.main')}
          {chiffre('En cours', r.encours, 'text.primary')}
          {chiffre('En retard', r.retard, r.retard ? 'error.main' : 'text.primary')}
          {chiffre('À venir', r.afaire, 'text.primary')}
        </Box>
        <BarreAvancement r={r} hauteur={10} />
        {parVolet.length > 1 && (
          <Box role="list" aria-label="Avancement par volet" sx={{ display: 'grid', gap: 1, mt: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(auto-fill, minmax(240px, 1fr))' } }}>
            {parVolet.map(({ v, r: rv }) => (
              <ButtonBase key={v} role="listitem" onClick={() => setVolet(voletVu === v ? '' : v)} aria-label={`Volet ${v} : ${rv.pct} %`}
                sx={{ display: 'block', textAlign: 'left', p: 1, borderRadius: 1, minHeight: 48, fontFamily: 'inherit', bgcolor: voletVu === v ? 'action.selected' : undefined, '&:hover': { bgcolor: 'action.hover' } }}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'baseline', mb: 0.5 }}>
                  <Typography sx={{ fontWeight: 600, flex: 1, minWidth: 0 }} noWrap>{v}</Typography>
                  <Typography variant="body2" color="text.secondary">{rv.pct} % · {rv.termines} sur {rv.total}{rv.retard ? ` · ${rv.retard} en retard` : ''}</Typography>
                </Box>
                <BarreAvancement r={rv} hauteur={6} />
              </ButtonBase>
            ))}
          </Box>
        )}
        {t.franchise && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Partagé avec les franchisés concernés</Typography>}
      </Card>
      <Onglets valeur={vueVisible} onChange={setVue} libelle={`Parties de ${t.libelle}`} rubriques={[
        { vue: 'magasins' as const, libelle: 'Magasins', icone: <RocketLaunchOutlined /> },
        ...(surPC ? [{ vue: 'planning' as const, libelle: 'Planning', icone: <EventOutlined /> }] : []),
        { vue: 'impact' as const, libelle: 'Impact sur le chiffre', court: 'Impact', icone: <EventOutlined /> },
      ]} />
      {volets.length > 1 && vueVisible !== 'impact' && (
        <Box sx={{ mt: 2 }}>
          <Puces label="Filtrer par volet" valeur={voletVu} onChange={setVolet} options={[{ v: '', libelle: 'Tous les volets' }, ...volets.map((v) => ({ v, libelle: v }))]} />
        </Box>
      )}
      <Box sx={{ mt: 2 }}>
        {vueVisible === 'magasins' && <MagasinsChantier key={voletVu} reseau={reseau} t={tv} complet={t} suivis={suivis} ecrire={droits.avancement} signaler={signaler} />}
        {vueVisible === 'planning' && <Planning reseau={reseau} t={tv} suivis={suivis} />}
        {vueVisible === 'impact' && <Impact reseau={reseau} t={t} />}
      </Box>
    </Box>
  )
}

function MagasinsChantier({ reseau, t, complet, suivis, ecrire, signaler }: { reseau: Reseau; t: Thematique; complet: Thematique; suivis: SuiviMagasin[]; ecrire: boolean; signaler: (m: string) => void }) {
  const surPC = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const [filtre, setFiltre] = useState<'tous' | EtatMagasin>('tous')
  const [filtreAdh, setFiltreAdh] = useState<FiltreAdhesion>('toutes')
  const [ouvert, setOuvert] = useState<Magasin | null>(null)
  const [dater, setDater] = useState(false)
  const triees = useMemo(() => [...suivis].sort((a, b) => RANG_ETAT[a.etat] - RANG_ETAT[b.etat] || (a.prevue || '9999').localeCompare(b.prevue || '9999') || a.m.nom.localeCompare(b.m.nom, 'fr')), [suivis])
  // Téléphone : puces d'état et d'adhésion ; PC : tri et filtre dans l'en-tête des colonnes, comme les autres tableaux (Joseph, 08/12/2026)
  const surTelephone = triees.filter((s) => (filtre === 'tous' || s.etat === filtre) && (filtreAdh === 'toutes' || filtreAdhesionDe(s) === filtreAdh))
  const avecEtapes = !!t.etapes?.length
  const etape = (s: SuiviMagasin) => (s.etat === 'termine' ? `Fait${s.fin ? ` le ${dateCourte(s.fin)}` : ''}` : (s.courante ? libelleEtape(s.courante) : undefined) ?? (reseau.deploiements.valeurs[s.m.nom]?.[t.id] || 'Non renseigné'))
  const prevueLe = (s: SuiviMagasin) => (s.etat === 'termine' ? null : s.retards.length ? s.retards[0].prevu : s.prevue || null)
  const colonnes = useMemo<ColonneTri<SuiviMagasin>[]>(() => [
    { cle: 'magasin', libelle: 'Magasin', valeur: (s) => s.m.nom },
    { cle: 'porteur', libelle: 'Porteur', valeur: (s) => s.porteur || null },
    { cle: 'etat', libelle: avecEtapes ? 'Étape en cours' : 'État', valeur: (s) => (s.etat === 'termine' ? 'Fait' : etape(s)) },
    { cle: 'prevue', libelle: 'Prévue le', valeur: prevueLe, texte: (s) => { const d = prevueLe(s); return d ? libelleMois(d.slice(0, 7)) : '' }, filtre: 'liste', ordreFiltre: 'valeur', premier: 'asc' },
    { cle: 'adhesion', libelle: 'Adhésion', valeur: (s) => ORDRE_ADHESION.indexOf(filtreAdhesionDe(s)), texte: (s) => (s.adhesion.adhesion ? libelleAdhesion[s.adhesion.adhesion] : 'Non renseignée'), filtre: 'liste', ordreFiltre: 'valeur', premier: 'asc' },
    { cle: 'cible', libelle: 'Date cible', valeur: (s) => s.adhesion.cible || null, texte: (s) => (s.adhesion.cible ? libelleMois(s.adhesion.cible.slice(0, 7)) : ''), filtre: 'liste', ordreFiltre: 'valeur', premier: 'asc' },
    ...(avecEtapes ? [{ cle: 'etapes', libelle: 'Étapes', valeur: (s: SuiviMagasin) => s.faites, filtre: false as const }] : []),
    { cle: 'statut', libelle: 'Statut', valeur: (s) => RANG_ETAT[s.etat], texte: (s) => libelleEtatMagasin[s.etat], filtre: 'liste', ordreFiltre: 'valeur', premier: 'asc' },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [reseau, t, avecEtapes])
  const tab = useTableau(triees, colonnes, { memoire: `deploiement:${t.id}` })
  const visibles = surPC ? tab.lignes : surTelephone
  const cles = useMemo(() => visibles.map((s) => s.m.nom), [visibles])
  const sel = useSelection(cles)
  if (!suivis.length) return <EmptyState icone={<RocketLaunchOutlined />} titre="Aucun magasin concerné" texte="Les magasins concernés se choisissent en modifiant le chantier." taille="carte" />
  return (
    <>
      {!surPC && (
        <>
          <Puces label="Filtrer les magasins" valeur={filtre} onChange={setFiltre} options={FILTRES.map((f) => ({ ...f, libelle: `${f.libelle} · ${f.v === 'tous' ? suivis.length : suivis.filter((s) => s.etat === f.v).length}` }))} />
          <Box sx={{ mt: 1 }}>
            <Puces label="Filtrer par adhésion" valeur={filtreAdh} onChange={setFiltreAdh} options={FILTRES_ADHESION.filter((f) => f.v === 'toutes' || f.v === filtreAdh || suivis.some((s) => filtreAdhesionDe(s) === f.v))
              .map((f) => ({ ...f, libelle: f.v === 'toutes' ? f.libelle : `${f.libelle} · ${suivis.filter((s) => filtreAdhesionDe(s) === f.v).length}` }))} />
          </Box>
        </>
      )}
      <Box sx={{ mt: surPC ? 0 : 1.5 }}>
        {surPC ? (
          <>
            {tab.modifie && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, minHeight: 40, flexWrap: 'wrap' }}>
                {tab.nbFiltres > 0 && <Typography variant="body2" color="text.secondary">{`${tab.lignes.length} magasin${tab.lignes.length > 1 ? 's' : ''} sur ${tab.total}`}</Typography>}
                <EffacerTriFiltres t={tab} />
              </Box>
            )}
            {ecrire && avecEtapes && (
              <BarreSelection s={sel} quoi="magasin sélectionné">
                <Button variant="contained" startIcon={<EventOutlined />} onClick={() => setDater(true)} sx={{ minHeight: 40 }}>Dater une étape</Button>
              </BarreSelection>
            )}
            <TableContainer component={Card}>
              <Table size="small" aria-label={`Magasins de ${t.libelle}`}>
                <TableHead>
                  <TableRow>
                    {ecrire && avecEtapes && <TableCell padding="checkbox"><CaseEntete s={sel} /></TableCell>}
                    {colonnes.map((c) => <Entete key={c.cle} t={tab} cle={c.cle} align={c.cle === 'etapes' || c.cle === 'statut' ? 'right' : undefined} />)}
                  </TableRow>
                </TableHead>
                <TableBody>
                  <LigneSansResultat t={tab} colSpan={colonnes.length + (ecrire && avecEtapes ? 1 : 0)} quoi="Aucun magasin ne correspond" />
                  {visibles.map((s) => (
                    <TableRow key={s.m.nom} hover onClick={ecrire ? () => setOuvert(s.m) : undefined} sx={{ cursor: ecrire ? 'pointer' : undefined, height: 48 }}>
                      {ecrire && avecEtapes && <TableCell padding="checkbox"><CaseLigne s={sel} cle={s.m.nom} nom={s.m.nom} /></TableCell>}
                      <TableCell sx={{ fontWeight: 600 }}><Box component={RouterLink} to={lienFiche(s.m.nom)} onClick={(e) => e.stopPropagation()} sx={{ color: 'inherit' }}>{s.m.nom}</Box>
                        {s.adhesion.commentaire && <Typography variant="body2" color="text.secondary" title={s.adhesion.commentaire} sx={{ fontWeight: 400, maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.adhesion.commentaire}</Typography>}
                      </TableCell>
                      <TableCell>{s.porteur || '—'}</TableCell>
                      <TableCell>{etape(s)}</TableCell>
                      <TableCell sx={{ color: s.retards.length ? 'error.main' : undefined, fontWeight: s.retards.length ? 600 : undefined }}>{s.etat === 'termine' ? '—' : s.retards.length ? dateCourte(s.retards[0].prevu) : s.prevue ? dateCourte(s.prevue) : '—'}</TableCell>
                      <TableCell>{s.adhesion.adhesion ? (
                        <Box sx={{ display: 'grid', justifyItems: 'start', gap: 0.25 }}>
                          <Pastille ton={tonAdhesion[s.adhesion.adhesion]}>{libelleAdhesion[s.adhesion.adhesion]}</Pastille>
                          {s.adhesion.raison && <Typography variant="body2" color="text.secondary">{s.adhesion.raison}</Typography>}
                        </Box>
                      ) : '—'}</TableCell>
                      <TableCell sx={{ color: s.adhesion.cible && s.etat !== 'termine' && s.adhesion.cible < reseau.jour ? 'error.main' : undefined }}>{cibleMagasin(s) || '—'}</TableCell>
                      {avecEtapes && <TableCell align="right">{s.faites} / {s.total}</TableCell>}
                      <TableCell align="right"><Pastille ton={tonEtatMagasin[s.etat]}>{libelleEtatMagasin[s.etat]}</Pastille></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </>
        ) : (
          !visibles.length ? <EmptyState titre="Aucun magasin dans ce filtre" texte="Choisis un autre filtre pour voir les magasins du chantier." taille="ligne" /> : <CarteLignes label={`Magasins de ${t.libelle}`}>
            {visibles.map((s) => (
              <LigneCompacte key={s.m.nom} avatar={<Initiales nom={s.m.nom} />} titre={s.m.nom} onClick={ecrire ? () => setOuvert(s.m) : undefined} lien={ecrire ? undefined : lienFiche(s.m.nom)}
                detail={<>
                  {[etape(s), s.etat !== 'termine' && s.prevue && `prévue le ${dateCourte(s.prevue)}`, s.porteur].filter(Boolean).join(' · ')}
                  {(s.adhesion.adhesion || s.adhesion.cible) && <><br />{[texteAdhesion(s.adhesion), cibleMagasin(s) && `cible le ${cibleMagasin(s)}`].filter(Boolean).join(' · ')}</>}
                  {s.adhesion.commentaire && <><br />{s.adhesion.commentaire}</>}
                </>}
                fin={<Pastille ton={tonEtatMagasin[s.etat]}>{libelleEtatMagasin[s.etat]}</Pastille>} />
            ))}
          </CarteLignes>
        )}
      </Box>
      {ouvert && <PanneauAvancement reseau={reseau} t={complet} m={ouvert} onFermer={(msg) => { setOuvert(null); if (msg) signaler(msg) }} />}
      {dater && <PanneauDater reseau={reseau} t={t} magasins={sel.liste} onFermer={(msg) => { setDater(false); if (msg) { sel.vider(); signaler(msg) } }} />}
    </>
  )
}

// Étapes et porteur d'un magasin : dates prévues et faites, une ligne par étape
function PanneauAvancement({ reseau, t, m, onFermer }: { reseau: Reseau; t: Thematique; m: Magasin; onFermer: (msg?: string) => void }) {
  const [dates, setDates] = useState<Record<string, DatesEtape>>(() => ({ ...datesEtapes(reseau, m.nom, t) }))
  const enPlace = reseau.deploiements.porteurs?.[m.nom]?.[t.id] ?? ''
  const [porteur, setPorteur] = useState(enPlace)
  const porteurs = porteursDu(reseau, m.nom)
  const changer = (id: string, champ: keyof DatesEtape, v: string) => setDates((d) => ({ ...d, [id]: { ...d[id], [champ]: v || undefined } }))
  // Volet sans objet dans ce magasin : ses étapes ne comptent plus (dates effacées) ; concerné à nouveau : étapes à dater
  const voletConcerne = (etapes: EtapeChantier[], oui: boolean) => setDates((d) => ({ ...d, ...Object.fromEntries(etapes.map((e) => [e.id, oui ? {} : { na: true }])) }))
  const parDefaut = coachA(m, reseau.jour) || m.rr?.nom || ''
  const [adh, setAdh] = useState<AdhesionChantier>(() => ({ ...adhesionDe(reseau, m.nom, t) }))
  const autre = !!adh.raison && !raisonsAttente.includes(adh.raison)
  const [raisonLibre, setRaisonLibre] = useState(autre)
  return (
    <Fenetre titre={`${t.libelle} · ${m.nom}`} ouvert onFermer={onFermer} valide
      enregistrer={async () => {
        await enregistrerAvancement([{ magasin: m.nom, chantier: t.id, ...(t.etapes?.length ? { etapes: dates } : {}), porteur, adhesion: adh }], reseau.jour)
        return `Avancement de ${m.nom} enregistré.`
      }}>
      <TextField select label="Porteur" value={porteur} onChange={(e) => setPorteur(e.target.value)} helperText={porteur ? undefined : `Par défaut : ${parDefaut || 'personne'}`}>
        <MenuItem value="">Par défaut</MenuItem>
        {porteurs.map((p) => <MenuItem key={p.nom} value={p.nom}>{p.nom} · {p.role}</MenuItem>)}
      </TextField>
      <Box role="group" aria-label="Adhésion du magasin" sx={{ display: 'grid', gap: 1.5 }}>
        <Typography sx={{ fontWeight: 600 }}>Adhésion du magasin</Typography>
        <ToggleButtonGroup exclusive value={adh.adhesion ?? null} onChange={(_, v: Adhesion | null) => setAdh((a) => ({ ...a, adhesion: v ?? undefined }))} aria-label="Adhésion" sx={{ flexWrap: 'wrap' }}>
          {(['partant', 'attente', 'reticent'] as const).map((v) => <ToggleButton key={v} value={v} sx={{ minHeight: 48, px: 2 }}>{libelleAdhesion[v]}</ToggleButton>)}
        </ToggleButtonGroup>
        {adh.adhesion && adh.adhesion !== 'partant' && (
          <>
            <TextField select label="Raison" value={raisonLibre ? 'autre' : adh.raison ?? ''}
              onChange={(e) => { const v = e.target.value; setRaisonLibre(v === 'autre'); setAdh((a) => ({ ...a, raison: v === 'autre' ? (autre ? a.raison : '') : v })) }}>
              <MenuItem value="">Non précisée</MenuItem>
              {raisonsAttente.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
              <MenuItem value="autre">Autre raison</MenuItem>
            </TextField>
            {raisonLibre && <TextField label="Autre raison" value={adh.raison ?? ''} onChange={(e) => setAdh((a) => ({ ...a, raison: e.target.value }))} slotProps={{ htmlInput: { maxLength: 80 } }} />}
          </>
        )}
        <ChampDate label="Date cible du magasin" value={adh.cible ?? ''} onChange={(e) => setAdh((a) => ({ ...a, cible: e.target.value || undefined }))}
          helperText={adh.cible ? undefined : t.cible ? `Sinon celle du chantier : ${dateCourte(t.cible)}` : undefined} />
        <TextField label="Commentaire" multiline minRows={2} value={adh.commentaire ?? ''} onChange={(e) => setAdh((a) => ({ ...a, commentaire: e.target.value }))} slotProps={{ htmlInput: { maxLength: 500 } }} />
        {adh.le && <Typography variant="body2" color="text.secondary">Mis à jour le {dateCourte(adh.le)}</Typography>}
      </Box>
      {!t.etapes?.length ? (
        <Typography color="text.secondary">Ce chantier n’a pas d’étapes : son état se change dans la vue « Par magasin ».</Typography>
      ) : groupesVolets(t.etapes).map(({ volet, etapes }) => {
        const nonConcerne = etapes.every((e) => dates[e.id]?.na)
        return (
          <Box key={volet || 'sans-volet'} role="group" aria-label={volet ? `Volet ${volet}` : 'Étapes'} sx={{ display: 'grid', gap: 1.5 }}>
            {volet && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
                <Typography sx={{ fontWeight: 700, flex: 1 }}>{volet}</Typography>
                <FormControlLabel label="Concerné" sx={{ minHeight: 48, mr: 0 }} control={<Switch checked={!nonConcerne} onChange={(ev) => voletConcerne(etapes, ev.target.checked)} />} />
              </Box>
            )}
            {nonConcerne ? <Typography color="text.secondary">Volet sans objet pour ce magasin.</Typography> : etapes.map((e) => (
              <Box key={e.id} role="group" aria-label={e.libelle} sx={{ display: 'grid', gap: 1 }}>
                <Typography sx={{ fontWeight: 600 }}>{t.etapes!.indexOf(e) + 1}. {e.libelle}</Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
                  <ChampDate label="Prévue le" value={dates[e.id]?.prevu ?? ''} onChange={(ev) => changer(e.id, 'prevu', ev.target.value)} />
                  <ChampDate label="Faite le" value={dates[e.id]?.fait ?? ''} onChange={(ev) => changer(e.id, 'fait', ev.target.value)} slotProps={{ htmlInput: { max: reseau.jour } }} />
                </Box>
              </Box>
            ))}
          </Box>
        )
      })}
    </Fenetre>
  )
}

// Même date prévue (ou faite) pour une étape, sur tous les magasins sélectionnés
function PanneauDater({ reseau, t, magasins, onFermer }: { reseau: Reseau; t: Thematique; magasins: string[]; onFermer: (msg?: string) => void }) {
  const etapes = t.etapes ?? []
  const [etape, setEtape] = useState(etapes[0]?.id ?? '')
  const [champ, setChamp] = useState<keyof DatesEtape>('prevu')
  const [date, setDate] = useState('')
  return (
    <Fenetre titre={`Dater une étape · ${magasins.length} magasin${magasins.length > 1 ? 's' : ''}`} ouvert onFermer={onFermer} valide={!!etape && !!date}
      enregistrer={async () => {
        await enregistrerAvancement(magasins.map((nom) => {
          const d = { ...datesEtapes(reseau, nom, t) }
          d[etape] = { ...d[etape], [champ]: date }
          return { magasin: nom, chantier: t.id, etapes: d }
        }), reseau.jour)
        return `Étape datée sur ${magasins.length} magasin${magasins.length > 1 ? 's' : ''}.`
      }}>
      <TextField select label="Étape" value={etape} onChange={(e) => setEtape(e.target.value)} required>
        {etapes.map((e) => <MenuItem key={e.id} value={e.id}>{libelleEtape(e)}</MenuItem>)}
      </TextField>
      <ToggleButtonGroup exclusive value={champ} onChange={(_, v: keyof DatesEtape | null) => v && setChamp(v)} aria-label="Date à poser">
        <ToggleButton value="prevu" sx={{ minHeight: 48, px: 2 }}>Prévue</ToggleButton>
        <ToggleButton value="fait" sx={{ minHeight: 48, px: 2 }}>Faite</ToggleButton>
      </ToggleButtonGroup>
      <ChampDate label={champ === 'prevu' ? 'Prévue le' : 'Faite le'} value={date} onChange={(e) => setDate(e.target.value)} required slotProps={champ === 'fait' ? { htmlInput: { max: reseau.jour } } : undefined} />
    </Fenetre>
  )
}

// ── Planning (PC) : un magasin par ligne, les mois en colonnes, chaque étape à son mois ──
const MAX_MOIS = 18
function Planning({ reseau, t, suivis }: { reseau: Reseau; t: Thematique; suivis: SuiviMagasin[] }) {
  const etapes = t.etapes ?? []
  const lignes = suivis.map((s) => ({ s, dates: datesEtapes(reseau, s.m.nom, t) }))
  const toutes = lignes.flatMap((l) => Object.values(l.dates).flatMap((d) => [d.prevu, d.fait])).filter((d): d is string => !!d)
  if (t.debut) toutes.push(t.debut)
  if (t.cible) toutes.push(t.cible)
  if (!etapes.length || !toutes.length) return <EmptyState icone={<EventOutlined />} titre="Planning à construire" texte="Le planning se remplit quand les étapes du chantier ont des dates prévues dans les magasins." taille="carte" />
  toutes.sort()
  const debut = toutes[0].slice(0, 7)
  const mois: string[] = []
  for (let m = debut; m <= toutes[toutes.length - 1].slice(0, 7) && mois.length < MAX_MOIS; m = decalerMois(m, 1)) mois.push(m)
  const moisCourant = reseau.jour.slice(0, 7)
  const tri = lignes.sort((a, b) => (Object.values(a.dates).map((d) => d.prevu ?? d.fait ?? '').filter(Boolean).sort()[0] ?? '9999').localeCompare(Object.values(b.dates).map((d) => d.prevu ?? d.fait ?? '').filter(Boolean).sort()[0] ?? '9999'))
  const point = (e: EtapeChantier, i: number, d: DatesEtape | undefined) => {
    const fait = !!d?.fait
    const retard = !fait && !!d?.prevu && d.prevu < reseau.jour
    return (
      <Box key={e.id} component="span" title={`${libelleEtape(e)} · ${fait ? `faite le ${dateCourte(d!.fait!)}` : `prévue le ${dateCourte(d!.prevu!)}`}`}
        sx={{ display: 'inline-grid', placeItems: 'center', width: 22, height: 22, borderRadius: '50%', fontSize: 12, fontWeight: 700, color: fait || retard ? 'common.white' : 'text.primary',
          bgcolor: fait ? 'success.main' : retard ? 'error.main' : 'action.selected' }}>{i + 1}</Box>
    )
  }
  return (
    <>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{etapes.map((e, i) => `${i + 1}. ${libelleEtape(e)}`).join(' · ')}</Typography>
      <TableContainer component={Card}>
        <Table size="small" aria-label={`Planning de ${t.libelle}`} sx={{ '& td, & th': { px: 0.75 } }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ minWidth: 180, position: 'sticky', left: 0, zIndex: 1 }}>Magasin</TableCell>
              {mois.map((m) => <TableCell key={m} align="center" sx={{ minWidth: 64, fontWeight: m === moisCourant ? 700 : undefined }}>{libelleMoisCourt(m)}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {tri.map(({ s, dates }) => (
              <TableRow key={s.m.nom} sx={{ height: 48 }}>
                <TableCell sx={{ fontWeight: 600, position: 'sticky', left: 0, bgcolor: 'background.paper' }}>{s.m.nom}</TableCell>
                {mois.map((m) => (
                  <TableCell key={m} align="center" sx={{ bgcolor: m === moisCourant ? 'action.hover' : undefined, ...(t.cible && t.cible.slice(0, 7) === m ? { borderRight: '2px solid', borderRightColor: 'primary.main' } : {}) }}>
                    <Box sx={{ display: 'flex', gap: 0.25, justifyContent: 'center', flexWrap: 'wrap' }}>
                      {etapes.map((e, i) => { const d = dates[e.id]; const quand = d?.na ? undefined : d?.fait ?? d?.prevu; return quand && quand.slice(0, 7) === m ? point(e, i, d) : null })}
                    </Box>
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  )
}

// ── Impact sur le chiffre : avant et après la mise en place, face aux magasins qui ne l'ont pas ──
function Impact({ reseau, t }: { reseau: Reseau; t: Thematique }) {
  const i = useMemo(() => impactChantier(reseau, t), [reseau, t])
  const ligne = (libelle: string, avant: number | null, apres: number | null) => (
    <TableRow sx={{ height: 48 }}>
      <TableCell sx={{ fontWeight: 600 }}>{libelle}</TableCell>
      <TableCell align="right">{formatPourcent(avant)}</TableCell>
      <TableCell align="right">{formatPourcent(apres)}</TableCell>
      <TableCell align="right" sx={{ fontWeight: 700 }}>{avant !== null && apres !== null ? formatPourcent(apres - avant).replace(' %', ' pt') : '—'}</TableCell>
    </TableRow>
  )
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
      <Box sx={{ display: 'grid', gap: 2 }}>
        <Card sx={{ p: 2 }}>
          <Typography color="text.secondary" variant="body2">Gain estimé sur l’évolution du CA</Typography>
          {i.gain !== null ? (
            <Typography sx={{ fontSize: '2rem', fontWeight: 700, color: i.gain >= 0 ? 'success.main' : 'error.main' }}>{formatPourcent(i.gain).replace(' %', ' pt')}</Typography>
          ) : (
            <Typography sx={{ fontWeight: 700, mt: 0.5 }}>Pas encore assez de magasins pour conclure</Typography>
          )}
          <Typography variant="body2" color="text.secondary">
            {i.magasins.length} magasin{i.magasins.length > 1 ? 's' : ''} mesuré{i.magasins.length > 1 ? 's' : ''}{i.attente ? `, ${i.attente} en attente de ${IMPACT_MOIS} mois de recul` : ''} · {i.temoins} magasins témoins. Il en faut {IMPACT_MINIMUM} mesurés.
          </Typography>
        </Card>
        <TableContainer component={Card}>
          <Table size="small" aria-label="Évolution du CA face à l’an dernier">
            <TableHead>
              <TableRow>
                <TableCell>Évolution du CA face à l’an dernier</TableCell>
                <TableCell align="right">{IMPACT_MOIS} mois avant</TableCell>
                <TableCell align="right">{IMPACT_MOIS} mois après</TableCell>
                <TableCell align="right">Écart</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {ligne('Magasins déployés', i.avant, i.apres)}
              {ligne('Magasins témoins, mêmes mois', i.temoinsAvant, i.temoinsApres)}
            </TableBody>
          </Table>
        </TableContainer>
        <Typography variant="body2" color="text.secondary">Le mois de la mise en place est écarté. Un magasin qui va bien déploie souvent plus vite : c’est une comparaison, pas une preuve.</Typography>
      </Box>
      <Box component="section" aria-label="Magasins mesurés">
        <TitreSection nombre={i.magasins.length || undefined}>Magasins mesurés</TitreSection>
        {!i.magasins.length ? <EmptyState titre="Aucun magasin mesuré" texte={`Un magasin se mesure ${IMPACT_MOIS} mois après la fin du chantier, avec les chiffres de l’an dernier.`} taille="ligne" /> : (
          <CarteLignes>
            {i.magasins.map((x) => (
              <LigneCompacte key={x.m.nom} titre={x.m.nom} lien={lienFiche(x.m.nom)} detail={`Fait le ${dateCourte(x.fin)} · avant ${formatPourcent(x.avant)}, après ${formatPourcent(x.apres)}`}
                fin={<Typography sx={{ fontWeight: 700, color: x.apres - x.avant >= 0 ? 'success.main' : 'error.main' }}>{formatPourcent(x.apres - x.avant).replace(' %', ' pt')}</Typography>} />
            ))}
          </CarteLignes>
        )}
      </Box>
    </Box>
  )
}

// ── Créer ou modifier un chantier (Directeur) ──
const optionsParDefaut: Thematique['options'] = [{ libelle: 'Fait', ton: 'positif' }, { libelle: 'En cours', ton: 'partiel' }, { libelle: 'Pas commencé', ton: 'negatif' }]

function PanneauChantier({ chantier, ajoutVolet, versVolet, onFermer }: { chantier: Thematique | null; ajoutVolet?: string; versVolet: (t: Thematique, nom: string) => void; onFermer: (msg?: string, supprime?: boolean) => void }) {
  const { reseau: tout } = useReseau()
  const reseau = tout!
  const [libelle, setLibelle] = useState(chantier?.libelle ?? '')
  const [description, setDescription] = useState(chantier?.description ?? '')
  const [debut, setDebut] = useState(chantier?.debut ?? '')
  const [cible, setCible] = useState(chantier?.cible ?? '')
  const [etapes, setEtapes] = useState<EtapeChantier[]>(() => chantier
    ? [...(chantier.etapes ?? []).map((e) => ({ ...e })), ...(ajoutVolet ? [{ id: nouvelId('e'), libelle: '', volet: ajoutVolet }] : [])]
    : etapesParDefaut())
  const volets = [...new Set(etapes.map((e) => e.volet?.trim() ?? '').filter(Boolean))]
  const proche = !chantier && libelle.trim().length >= 5 ? chantierProche(libelle, reseau.deploiements.thematiques) : undefined
  const [tous, setTous] = useState(!Array.isArray(chantier?.magasins))
  const [choisis, setChoisis] = useState<string[]>(chantier?.magasins ?? [])
  const [franchise, setFranchise] = useState(!!chantier?.franchise)
  const supprime = useRef(false)
  const noms = useMemo(() => reseau.magasins.map((m) => m.nom).sort((a, b) => a.localeCompare(b, 'fr')), [reseau])
  const ajouterRegion = (id: string) => setChoisis((l) => [...new Set([...l, ...magasinsDu(reseau, { type: 'rr', id }).filter((m) => m.statut !== 'avenir').map((m) => m.nom)])])
  const deplacer = (i: number) => setEtapes((l) => { const n = [...l]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n })
  const valide = !!libelle.trim() && etapes.every((e) => e.libelle.trim()) && (tous || choisis.length > 0) && (!debut || !cible || debut <= cible)
  return (
    <Fenetre large titre={chantier ? `Modifier ${chantier.libelle}` : 'Nouveau chantier'} ouvert onFermer={(m) => onFermer(m, supprime.current)} valide={valide}
      enregistrer={async () => {
        const id = chantier?.id ?? nouvelId('d')
        const t: Thematique = {
          ...(chantier ?? {}), id, libelle: libelle.trim(), options: chantier?.options?.length ? chantier.options : optionsParDefaut,
          etapes: rangerParVolet(etapes).map((e) => ({ id: e.id, libelle: e.libelle.trim(), ...(e.volet?.trim() ? { volet: e.volet.trim() } : {}) })),
        }
        for (const [k, v] of [['description', description.trim()], ['debut', debut], ['cible', cible]] as const) { if (v) t[k] = v; else delete t[k] }
        if (tous) delete t.magasins; else t.magasins = choisis
        if (franchise) t.franchise = true; else delete t.franchise
        await enregistrerChantier(id, t)
        return chantier ? `${t.libelle} est mis à jour.` : `${t.libelle} est créé.`
      }}
      supprimer={chantier ? async () => { await enregistrerChantier(chantier.id, null); supprime.current = true; return `${chantier.libelle} est supprimé.` } : undefined}
      libelleSuppression="Le chantier, ses étapes et l’avancement de tous les magasins seront supprimés.">
      <TextField label="Nom du chantier" value={libelle} onChange={(e) => setLibelle(e.target.value)} required autoFocus placeholder="Concept 2.0" />
      {proche && (
        <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', p: 1.5, borderRadius: 1, bgcolor: 'action.hover' }}>
          <Typography sx={{ flex: 1, minWidth: 200 }}>Le chantier « {proche.libelle} » existe déjà. Un volet de ce chantier évite de suivre deux fois les mêmes magasins.</Typography>
          <Button variant="outlined" startIcon={<AddOutlined />} onClick={() => versVolet(proche, libelle)} sx={{ minHeight: 48 }}>Ajouter un volet à {proche.libelle}</Button>
        </Box>
      )}
      <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} multiline minRows={2} />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
        <ChampDate label="Début" value={debut} onChange={(e) => setDebut(e.target.value)} />
        <ChampDate label="Fin visée" value={cible} onChange={(e) => setCible(e.target.value)} error={!!debut && !!cible && cible < debut} helperText={debut && cible && cible < debut ? 'Après le début' : undefined} />
      </Box>
      <Box role="group" aria-label="Étapes">
        <Typography sx={{ fontWeight: 600, mb: 1 }}>Étapes</Typography>
        <Box sx={{ display: 'grid', gap: 1 }}>
          {etapes.map((e, i) => (
            <Box key={e.id} sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
              <TextField size="small" label={`Étape ${i + 1}`} value={e.libelle} required onChange={(ev) => setEtapes((l) => l.map((x, j) => (j === i ? { ...x, libelle: ev.target.value } : x)))} sx={{ flex: 2, minWidth: 0, '& .MuiInputBase-root': { minHeight: 48 } }} />
              <Autocomplete freeSolo options={volets} value={e.volet ?? ''} inputValue={e.volet ?? ''} onInputChange={(_, v) => setEtapes((l) => l.map((x, j) => (j === i ? { ...x, volet: v } : x)))}
                sx={{ flex: 1, minWidth: 0 }} renderInput={(p) => <TextField {...p} size="small" label="Volet" sx={{ '& .MuiInputBase-root': { minHeight: 48 } }} />} />
              <IconButton aria-label={`Monter ${e.libelle || `l’étape ${i + 1}`}`} onClick={() => deplacer(i)} disabled={i === 0} sx={{ width: 48, height: 48 }}><ArrowUpwardOutlined /></IconButton>
              <IconButton aria-label={`Retirer ${e.libelle || `l’étape ${i + 1}`}`} onClick={() => setEtapes((l) => l.filter((_, j) => j !== i))} sx={{ width: 48, height: 48 }}><DeleteOutlined /></IconButton>
            </Box>
          ))}
        </Box>
        <Button startIcon={<AddOutlined />} onClick={() => setEtapes((l) => [...l, { id: nouvelId('e'), libelle: '', ...(l.at(-1)?.volet ? { volet: l.at(-1)!.volet } : {}) }])} sx={{ minHeight: 48, mt: 0.5 }}>Ajouter une étape</Button>
      </Box>
      <Box role="group" aria-label="Magasins concernés">
        <Typography sx={{ fontWeight: 600, mb: 1 }}>Magasins concernés</Typography>
        <ToggleButtonGroup exclusive value={tous ? 'tous' : 'choix'} onChange={(_, v: string | null) => v && setTous(v === 'tous')} aria-label="Magasins concernés">
          <ToggleButton value="tous" sx={{ minHeight: 48, px: 2 }}>Tous les magasins</ToggleButton>
          <ToggleButton value="choix" sx={{ minHeight: 48, px: 2 }}>Une sélection</ToggleButton>
        </ToggleButtonGroup>
        {!tous && (
          <Box sx={{ display: 'grid', gap: 1.5, mt: 1.5 }}>
            <Autocomplete multiple options={noms} value={choisis} onChange={(_, v) => setChoisis(v)} disableCloseOnSelect limitTags={8}
              renderInput={(p) => <TextField {...p} label={`Magasins (${choisis.length})`} />} />
            {reseau.rrs.length > 0 && (
              <TextField select size="small" label="Ajouter une région" value="" onChange={(e) => ajouterRegion(e.target.value)} sx={{ maxWidth: 320, '& .MuiInputBase-root': { minHeight: 48 } }}>
                {reseau.rrs.map((r) => <MenuItem key={r.id} value={r.id}>Région de {r.nom}</MenuItem>)}
              </TextField>
            )}
          </Box>
        )}
      </Box>
      <FormControlLabel control={<Switch checked={franchise} onChange={(e) => setFranchise(e.target.checked)} />} label="Partager avec les franchisés concernés" sx={{ minHeight: 48 }} />
    </Fenetre>
  )
}

// ── Regrouper des chantiers (Directeur, Joseph 11/12/2026) : chacun devient un volet d'un seul chantier ──
function PanneauRegrouper({ reseau, onFermer }: { reseau: Reseau; onFermer: (msg?: string, avant?: Deploiements) => void }) {
  const [choisis, setChoisis] = useState<Thematique[]>([])
  const [nom, setNom] = useState('')
  const [nomSaisi, setNomSaisi] = useState(false)
  const avant = useRef<Deploiements | undefined>(undefined)
  const commun = nomCommun(choisis.map((t) => t.libelle))
  const libelle = nomSaisi ? nom : commun || choisis[0]?.libelle || ''
  const nbMagasins = (t: Thematique) => magasinsDuChantier(reseau, t).length
  return (
    <Fenetre titre="Regrouper des chantiers" ouvert onFermer={(m) => onFermer(m, avant.current)} valide={choisis.length >= 2 && !!libelle.trim()}
      enregistrer={async () => {
        avant.current = await enregistrerRegroupement(choisis.map((t) => t.id), libelle, reseau.magasins.map((m) => m.nom))
        return `${choisis.length} chantiers regroupés dans ${libelle.trim()}.`
      }}>
      <Autocomplete multiple options={reseau.deploiements.thematiques} value={choisis} onChange={(_, v) => setChoisis(v)} disableCloseOnSelect
        getOptionLabel={(t) => t.libelle} isOptionEqualToValue={(a, b) => a.id === b.id}
        renderInput={(p) => <TextField {...p} label="Chantiers à regrouper" />} />
      <TextField label="Nom du chantier regroupé" value={libelle} onChange={(e) => { setNom(e.target.value); setNomSaisi(true) }} required />
      {choisis.length >= 2 && (
        <CarteLignes label="Volets du chantier regroupé">
          {choisis.map((t) => (
            <LigneCompacte key={t.id} titre={nomDuVolet(t.libelle, commun)} detail={[`${t.etapes?.length || 1} étape${(t.etapes?.length || 1) > 1 ? 's' : ''}`, `${nbMagasins(t)} magasin${nbMagasins(t) > 1 ? 's' : ''}`].join(' · ')} />
          ))}
        </CarteLignes>
      )}
      {choisis.length >= 2 && (
        <Typography color="text.secondary">Dates des étapes, porteurs et adhésions sont repris. Pour un magasin suivi dans plusieurs chantiers, l’adhésion la plus récente est gardée et les commentaires sont mis bout à bout.</Typography>
      )}
    </Fenetre>
  )
}
