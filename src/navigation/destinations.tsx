import type { ReactElement } from 'react'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import Storefront from '@mui/icons-material/Storefront'
import HandshakeOutlined from '@mui/icons-material/HandshakeOutlined'
import Handshake from '@mui/icons-material/Handshake'
import StoreMallDirectoryOutlined from '@mui/icons-material/StoreMallDirectoryOutlined'
import StoreMallDirectory from '@mui/icons-material/StoreMallDirectory'
import EventNoteOutlined from '@mui/icons-material/EventNoteOutlined'
import EventNote from '@mui/icons-material/EventNote'
import GroupsOutlined from '@mui/icons-material/GroupsOutlined'
import Groups from '@mui/icons-material/Groups'
import MoreHoriz from '@mui/icons-material/MoreHoriz'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import MonitorHeartOutlined from '@mui/icons-material/MonitorHeartOutlined'
import TimelineOutlined from '@mui/icons-material/TimelineOutlined'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined'
import HomeOutlined from '@mui/icons-material/HomeOutlined'
import Home from '@mui/icons-material/Home'
import CampaignOutlined from '@mui/icons-material/CampaignOutlined'
import TipsAndUpdatesOutlined from '@mui/icons-material/TipsAndUpdatesOutlined'
import Campaign from '@mui/icons-material/Campaign'
import TipsAndUpdates from '@mui/icons-material/TipsAndUpdates'
import ForumOutlined from '@mui/icons-material/ForumOutlined'
import Forum from '@mui/icons-material/Forum'
import MonitorHeart from '@mui/icons-material/MonitorHeart'
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined'
import TaskAlt from '@mui/icons-material/TaskAlt'
import RequestQuoteOutlined from '@mui/icons-material/RequestQuoteOutlined'
import RequestQuote from '@mui/icons-material/RequestQuote'
import QueryStatsOutlined from '@mui/icons-material/QueryStatsOutlined'
import QueryStats from '@mui/icons-material/QueryStats'
import SupportAgentOutlined from '@mui/icons-material/SupportAgentOutlined'
import SupportAgent from '@mui/icons-material/SupportAgent'
import CalculateOutlined from '@mui/icons-material/CalculateOutlined'
import Calculate from '@mui/icons-material/Calculate'
import InsightsOutlined from '@mui/icons-material/InsightsOutlined'
import Insights from '@mui/icons-material/Insights'
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined'
import MenuBook from '@mui/icons-material/MenuBook'
import LiquorOutlined from '@mui/icons-material/LiquorOutlined'
import Liquor from '@mui/icons-material/Liquor'
import RocketLaunchOutlined from '@mui/icons-material/RocketLaunchOutlined'
import RocketLaunch from '@mui/icons-material/RocketLaunch'
import AutoStoriesOutlined from '@mui/icons-material/AutoStoriesOutlined'
import AutoStories from '@mui/icons-material/AutoStories'

export interface Destination {
  chemin: string
  libelle: string
  court?: string // libellé de la barre du bas sur téléphone
  description: string
  icone: ReactElement
  iconeActive?: ReactElement
  sprint: string
  roles?: string[] // réservé à ces rôles ; absent = tous les rôles de l'équipe
}

const messages: Destination = { chemin: '/echanges', libelle: 'Messages', description: 'Groupes des magasins, échanges à deux et communications', icone: <ForumOutlined />, iconeActive: <Forum />, sprint: 'Échanges' }
const taches: Destination = { chemin: '/taches', libelle: 'Tâches', description: 'Mes tâches à faire et faites', icone: <TaskAltOutlined />, iconeActive: <TaskAlt />, sprint: 'Échanges' }
export const magasins: Destination = { chemin: '/magasins', libelle: 'Magasins', description: 'Tous les magasins, leur fiche complète et la carte', icone: <StorefrontOutlined />, iconeActive: <Storefront />, sprint: 'Sprint 1' }

