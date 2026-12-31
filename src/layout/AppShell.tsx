import { EnvoisEnAttente } from '../components/EnvoisEnAttente'
import { useEffect, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import AppBar from '@mui/material/AppBar'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import ExpandLessOutlined from '@mui/icons-material/ExpandLessOutlined'
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import ListSubheader from '@mui/material/ListSubheader'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import Logout from '@mui/icons-material/Logout'
import KeyOutlined from '@mui/icons-material/KeyOutlined'
import InstallMobileOutlined from '@mui/icons-material/InstallMobileOutlined'
import Snackbar from '@mui/material/Snackbar'
import { DialogMotDePasse } from '../components/DialogMotDePasse'
import { DialogAgendaAbonne } from '../components/AgendaAbonne'
import { useApercu } from '../auth/Apercu'
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined'
import { Logo } from '../components/Logo'
import { RechercheGlobale } from '../components/RechercheGlobale'
import { Cloche } from '../components/Cloche'
import { DialogGlossaire } from '../components/Glossaire'
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined'
import Badge from '@mui/material/Badge'
import { useTotalEchanges } from '../data/echanges'
import { BoutonCreer } from '../components/Creer'
import { useInstallation } from '../lib/installation'
import { brandStripe } from '../theme/theme'
import { barreFranchise, barreTelephone, reglagesAdministrateur, rubriquesFranchise, menuTelephoneRubriques, parametres, plusFranchise, rubriquesMenu, type Destination, type Rubrique } from '../navigation/destinations'
import { CreerProvider } from '../components/Creer'
import { filtrerDestinations, filtrerRubriques, usePageVisible } from '../navigation/visibilite'
import { SelecteurPerimetre } from '../components/SelecteurPerimetre'
import { SelecteurMonMagasin } from '../components/SelecteurMonMagasin'
import { useCompteurTaches } from '../data/tachesVues'
import { useCompteursTerrain } from '../data/compteursMenu'
import { useNouveautesInfos } from '../data/infosVues'
import { useAuth } from '../auth/AuthContext'
import { useReprise } from '../lib/reprise'
import { useMesureUsage } from '../data/usage'
import { roleLibelle } from '../auth/roles'
import NotificationsActiveOutlined from '@mui/icons-material/NotificationsActiveOutlined'
import NotificationsOffOutlined from '@mui/icons-material/NotificationsOffOutlined'
import MoreHorizOutlined from '@mui/icons-material/MoreHorizOutlined'
import { activerNotifications, couperNotifications, ErreurNotifications, useNotificationsAppareil } from '../lib/notifications'

const LARGEUR_MENU = 248

// santeDansMagasins : la barre du bas du téléphone n'a pas d'entrée Santé du parc, Magasins reste allumé ; le menu
// latéral (PC) a la sienne depuis le 17/11/2026 (Joseph)
function estActive(d: Destination, pathname: string, santeDansMagasins = true): boolean {
  // Charge des Coachs et Import et export sont des rubriques de Paramètres
  if (d.chemin === '/parametres/reglages' && /^\/parametres\/(charge|donnees)/.test(pathname)) return true
  // La santé du parc est une vue des Magasins ; le Budget prévisionnel a son entrée depuis le 10/11/2026
  if (santeDansMagasins && d.chemin === '/magasins' && pathname.startsWith('/plus/sante')) return true
  // Joseph (29/12/2026) : Déploiements, onglet de la Santé du parc ; Évolution du parc, onglet des Magasins
  if (d.chemin === '/plus/sante' && pathname.startsWith('/deploiements')) return true
  if (santeDansMagasins && d.chemin === '/magasins' && pathname.startsWith('/deploiements')) return true
  if (d.chemin === '/magasins' && pathname.startsWith('/evolution')) return true
  return d.chemin === '/' ? pathname === '/' : pathname.startsWith(d.chemin)
}

// liens : sur téléphone, les écrans hors de la barre du bas (agenda, équipe, paramètres)
function MenuCompte({ liens = [], ligne = false }: { liens?: { titre?: string; destinations: Destination[] }[]; ligne?: boolean }) {
  const { profil, deconnexion } = useAuth()
  const naviguer = useNavigate()
  const installation = useInstallation()
  const [ancre, setAncre] = useState<HTMLElement | null>(null)
  const [motDePasse, setMotDePasse] = useState(false)
  const [agenda, setAgenda] = useState(false)
  const [glossaire, setGlossaire] = useState(false)
  const { apercu, equipe } = useApercu()
  const [confirmation, setConfirmation] = useState('')
  const notifications = useNotificationsAppareil()
  const basculerNotifications = async () => {
    try {
      if (notifications.etat === 'actif') { await couperNotifications(); setConfirmation('Notifications coupées sur cet appareil.') }
      else { await activerNotifications(); setConfirmation('Notifications activées sur cet appareil.') }
    } catch (e) {
      setConfirmation(e instanceof ErreurNotifications ? e.message : 'Les notifications n’ont pas pu être activées. Réessaie dans un instant.')
    }
    notifications.relire()
  }
  const nouveautes = useNouveautesInfos()
  if (!profil) return null
  const initiale = profil.nom.slice(0, 1).toUpperCase()
  const actus = !ligne && liens.some((g) => g.destinations.some((d) => d.chemin === '/infos')) ? nouveautes : 0
  return (
    <>
      {ligne ? (
        // PC : le compte en bas du menu, comme dans les apps de gestion (refonte, choix 1A)
        <ButtonBase aria-label="Mon compte" onClick={(e) => setAncre(e.currentTarget)} sx={{ width: '100%', minHeight: 56, px: 1.5, gap: 1.5, borderRadius: 2, justifyContent: 'flex-start', textAlign: 'left', '&:hover': { bgcolor: 'action.hover' } }}>
          <Avatar sx={{ width: 32, height: 32, bgcolor: 'secondary.main', color: 'secondary.contrastText', fontWeight: 600, fontSize: '0.875rem' }}>{initiale}</Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{profil.nom}</Typography>
            <Typography variant="caption" color="text.secondary" noWrap component="div">{roleLibelle[profil.role]}</Typography>
          </Box>
        </ButtonBase>
      ) : (
        <IconButton aria-label={actus ? `Mon compte : ${actus} actualité${actus > 1 ? 's' : ''} à lire` : 'Mon compte'} onClick={(e) => setAncre(e.currentTarget)} sx={{ p: 0.5 }}>
          <Badge color="error" variant="dot" invisible={!actus} overlap="circular">
            <Avatar sx={{ width: 36, height: 36, bgcolor: 'secondary.main', color: 'secondary.contrastText', fontWeight: 600 }}>{initiale}</Avatar>
          </Badge>
        </IconButton>
      )}
      <Menu anchorEl={ancre} open={!!ancre} onClose={() => setAncre(null)} anchorOrigin={ligne ? { vertical: 'top', horizontal: 'left' } : { vertical: 'bottom', horizontal: 'right' }} transformOrigin={ligne ? { vertical: 'bottom', horizontal: 'left' } : { vertical: 'top', horizontal: 'right' }}>
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="subtitle2">{profil.email}</Typography>
          <Typography variant="caption" color="text.secondary">{roleLibelle[profil.role]}</Typography>
        </Box>
        <Divider />
        {liens.flatMap((g, i) => [
          g.titre ? <ListSubheader key={`t${i}`} sx={{ lineHeight: '36px', fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{g.titre}</ListSubheader> : null,
          ...g.destinations.map((d) => (
            <MenuItem key={d.chemin} onClick={() => { setAncre(null); naviguer(d.chemin) }} sx={{ minHeight: { xs: 48, sm: 48 } }}
              aria-label={d.chemin === '/infos' && actus ? `${d.libelle} : ${actus} nouveauté${actus > 1 ? 's' : ''}` : undefined}>
              <ListItemIcon>{d.icone}</ListItemIcon>
              {d.libelle}
              {d.chemin === '/infos' && actus > 0 && <Badge color="error" badgeContent={actus} max={99} sx={{ ml: 'auto', pl: 2, '& .MuiBadge-badge': { position: 'static', transform: 'none', fontSize: '0.75rem' } }} />}
            </MenuItem>
          )),
          <Divider key={`d${i}`} />,
        ])}
        {installation && (
          <MenuItem onClick={() => { setAncre(null); installation() }} sx={{ minHeight: { xs: 48, sm: 48 } }}>
            <ListItemIcon><InstallMobileOutlined fontSize="small" /></ListItemIcon>
            Installer l’app
          </MenuItem>
        )}
        {notifications.etat !== 'indisponible' && (
          <MenuItem disabled={notifications.etat === 'bloque'} onClick={() => { setAncre(null); void basculerNotifications() }} sx={{ minHeight: { xs: 48, sm: 48 } }}>
            <ListItemIcon>{notifications.etat === 'actif' ? <NotificationsOffOutlined fontSize="small" /> : <NotificationsActiveOutlined fontSize="small" />}</ListItemIcon>
            {notifications.etat === 'actif' ? 'Couper les notifications sur cet appareil' : notifications.etat === 'bloque' ? 'Notifications bloquées sur cet appareil' : 'Recevoir les notifications sur cet appareil'}
          </MenuItem>
        )}
        {['directeur', 'rr', 'coach'].includes(profil.role) && !apercu && !equipe && (
          <MenuItem onClick={() => { setAncre(null); setAgenda(true) }} sx={{ minHeight: { xs: 48, sm: 48 } }}>
            <ListItemIcon><EventAvailableOutlined fontSize="small" /></ListItemIcon>
            Mon agenda dans Google Agenda
          </MenuItem>
        )}
        {profil.role !== 'franchise' && (
          <MenuItem onClick={() => { setAncre(null); setGlossaire(true) }} sx={{ minHeight: { xs: 48, sm: 48 } }}>
            <ListItemIcon><MenuBookOutlined fontSize="small" /></ListItemIcon>
            Vocabulaire de l’app
          </MenuItem>
        )}
        <MenuItem onClick={() => { setAncre(null); setMotDePasse(true) }}>
          <ListItemIcon><KeyOutlined fontSize="small" /></ListItemIcon>
          Changer mon mot de passe
        </MenuItem>
        <MenuItem onClick={() => { setAncre(null); void deconnexion() }}>
          <ListItemIcon><Logout fontSize="small" /></ListItemIcon>
          Se déconnecter
        </MenuItem>
      </Menu>
      {agenda && <DialogAgendaAbonne onFermer={(msg) => { setAgenda(false); if (msg) setConfirmation(msg) }} />}
      {glossaire && <DialogGlossaire onFermer={() => setGlossaire(false)} />}
      {motDePasse && <DialogMotDePasse onFermer={(msg) => { setMotDePasse(false); if (msg) setConfirmation(msg) }} />}
      <Snackbar open={!!confirmation} autoHideDuration={5000} onClose={() => setConfirmation('')} message={confirmation} />
    </>
  )
}

// Icône d'une destination ; Messages porte le nombre de nouveautés, Tâches celui des tâches en retard ou nouvelles,
// Infos réseau celui des communications et bonnes pratiques pas encore vues (l'équipe aussi depuis la vague 3, 27A).
// Joseph (29/11/2026) : Visites porte les magasins pas vus à temps, Carnet les notes à clore, dans le périmètre choisi.
interface Compteurs { messages: number; taches: number; infos: number; visites: number; carnet: number }
const compteDe = (d: Destination, c: Compteurs) => (d.chemin === '/echanges' ? c.messages : d.chemin === '/taches' ? c.taches : d.chemin === '/infos' ? c.infos
  : d.chemin === '/visites' ? c.visites : d.chemin === '/carnet' ? c.carnet : 0)
function useCompteurs(sansCompteur?: boolean): Compteurs {
  const terrain = useCompteursTerrain(sansCompteur)
  return { messages: useTotalEchanges(sansCompteur), taches: useCompteurTaches(sansCompteur), infos: useNouveautesInfos(sansCompteur), ...terrain }
}
function Icone({ d, actif, c }: { d: Destination; actif: boolean; c: Compteurs }) {
  const icone = actif ? d.iconeActive ?? d.icone : d.icone
  const n = compteDe(d, c)
  if (!n) return icone
  return <Badge color="error" badgeContent={n} max={99} sx={{ '& .MuiBadge-badge': { fontSize: '0.75rem' } }}>{icone}</Badge>
}
const libelleAccessible = (d: Destination, c: Compteurs) => {
  const n = compteDe(d, c)
  if (!n) return undefined
  const s = n > 1 ? 's' : ''
  if (d.chemin === '/taches') return `${d.libelle} : ${n} en retard ou nouvelle${s}`
  if (d.chemin === '/visites') return `${d.libelle} : ${n} à voir`
  if (d.chemin === '/carnet') return `${d.libelle} : ${n} à clore`
  return `${d.libelle} : ${n} nouveauté${s}`
}

// Menu latéral clair (refonte, Joseph 09/11/2026, choix 1A et 2A) : logo et recherche en haut, quatre rubriques titrées,
// le compte en bas. Plus de barre noire au-dessus des pages.
const titreRubrique = { bgcolor: 'transparent', px: 1.5, lineHeight: '24px', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'text.secondary' } as const
// Joseph (29/11/2026) : sur PC, le compteur se lit en bout de ligne (il ne recouvre plus l'icône) ; Siège et Réglages,
// moins fréquentés, sont repliés pour que le menu tienne sans défiler. Une rubrique s'ouvre d'elle-même quand on y est.
const REPLIABLES = ['Siège', 'Réglages']
const CLE_DEPLIEES = 'vandb-menu-deplie'
function lireDepliees(): string[] {
  try { const v = JSON.parse(localStorage.getItem(CLE_DEPLIEES) ?? '[]') as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [] } catch { return [] }
}
const compteur = { ml: 1, fontSize: '0.75rem', fontWeight: 700, color: 'error.main', fontVariantNumeric: 'tabular-nums' } as const
function MenuLateral({ franchise, sansParametres, sansCompteur }: { franchise?: Destination[]; sansParametres?: boolean; sansCompteur?: boolean }) {
  const { pathname } = useLocation()
  const naviguer = useNavigate()
  const c = useCompteurs(sansCompteur)
  const { profil } = useAuth()
  const visible = usePageVisible(!!franchise)
  const [depliees, setDepliees] = useState<string[]>(lireDepliees)
  const basculer = (titre: string) => setDepliees((l) => {
    const n = l.includes(titre) ? l.filter((x) => x !== titre) : [...l, titre]
    try { localStorage.setItem(CLE_DEPLIEES, JSON.stringify(n)) } catch { /* stockage indisponible : gardé pour la session */ }
    return n
  })
  const item = (d: Destination) => {
    const actif = estActive(d, pathname, !!franchise)
    const n = compteDe(d, c)
    return (
      <ListItemButton key={d.chemin} selected={actif} onClick={() => naviguer(d.chemin)} aria-label={libelleAccessible(d, c)} aria-current={actif ? 'page' : undefined}
        sx={{ mb: 0.125, minHeight: 32, py: 0.375, px: 1.5, borderRadius: 2, '&.Mui-selected': { bgcolor: 'action.selected', boxShadow: (t) => `inset 3px 0 0 ${t.palette.secondary.main}` } }}>
        <ListItemIcon sx={{ minWidth: 34, color: actif ? 'text.primary' : 'text.secondary', '& svg': { fontSize: 20 } }}>{actif ? d.iconeActive ?? d.icone : d.icone}</ListItemIcon>
        <ListItemText primary={d.libelle} slotProps={{ primary: { sx: { fontWeight: actif ? 700 : 500, fontSize: '0.875rem' } } }} />
        {n > 0 && <Box component="span" aria-hidden sx={compteur}>{n > 99 ? '99+' : n}</Box>}
      </ListItemButton>
    )
  }
  const rubrique = (r: Rubrique) => {
    const repliable = !franchise && REPLIABLES.includes(r.titre)
    const ici = r.destinations.some((d) => estActive(d, pathname, !!franchise))
    const ouverte = !repliable || ici || depliees.includes(r.titre)
    const n = r.destinations.reduce((t, d) => t + compteDe(d, c), 0)
    const titre = repliable
      ? <ListSubheader disableSticky sx={{ ...titreRubrique, px: 0 }}>
          <ButtonBase onClick={() => basculer(r.titre)} aria-expanded={ouverte} disabled={ici}
            sx={{ width: '100%', px: 1.5, borderRadius: 2, justifyContent: 'flex-start', gap: 0.5, font: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit', color: 'inherit', '&:hover': { color: 'text.primary' }, '&.Mui-disabled': { color: 'inherit' } }}>
            {r.titre}
            {ouverte ? <ExpandLessOutlined sx={{ fontSize: 18 }} /> : <ExpandMoreOutlined sx={{ fontSize: 18 }} />}
            {!ouverte && n > 0 && <Box component="span" sx={{ ...compteur, ml: 'auto', letterSpacing: 0 }}>{n > 99 ? '99+' : n}</Box>}
          </ButtonBase>
        </ListSubheader>
      : <ListSubheader disableSticky sx={titreRubrique}>{r.titre}</ListSubheader>
    return (
      <List key={r.titre} disablePadding sx={{ mb: 0.25 }} subheader={titre}>
        {ouverte && r.destinations.map(item)}
      </List>
    )
  }
  return (
    <Drawer
      variant="permanent"
      sx={{ width: LARGEUR_MENU, flexShrink: 0, '& .MuiDrawer-paper': { width: LARGEUR_MENU, boxSizing: 'border-box', borderRight: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', display: 'flex', flexDirection: 'column' } }}
    >
      {/* Joseph (14/11/2026) : tête du menu sur fond noir (logo sans ovale, recherche, cloche), filet de la charte dessous */}
      <Box data-entete-noir="" sx={{ bgcolor: '#000000', color: '#ffffff', '& .MuiIconButton-root': { color: '#ffffff' } }}>
        <Box sx={{ px: 2, pt: 2, pb: 1, display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Box sx={{ display: 'flex' }}><Logo size={14} /></Box>
          <Typography component="span" sx={{ fontWeight: 700, fontSize: '1rem' }}>{franchise ? 'Espace franchisé' : 'Réseau'}</Typography>
        </Box>
        {/* Refonte vague 2 (10A) : la cloche des notifications à côté de la recherche */}
        <Box sx={{ px: 1.5, pb: 1.25, display: 'flex', alignItems: 'center', gap: 0.5 }}>
          {/* Le franchisé a la sienne (Joseph, 29/12/2026) : ses magasins, tâches, comptes rendus, simulations, prospection */}
          <Box sx={{ flex: 1, minWidth: 0 }}><RechercheGlobale menu surFonce /></Box>
          <Cloche />
        </Box>
      </Box>
      <Box aria-hidden data-filet="" sx={{ height: 4, mb: 1.5, background: brandStripe }} />
      {/* Choix 114 : créations gardées sans réseau */}
      <Box sx={{ px: 1.5, '&:has(button)': { pb: 1 } }}><EnvoisEnAttente /></Box>
      {!franchise && <Box sx={{ px: 1.5, pb: 1 }}><SelecteurPerimetre /></Box>}
      {franchise && <Box sx={{ px: 1.5, pb: 1 }}><SelecteurMonMagasin /></Box>}
      <Box component="nav" aria-label="Navigation principale" sx={{ px: 1, flex: 1, overflowY: 'auto' }}>
        {filtrerRubriques(franchise ? rubriquesFranchise(franchise) : rubriquesMenu(!!sansParametres, !!profil?.administrateur, profil?.role), visible).map(rubrique)}
      </Box>
      <Box sx={{ px: 1, pb: 1.5, pt: 1, borderTop: '1px solid', borderColor: 'divider', display: 'grid', gap: 0.5 }}>
        <MenuCompte ligne liens={[]} />
      </Box>
    </Drawer>
  )
}

const HAUTEUR_BARRE = 64

// « Plus » de la barre du franchisé (56A) : Mon budget, Mes demandes, Actualités
function BoutonPlusFranchise({ liste, sansCompteur }: { liste: Destination[]; sansCompteur?: boolean }) {
  const { pathname } = useLocation()
  const naviguer = useNavigate()
  const c = useCompteurs(sansCompteur)
  const [ancre, setAncre] = useState<HTMLElement | null>(null)
  const actif = liste.some((d) => estActive(d, pathname))
  const n = liste.reduce((t, d) => t + compteDe(d, c), 0)
  return (
    <>
      <ButtonBase onClick={(e) => setAncre(e.currentTarget)} aria-label={n ? `Plus : ${n} nouveauté${n > 1 ? 's' : ''}` : 'Plus'} aria-haspopup="menu" aria-current={actif ? 'page' : undefined}
        sx={{ flex: 1, minWidth: 0, height: HAUTEUR_BARRE, borderRadius: 999, color: actif ? 'text.primary' : 'text.secondary', fontSize: '0.75rem', fontWeight: actif ? 600 : 500 }}>
        <Box sx={{ width: '100%', height: HAUTEUR_BARRE - 10, borderRadius: 999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.25, ...(actif ? { bgcolor: 'action.selected' } : {}) }}>
          {n ? <Badge color="error" badgeContent={n} max={99} sx={{ '& .MuiBadge-badge': { fontSize: '0.75rem' } }}><MoreHorizOutlined /></Badge> : <MoreHorizOutlined />}
          <Box component="span">Plus</Box>
        </Box>
      </ButtonBase>
      <Menu anchorEl={ancre} open={!!ancre} onClose={() => setAncre(null)} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        {liste.map((d) => (
          <MenuItem key={d.chemin} selected={estActive(d, pathname)} aria-label={libelleAccessible(d, c)} onClick={() => { setAncre(null); naviguer(d.chemin) }} sx={{ minHeight: 48 }}>
            <ListItemIcon><Icone d={d} actif={false} c={c} /></ListItemIcon>{d.libelle}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

function BarreBasse({ franchise, sansCompteur }: { franchise?: Destination[]; sansCompteur?: boolean }) {
  const { pathname } = useLocation()
  const visible = usePageVisible(!!franchise)
  const naviguer = useNavigate()
  const c = useCompteurs(sansCompteur)
  const item = (d: Destination) => {
    const actif = estActive(d, pathname)
    return (
      <ButtonBase key={d.chemin} onClick={() => naviguer(d.chemin)} aria-current={actif ? 'page' : undefined} aria-label={libelleAccessible(d, c)}
        sx={{ flex: 1, minWidth: 0, height: HAUTEUR_BARRE, borderRadius: 999, color: actif ? 'text.primary' : 'text.secondary', fontSize: '0.75rem', fontWeight: actif ? 600 : 500 }}>
        {/* Onglet actif posé sur une pastille, comme les barres en verre d'iOS */}
        <Box sx={{ width: '100%', height: HAUTEUR_BARRE - 10, borderRadius: 999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.25, ...(actif ? { bgcolor: 'action.selected' } : {}) }}>
          <Icone d={d} actif={actif} c={c} />
          <Box component="span" sx={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', px: 0.5 }}>{d.court ?? d.libelle}</Box>
        </Box>
      </ButtonBase>
    )
  }
  // Barre flottante en verre : translucide et floutée, le contenu reste visible dessous
  return (
    <Paper component="nav" aria-label="Navigation principale"
      sx={(t) => ({
        position: 'fixed', left: 12, right: 12, bottom: 'calc(8px + env(safe-area-inset-bottom))', zIndex: t.zIndex.appBar,
        borderRadius: 999, overflow: 'hidden', px: 0.625,
        bgcolor: 'rgba(255, 255, 255, 0.8)',
        backdropFilter: 'blur(24px) saturate(180%)', WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        border: '1px solid rgba(255, 255, 255, 0.7)',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.6)',
        ...t.applyStyles('dark', {
          bgcolor: 'rgba(36, 36, 40, 0.8)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        }),
      })}>
      <Box sx={{ display: 'flex', height: HAUTEUR_BARRE }}>
        {filtrerDestinations(franchise ? barreFranchise(franchise) : barreTelephone, visible).map(item)}
        {franchise && <BoutonPlusFranchise liste={filtrerDestinations(plusFranchise(franchise), visible)} sansCompteur={sansCompteur} />}
      </Box>
    </Paper>
  )
}

// franchise : navigation réduite de l'espace franchisé (sa propre recherche, sans Paramètres) ; bandeau : sous l'en-tête ;
// sansParametres : Coach ou Responsable Régional ; sansCompteur : aperçu de l'espace d'un franchisé, sans ses nouveautés
export function AppShell({ children, franchise, bandeau, sansParametres = false, sansCompteur = false }: { children: ReactNode; franchise?: Destination[]; bandeau?: ReactNode; sansParametres?: boolean; sansCompteur?: boolean }) {
  const theme = useTheme()
  const surPC = useMediaQuery(theme.breakpoints.up('md'), { noSsr: true })
  const { pathname, search } = useLocation()
  const { profil } = useAuth()
  const visible = usePageVisible(!!franchise)
  useReprise(profil?.id) // 234 : rouvrir là où on s'est arrêté
  // Mesure de l'usage (0073) : temps actif et rubriques ouvertes, jamais pendant un « Voir comme »
  const vuComme = useApercu()
  useMesureUsage(!!profil?.id && !vuComme.apercu && !vuComme.equipe)
  // Téléphone : la barre du bas s'efface dans une conversation et pendant la saisie d'un message, pour laisser la place au clavier
  const [saisie, setSaisie] = useState(false)
  useEffect(() => {
    const suivre = () => {
      const actif = document.activeElement as HTMLElement | null
      // Le champ ouvre le clavier ; un bouton de la saisie (envoi, destinataire) le garde ouvert sans l'ouvrir
      // La recherche du haut (31/12/2026) : ni barre du bas ni « + » au-dessus du clavier pendant qu'on cherche
      setSaisie((avant) => !!actif?.closest('[data-recherche-telephone]') || (!!actif?.closest('[data-composeur]') && (avant || actif.tagName === 'TEXTAREA')))
    }
    const sortie = () => requestAnimationFrame(suivre)
    document.addEventListener('focusin', suivre)
    document.addEventListener('focusout', sortie)
    return () => { document.removeEventListener('focusin', suivre); document.removeEventListener('focusout', sortie) }
  }, [])
  const conversation = /^\/echanges\/(magasin|groupe|personne)\/.|^\/echanges\/(reseau|pratiques)$/.test(pathname)
  const sansBarre = surPC || saisie || conversation
  // 306 : Tâches a déjà son bouton « Ajouter une tâche » en tête, pas de second « + » flottant (les autres pages gardent le « + », seul moyen de créer sur téléphone)
  const pageQuiCree = /^\/taches$/.test(pathname)
  // Direction (0054) : lecture seule, pas de « + » (le carnet garde sa saisie)
  const flottant = !surPC && !franchise && profil?.role !== 'direction' && !saisie && !conversation && !pageQuiCree && !/^\/magasins\/[^/]+/.test(pathname)

  return (
    <CreerProvider>
    <Box sx={{ display: 'flex', minHeight: '100dvh', bgcolor: 'background.default', '--barre-basse': sansBarre ? '0px' : 'calc(80px + env(safe-area-inset-bottom))' }}>
      {/* Téléphone : barre du haut claire (logo, recherche, « + », infos, compte). PC : plus de barre du haut, tout est dans le menu */}
      {!surPC && (
        // Joseph (14/11/2026) : toute la barre sur fond noir plutôt qu'un ovale noir autour du logo ; icônes en blanc
        <AppBar position="fixed" data-entete-noir="" sx={{ zIndex: (t) => t.zIndex.drawer + 1, bgcolor: '#000000', color: '#ffffff', '& .MuiIconButton-root': { color: '#ffffff' } }}>
          <Toolbar sx={{ minHeight: 60, gap: 0.5, px: { xs: 1.5, sm: 2 } }}>
            <Box sx={{ display: 'flex', flexShrink: 0, px: 0.5 }}><Logo size={14} /></Box>
            <Box sx={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center', px: 0.5 }}>
              <RechercheGlobale court surFonce />
            </Box>
            {/* Vague 8 (110A) : en-tête allégé (logo, recherche, cloche, compte) ; Actualités passe au menu du compte, le « + » flotte */}
            {/* 278 : une page peut poser ici son picto (l'Accueil y met « Mon point du jour ») */}
            <Box id="entete-actions-page" sx={{ display: 'flex', flexShrink: 0, '&:empty': { display: 'none' } }} />
            <EnvoisEnAttente court />
            <Cloche />
            <MenuCompte liens={franchise ? [] : [...filtrerRubriques(menuTelephoneRubriques(profil?.role, sansParametres), visible), ...(sansParametres ? (profil?.administrateur ? [reglagesAdministrateur] : []) : [{ titre: 'Réglages', destinations: parametres }])]} />
          </Toolbar>
          {/* Filet de la charte sous la barre (60 + 4 = 64 px) */}
          <Box aria-hidden data-filet="" sx={{ height: 4, background: brandStripe }} />
        </AppBar>
      )}

      {/* Sur la fiche d'un magasin, son propre « + » suffit (99A : pas de bouton en double) */}
      {/* 306 (Joseph, 18/11/2026) : un seul « + » par écran ; les pages qui ont leur bouton de création gardent le leur */}
      {flottant && <BoutonCreer flottant />}
      {surPC && <MenuLateral franchise={franchise} sansParametres={sansParametres} sansCompteur={sansCompteur} />}

      {/* 302 : sous la dernière ligne, la place de la barre basse et du « + » flottant, qui ne cachent plus rien */}
      <Box component="main" sx={{ flex: 1, minWidth: 0, pt: { xs: '64px', md: 0 }, pb: surPC ? 4 : conversation ? 0 : flottant && !/vue=carte/.test(search) ? 'calc(168px + env(safe-area-inset-bottom))' : 'calc(96px + env(safe-area-inset-bottom))' }}>
        {bandeau}
        <Box sx={{ maxWidth: 1360, mx: 'auto', px: { xs: 2, sm: 3, md: 4 }, pt: { xs: 1.5, md: 3 } }}>{children}</Box>
      </Box>

      {!sansBarre && <BarreBasse franchise={franchise} sansCompteur={sansCompteur} />}
    </Box>
    </CreerProvider>
  )
}