// Destinations principales. Barre du bas sur téléphone (refonte vague 4, Joseph 10/11/2026, 42A) : Accueil, Agenda,
// Magasins, Tâches, Messages ; Visites et Santé du parc passent au menu.
const accueil: Destination = { chemin: '/', libelle: 'Accueil', description: 'Ce qui demande ton attention aujourd’hui', icone: <HomeOutlined />, iconeActive: <Home />, sprint: 'Sprint 4' }
export const visites: Destination = { chemin: '/visites', libelle: 'Visites', description: 'Visites terrain, audits et couverture du semestre', icone: <EventNoteOutlined />, iconeActive: <EventNote />, sprint: 'Sprint 3' }
export const sante: Destination = { chemin: '/plus/sante', libelle: 'Santé du parc', court: 'Santé', description: 'Nine box et évaluation des magasins', icone: <MonitorHeartOutlined />, iconeActive: <MonitorHeart />, sprint: 'Sprint 4' }
// Carnet du réseau (Joseph, 25/11/2026) : les notes de l'équipe sur tous les magasins du périmètre, jamais le franchisé
export const carnetReseau: Destination = { chemin: '/carnet', libelle: 'Carnet', description: 'Les notes de l’équipe sur les magasins, ce qui reste à traiter', icone: <MenuBookOutlined />, iconeActive: <MenuBook />, sprint: 'Carnet 25/11' }
// Déploiements (Joseph, 07/12/2026) : concept 2.0, corners, équipements ; sortis de l'onglet Campagnes d'Animation
export const deploiements: Destination = { chemin: '/deploiements', libelle: 'Déploiements', description: 'Chantiers du réseau : magasins concernés, étapes, retards et impact', icone: <RocketLaunchOutlined />, iconeActive: <RocketLaunch />, sprint: 'Sprint 21' }
export const principales: Destination[] = [accueil, magasins, visites, messages, taches, sante]

// Performance (refonte vague 2, Joseph 09/11/2026, 15A) : les chiffres du réseau en une page
export const performance: Destination = { chemin: '/performance', libelle: 'Performance', description: 'Chiffres des magasins, écarts au budget, évolution du parc', icone: <QueryStatsOutlined />, iconeActive: <QueryStats />, sprint: 'Refonte' }
export const agenda: Destination = { chemin: '/plus/agenda', libelle: 'Agenda', description: 'Visites, campagnes, formations et événements', icone: <CalendarMonthOutlined />, sprint: 'Sprint 3' }
// Messagerie cachée (Joseph, 24/11/2026) : WhatsApp reste le canal avec les franchisés ; les notes de l'équipe sont dans
// le Carnet de chaque magasin. Les adresses /echanges restent ouvertes (anciens liens), sans entrée de menu.
// Barre du bas de l'équipe (Joseph, 25/11/2026) : Accueil, Magasins, Visites, Carnet, Tâches ; l'Agenda passe au menu du compte
export const barreTelephone: Destination[] = [accueil, magasins, visites, carnetReseau, taches]
// Demandes des franchisés au siège (refonte vague 4, Joseph 10/11/2026, 37A)
export const demandes: Destination = { chemin: '/demandes', libelle: 'Demandes', description: 'Demandes des franchisés au siège, par thème, avec leur délai de réponse', icone: <SupportAgentOutlined />, iconeActive: <SupportAgent />, sprint: 'Refonte' }
// Rubrique Animation (refonte vague 3, Joseph 09/11/2026, 27A) : Infos réseau et Campagnes (campagnes, déploiements,
// challenges, et pour le Directeur et les RR le suivi des sondages, formations et réunions, ancien onglet de Messages)
// Actualités (refonte vague 5, 45A) : le fil du réseau, les communications, les bonnes pratiques et les sondages
// Choix 213 (Joseph, 15/11/2026) : Actualités et Campagnes réunies dans « Animation » ; le fil reste sur l'Accueil (212)
export const infosReseau: Destination = { chemin: '/infos', libelle: 'Animation', description: 'Communications, campagnes, bonnes pratiques et sondages', icone: <CampaignOutlined />, iconeActive: <Campaign />, sprint: 'Choix 213' }
export const animation = infosReseau
// Choix 217 : pour le franchisé, l'entrée devient « Bonnes pratiques » (le fil est sur son Accueil)
export const pratiquesFranchise: Destination = { chemin: '/infos', libelle: 'Bonnes pratiques', court: 'Pratiques', description: 'Les bonnes pratiques du réseau et mes propositions', icone: <TipsAndUpdatesOutlined />, iconeActive: <TipsAndUpdates />, sprint: 'Choix 217' }
// Chiffres (refonte vague 5, 51A) : Performance et Budgets réunis sous une entrée, en onglets
export const chiffres: Destination = { chemin: '/performance', libelle: 'Chiffres', description: 'Performance des magasins, écarts au budget, clôtures et rapport du mois', icone: <QueryStatsOutlined />, iconeActive: <QueryStats />, sprint: 'Refonte' }
// Budget prévisionnel (Joseph, 10/11/2026) : les budgets de l'année ont leur entrée du menu, à côté de Chiffres
export const budgetPrevisionnel: Destination = { chemin: '/budgets', libelle: 'Budget prévisionnel', court: 'Budget', description: 'Budgets de l’année des magasins : construire, envoyer et valider', icone: <RequestQuoteOutlined />, iconeActive: <RequestQuote />, sprint: 'Refonte' }
// Simulateurs de l'équipe (choix 157, Joseph 14/11/2026) : un magasin ou plusieurs, juste sous le Budget prévisionnel
export const simulateursEquipe: Destination = { chemin: '/simulateurs', libelle: 'Simulateurs', court: 'Simuler', description: 'Simuler pour un magasin, ou un levier sur plusieurs magasins', icone: <CalculateOutlined />, iconeActive: <Calculate />, sprint: 'Choix 157' }
// Gamme (Joseph, 29/12/2026) : l'outil des franchisés, une partie à part à côté des Simulateurs
export const gammeCommande: Destination = { chemin: '/gamme', libelle: 'Gamme', court: 'Gamme', description: 'Gamme par univers, cœur de gamme, déstockage et commande d’un magasin', icone: <LiquorOutlined />, iconeActive: <Liquor />, sprint: 'Sprint 22' }
// Marché extérieur (Joseph, 16/11/2026) : le plan d'action d'un magasin, aussi depuis le menu, comme les Simulateurs
export const marcheExterieur: Destination = { chemin: '/marche-exterieur', libelle: 'Prospection', court: 'Prospection', description: 'Repérer les entreprises et prescripteurs autour d’un magasin, bâtir son plan d’action', icone: <HandshakeOutlined />, iconeActive: <Handshake />, sprint: 'Marché extérieur' }
// Pilotage (Joseph, 17/11/2026, propositions 286 à 292) : rapports, graphes et tableaux croisés sur tous les sujets
export const pilotageRapports: Destination = { chemin: '/pilotage', libelle: 'Pilotage', court: 'Pilotage', description: 'Rapports, graphes et tableaux croisés sur tous les indicateurs', icone: <InsightsOutlined />, iconeActive: <Insights />, sprint: 'Pilotage' }
// Concurrence (Joseph, 08/12/2026) : magasins exposés, enseignes concurrentes, repères des estimations de CA
export const concurrence: Destination = { chemin: '/concurrence', libelle: 'Concurrence', description: 'Concurrents suivis autour des magasins : menaces, enseignes, CA estimé', icone: <StoreMallDirectoryOutlined />, iconeActive: <StoreMallDirectory />, sprint: 'Sprint 22' }
// Mon journal (Joseph, 30/12/2026) : les magasins où le Directeur est passé, pour le souvenir ; à lui seul (0071)
export const journalPerso: Destination = { chemin: '/journal', libelle: 'Mon journal', court: 'Journal', description: 'Les magasins où je suis passé, quand, ce que j’en retiens, et ceux pas encore vus', icone: <AutoStoriesOutlined />, iconeActive: <AutoStories />, sprint: 'Sprint 22', roles: ['directeur'] }
export const secondaires: Destination[] = [journalPerso, demandes, chiffres, pilotageRapports, budgetPrevisionnel, simulateursEquipe, gammeCommande, marcheExterieur, concurrence, agenda]
export const pourRole = (liste: Destination[], role: string | undefined) => liste.filter((d) => !d.roles || (!!role && d.roles.includes(role)))

// Évolution du parc (Joseph, 23/11/2026) : quitte les onglets de Chiffres pour la rubrique Réseau, sous Visites.
// Tout le parc : pas pour un Coach ou un Responsable Régional rattaché à un périmètre
export const evolution: Destination = { chemin: '/evolution', libelle: 'Évolution du parc', court: 'Évolution', description: 'Ouvertures et sorties par année, à venir sur 12 mois', icone: <TimelineOutlined />, sprint: 'Mise en page 23/11' }
// Réglages : Équipe et Paramètres
export const parametres: Destination[] = [
  { chemin: '/equipe', libelle: 'Équipe', description: 'Organisation, portefeuilles, postes à pourvoir, collaborateurs, franchisés', icone: <GroupsOutlined />, iconeActive: <Groups />, sprint: 'Sprint 2' },
  { chemin: '/parametres/reglages', libelle: 'Paramètres', description: 'Charge des Coachs, import et export, alertes, nine box, audits', icone: <SettingsOutlined />, sprint: 'Sprint 5' },
  // Utilisateurs et droits (Joseph, 11/12/2026) : tous les comptes se gèrent dans l'app, plus dans Supabase
  { chemin: '/parametres/utilisateurs', libelle: 'Utilisateurs', description: 'Comptes, rôles, magasins rattachés, fins d’accès, droits du réseau', icone: <ManageAccountsOutlined />, sprint: 'Sprint 22' },
]

// Menu latéral sur PC, en rubriques titrées (Joseph, 09/11/2026, choix 2A de la refonte ; Animation : vague 3, 27A).
// Vague 5 (51A) : dix entrées. La santé du parc devient une vue des Magasins, Budgets et Performance deviennent Chiffres,
// Équipe et Paramètres passent au menu du compte. Joseph (10/11/2026) : le Budget prévisionnel ressort de Chiffres.
export interface Rubrique { titre: string; destinations: Destination[] }
// Administrateur (0060) : un RR, un Coach ou la Direction qui gère aussi les utilisateurs ; Réglages réduit à Utilisateurs
export const reglagesAdministrateur: Rubrique = { titre: 'Réglages', destinations: parametres.filter((d) => d.chemin === '/parametres/utilisateurs') }
export function rubriquesMenu(sansParametres?: boolean, administrateur?: boolean, role?: string): Rubrique[] {
  return [
    { titre: 'Mon travail', destinations: [accueil, taches, agenda, ...pourRole([journalPerso], role)] },
    // Joseph (17/11/2026) : Réseau = Magasins, Santé du parc, Visites ; les chiffres et outils passent sous Performance
    // Joseph (29/12/2026) : Déploiements dans la Santé du parc, Évolution du parc dans Magasins (onglets), hors du menu
    { titre: 'Réseau', destinations: [magasins, sante, visites, carnetReseau] },
    { titre: 'Performance', destinations: [chiffres, pilotageRapports, budgetPrevisionnel, simulateursEquipe, gammeCommande, marcheExterieur, concurrence] },
    { titre: 'Siège', destinations: [infosReseau, demandes] },
    // 309 (Joseph, 18/11/2026) : Équipe et Paramètres visibles dans le menu du Directeur, plus seulement dans le menu du compte
    ...(sansParametres ? (administrateur ? [reglagesAdministrateur] : []) : [{ titre: 'Réglages', destinations: parametres }]),
  ]
}

export const demandesFranchise: Destination = { ...demandes, libelle: 'Mes demandes', court: 'Demandes', description: 'Mes questions au siège et leurs réponses' }
// Menu du compte sur téléphone : ce que la barre du bas ne montre pas
export const menuTelephone = (role: string | undefined) => menuTelephoneRubriques(role).flatMap((r) => r.destinations)
// Vague 6 (Joseph, 10/11/2026) : le menu du compte sur téléphone rangé comme le menu du PC, en rubriques
// 308 (18/11/2026) : sans Magasins (déjà dans la barre du bas), Siège remonté avant Performance
// 25/11/2026 : sans Visites ni Carnet (dans la barre du bas) ; l'Agenda y arrive, sous « Mon travail »
export const menuTelephoneRubriques = (role: string | undefined, _sansEvolution = false): Rubrique[] => [
  { titre: 'Mon travail', destinations: pourRole([agenda, journalPerso], role) },
  { titre: 'Réseau', destinations: pourRole([sante], role) },
  { titre: 'Siège', destinations: pourRole([infosReseau, demandes], role) },
  { titre: 'Performance', destinations: pourRole([chiffres, pilotageRapports, budgetPrevisionnel, simulateursEquipe, gammeCommande, marcheExterieur, concurrence], role) },
].filter((r) => r.destinations.length)

// Espace d'un franchisé : ses magasins seulement, sans Paramètres
export const espaceFranchise: Destination[] = [
  { chemin: '/', libelle: 'Accueil', description: 'Mes chiffres, mes tâches, mes visites', icone: <HomeOutlined />, iconeActive: <Home />, sprint: 'Sprint 11' },
  { chemin: '/magasins', libelle: 'Mes magasins', court: 'Magasin', description: 'Fiche, chiffres, visites et campagnes', icone: <StorefrontOutlined />, iconeActive: <Storefront />, sprint: 'Sprint 11' },
  { chemin: '/budgets', libelle: 'Mon budget', court: 'Budget', description: 'Budget de l’année, suivi face au réel et saisies', icone: <RequestQuoteOutlined />, iconeActive: <RequestQuote />, sprint: 'Fusion' },
  // Choix 125 (Joseph, 13/11/2026) : embaucher, faire une promo, investir… chiffres en main
  { chemin: '/simulateurs', libelle: 'Simulateurs', court: 'Simuler', description: 'Embauche, promo, trésorerie, vente additionnelle, soirée, achat, investissement', icone: <CalculateOutlined />, iconeActive: <Calculate />, sprint: 'Choix 125' },
  { ...gammeCommande, description: 'Ma gamme par univers, mon cœur de gamme, mon déstockage et ma commande' },
  { ...marcheExterieur, description: 'Repérer les entreprises et prescripteurs autour de mon magasin, bâtir mon plan d’action' },
  { ...concurrence, description: 'Mes concurrents, leurs prix, les prix des enseignes dans la région et en France' },
  { ...pilotageRapports, description: 'Rapports, graphes et tableaux de mon magasin' },
  taches,
  demandesFranchise,
  pratiquesFranchise,
]
// Barre du bas du franchisé sur téléphone (refonte vague 5, 56A) : Accueil, Magasin, Messages, Tâches et « Plus »
// (Mon budget, Mes demandes, Bonnes pratiques)
// Vague 8 (109A) : le menu du franchisé en deux rubriques, comme celui de l'équipe
export const rubriquesFranchise = (liste: Destination[]): Rubrique[] => [
  { titre: 'Mon magasin', destinations: liste.filter((d) => ['/', '/magasins', '/budgets', '/pilotage', '/simulateurs', '/gamme', '/marche-exterieur', '/concurrence', '/taches'].includes(d.chemin)) },
  { titre: 'Échanger', destinations: liste.filter((d) => !['/', '/magasins', '/budgets', '/pilotage', '/simulateurs', '/gamme', '/marche-exterieur', '/concurrence', '/taches'].includes(d.chemin)) },
].filter((r) => r.destinations.length)
export const barreFranchise = (liste: Destination[]) => liste.filter((d) => ['/', '/magasins', '/taches'].includes(d.chemin))
export const plusFranchise = (liste: Destination[]) => liste.filter((d) => !['/', '/magasins', '/taches'].includes(d.chemin))

export const plus: Destination = {
  chemin: '/plus', libelle: 'Plus', description: 'Agenda, équipe et paramètres', icone: <MoreHoriz />, sprint: '',
}

export function destinationCourante(pathname: string): Destination {
  const toutes = [...secondaires, performance, sante, infosReseau, animation, evolution, deploiements, ...parametres, ...principales.slice(1)]
  // Rubriques de Paramètres ouvertes sur leur propre écran
  if (pathname.startsWith('/parametres/charge') || pathname.startsWith('/parametres/donnees')) return parametres[1]
  return toutes.find((d) => pathname.startsWith(d.chemin)) ?? (pathname.startsWith('/plus') || pathname.startsWith('/parametres') ? plus : principales[0])
}
