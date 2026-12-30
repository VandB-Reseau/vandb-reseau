// Process du réseau, « qui fait, qui valide, qui est prévenu » (Joseph, 11/12/2026, au plus simple ; migration 0060).
// Réglés dans Réglages › Utilisateurs › Process par le Directeur ou un Administrateur, rangés dans la clé process
// d'app_config, écrits seulement par la fonction regler_process (journal des accès). Le budget garde sa validation :
// Directeur, Responsable Régional, et le Coach si l'interrupteur coach_valide_budget est ouvert (0059).
import { supabase } from '../lib/supabase'
import { ErreurUtilisateurs } from './utilisateurs'

export type RoleOuverture = 'directeur' | 'rr' | 'coach'
export type RoleDeploiement = 'rr' | 'directeur'

// Notifications de la cloche (Joseph, 11/12/2026, migration 0061) : une ligne par événement, cochée par rôle.
// « porteur » : la personne qui porte la tâche. Le franchisé n'est proposé que pour ce qui lui est déjà montré
// (jamais le carnet, la nine box, le rythme de visite ni le rapport du mois de l'équipe).
// 18/12/2026 (Joseph, migration 0063) : l'Administrateur s'ajoute ; chaque ligne montre tous les rôles, ceux qui n'ont
// pas accès à l'information en case grisée, avec la raison (raisonNonPropose).
// 18/12/2026 (Joseph, migration 0064) : le compte rendu de visite officiel (et son PDF) est lu par le franchisé, qui
// peut donc en être prévenu (coché par défaut) ; seuls le carnet et les notes de l'équipe lui restent cachés.
export type RoleNotification = 'directeur' | 'direction' | 'rr' | 'coach' | 'administrateur' | 'franchise' | 'porteur'
export type EvenementNotification = 'tacheRetard' | 'compteRenduVisite' | 'compteRenduEchange' | 'visiteRetard' | 'nineBox'
  | 'alerteBudget' | 'alerteCarnet' | 'commentaireBudget' | 'rapportMois' | 'clotureMois'
export interface EvenementProcess { cle: EvenementNotification; libelle: string; permis: RoleNotification[]; defaut: RoleNotification[]; reserveEquipe?: string }
const EQUIPE: RoleNotification[] = ['directeur', 'direction', 'rr', 'coach', 'administrateur']
const EQUIPE_DEFAUT: RoleNotification[] = ['directeur', 'direction', 'rr', 'coach']
// Ordre des cases sur chaque ligne ; « Son porteur » s'ajoute en tête pour la tâche en retard
export const ROLES_NOTIFICATION: RoleNotification[] = ['directeur', 'direction', 'rr', 'coach', 'administrateur', 'franchise']
// Mêmes listes que regler_process (0063) ; défauts = comportement d'avant pour les événements qui existaient déjà
export const EVENEMENTS_NOTIFICATION: EvenementProcess[] = [
  { cle: 'tacheRetard', libelle: 'Tâche en retard', permis: ['porteur', ...EQUIPE], defaut: [] },
  { cle: 'compteRenduVisite', libelle: 'Compte rendu de visite publié (rapport après une visite en magasin, lu aussi par le franchisé avec son PDF)', permis: [...EQUIPE, 'franchise'], defaut: [...EQUIPE_DEFAUT, 'franchise'] },
  { cle: 'compteRenduEchange', libelle: 'Compte rendu d’échange publié (note après un appel ou un point, lue aussi par le franchisé)', permis: [...EQUIPE, 'franchise'], defaut: EQUIPE_DEFAUT },
  { cle: 'visiteRetard', libelle: 'Visite en retard (délai de la nine box dépassé)', permis: EQUIPE, defaut: ['rr', 'coach'], reserveEquipe: 'Le rythme des visites' },
  { cle: 'nineBox', libelle: 'Nine box mise à jour (le magasin change de case)', permis: EQUIPE, defaut: ['directeur', 'rr'], reserveEquipe: 'La nine box' },
  { cle: 'alerteBudget', libelle: 'Alerte du budget (ventes, marge, chiffres en retard, trésorerie)', permis: [...EQUIPE, 'franchise'], defaut: [] },
  { cle: 'alerteCarnet', libelle: 'Alerte notée dans le carnet', permis: EQUIPE, defaut: ['directeur', 'direction', 'rr'], reserveEquipe: 'Le carnet' },
  { cle: 'commentaireBudget', libelle: 'Commentaire sur un budget', permis: [...EQUIPE, 'franchise'], defaut: [...EQUIPE_DEFAUT, 'franchise'] },
  { cle: 'rapportMois', libelle: 'Rapport du mois disponible', permis: EQUIPE, defaut: EQUIPE_DEFAUT, reserveEquipe: 'Le rapport du mois' },
  { cle: 'clotureMois', libelle: 'Clôture du mois à faire (stock de fin de mois)', permis: ['franchise', 'coach', 'rr'], defaut: ['franchise'] },
]

// Pourquoi un rôle n'est pas proposé pour un événement (case grisée, info-bulle)
export function raisonNonPropose(e: EvenementProcess, role: RoleNotification): string {
  if (role === 'franchise' && e.cle === 'tacheRetard') return 'Le franchisé est prévenu par « Son porteur » quand la tâche lui revient.'
  if (role === 'franchise' && e.reserveEquipe) return `${e.reserveEquipe} reste réservé${/^La /.test(e.reserveEquipe) ? 'e' : ''} à l’équipe : le franchisé n’y a pas accès.`
  if (e.cle === 'clotureMois') return 'Rappel envoyé magasin par magasin : seulement au franchisé et à ceux qui le suivent au quotidien (Coach, Responsable Régional).'
  return 'Ce rôle n’a pas accès à cette information.'
}
export type ReglagesNotifications = Record<EvenementNotification, RoleNotification[]>

// Pages du menu cachées par rôle (Joseph, 30/12/2026, migration 0069) : « cacher ou non un onglet, sur les franchisés,
// les collaborateurs, n'importe qui ». Mêmes listes que regler_process (0069). Accueil, Magasins et Réglages restent
// toujours visibles. Cacher une page la retire du menu, de la barre du bas et de la recherche, et ferme son adresse.
export type RoleMenu = 'directeur' | 'direction' | 'rr' | 'coach' | 'franchise'
export const ROLES_MENU: RoleMenu[] = ['directeur', 'direction', 'rr', 'coach', 'franchise']
export interface PageMasquable { chemin: string; libelle: string; franchise?: string } // franchise : son libellé chez le franchisé
export const PAGES_MASQUABLES: PageMasquable[] = [
  { chemin: '/taches', libelle: 'Tâches', franchise: 'Tâches' },
  { chemin: '/plus/agenda', libelle: 'Agenda' },
  { chemin: '/plus/sante', libelle: 'Santé du parc' },
  { chemin: '/visites', libelle: 'Visites' },
  { chemin: '/carnet', libelle: 'Carnet' },
  { chemin: '/performance', libelle: 'Chiffres' },
  { chemin: '/pilotage', libelle: 'Pilotage', franchise: 'Pilotage' },
  { chemin: '/budgets', libelle: 'Budget prévisionnel', franchise: 'Mon budget' },
  { chemin: '/simulateurs', libelle: 'Simulateurs', franchise: 'Simulateurs' },
  { chemin: '/gamme', libelle: 'Gamme', franchise: 'Gamme' },
  { chemin: '/marche-exterieur', libelle: 'Prospection', franchise: 'Prospection' },
  { chemin: '/concurrence', libelle: 'Concurrence', franchise: 'Concurrence' },
  { chemin: '/infos', libelle: 'Animation', franchise: 'Bonnes pratiques' },
  { chemin: '/demandes', libelle: 'Demandes', franchise: 'Mes demandes' },
]
export type ReglagesMenus = Record<string, RoleMenu[]> // chemin → rôles qui ne voient pas la page
// Joseph (30/12/2026) : la Gamme retirée pour l'instant, sauf pour le Directeur de réseau qui la prépare
export const MENUS_DEFAUT: ReglagesMenus = { '/gamme': ['direction', 'rr', 'coach', 'franchise'] }
const permisMenu = (p: PageMasquable): RoleMenu[] => (p.franchise ? ROLES_MENU : ROLES_MENU.filter((r) => r !== 'franchise'))
export function normaliserMenus(v: unknown): ReglagesMenus {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return MENUS_DEFAUT
  const o = v as Record<string, unknown>
  return Object.fromEntries(PAGES_MASQUABLES.map((p) => [p.chemin, parmi(o[p.chemin], permisMenu(p)) ?? MENUS_DEFAUT[p.chemin] ?? []])
    .filter(([, roles]) => roles.length)) as ReglagesMenus
}
// La page est-elle cachée pour ce rôle ? (une sous-adresse suit sa page : /budgets/... comme /budgets)
export function pageCachee(menus: ReglagesMenus | undefined, chemin: string, role: string | undefined): boolean {
  if (!role) return false
  const m = menus ?? MENUS_DEFAUT
  return Object.entries(m).some(([c, roles]) => (chemin === c || chemin.startsWith(`${c}/`) || chemin.startsWith(`${c}?`)) && (roles as string[]).includes(role))
}
// Tout compte lit les pages cachées par la base (0069), le franchisé compris ; avant la mise à jour, les réglages par défaut
export async function lireMenusCaches(): Promise<ReglagesMenus> {
  try {
    const { data, error } = await supabase.rpc('menus_caches')
    return normaliserMenus(error ? null : data)
  } catch { return MENUS_DEFAUT }
}

export interface ReglagesProcess {
  menus: ReglagesMenus
  ouvertures: { prevenus: RoleOuverture[] } // prévenus d'une étape d'ouverture ou de reprise en retard
  deploiements: { porteur: 'coach' | 'rr'; prevenus: RoleDeploiement[] } // porteur par défaut ; il est toujours prévenu
  notifications: ReglagesNotifications
}
const NOTIFICATIONS_DEFAUT = Object.fromEntries(EVENEMENTS_NOTIFICATION.map((e) => [e.cle, e.defaut])) as ReglagesNotifications
export const PROCESS_DEFAUT: ReglagesProcess = { menus: MENUS_DEFAUT, ouvertures: { prevenus: ['rr', 'directeur'] }, deploiements: { porteur: 'coach', prevenus: [] }, notifications: NOTIFICATIONS_DEFAUT }

// Le compte est-il prévenu de cet événement ? Par son rôle, ou parce qu'il est Administrateur (0063)
export const prevenu = (process: ReglagesProcess | undefined, evenement: EvenementNotification, role: string | undefined, administrateur?: boolean) => {
  const roles = (process ?? PROCESS_DEFAUT).notifications[evenement] as string[]
  return (!!role && roles.includes(role)) || (!!administrateur && roles.includes('administrateur'))
}

const parmi = <T extends string>(v: unknown, permis: readonly T[]): T[] | null =>
  Array.isArray(v) ? permis.filter((p) => v.includes(p)) : null

export function normaliserProcess(v: unknown): ReglagesProcess {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, Record<string, unknown> | undefined>
  return {
    menus: normaliserMenus(o.menus),
    ouvertures: { prevenus: parmi(o.ouvertures?.prevenus, ['directeur', 'rr', 'coach'] as const) ?? PROCESS_DEFAUT.ouvertures.prevenus },
    deploiements: {
      porteur: o.deploiements?.porteur === 'rr' ? 'rr' : 'coach',
      prevenus: parmi(o.deploiements?.prevenus, ['rr', 'directeur'] as const) ?? PROCESS_DEFAUT.deploiements.prevenus,
    },
    notifications: Object.fromEntries(EVENEMENTS_NOTIFICATION.map((e) => [e.cle,
      parmi((o.notifications as Record<string, unknown> | undefined)?.[e.cle], e.permis) ?? e.defaut])) as ReglagesNotifications,
  }
}

// Le franchisé ne lit pas app_config : la base lui renvoie les seuls réglages des notifications (0061)
export async function lireProcessNotifications(): Promise<ReglagesProcess> {
  try {
    const { data, error } = await supabase.rpc('notifications_franchise')
    return normaliserProcess(error ? null : { notifications: data })
  } catch { return PROCESS_DEFAUT }
}

export async function reglerProcess<P extends keyof ReglagesProcess>(process: P, reglage: ReglagesProcess[P]) {
  const { error } = await supabase.rpc('regler_process', { p_process: process, p_reglage: reglage })
  if (!error) return
  if (error.code === 'PGRST202' || error.message?.includes('Could not find the function')) throw new ErreurUtilisateurs('Les process se règlent dès que la mise à jour 0060 de la base est passée.')
  // Avant 0063, la base refuse l'Administrateur ; avant 0061, elle ne connaît pas encore les notifications
  if (process === 'notifications' && error.message?.includes('format') && JSON.stringify(reglage).includes('administrateur')) throw new ErreurUtilisateurs('L’Administrateur se coche dès que la mise à jour 0063 de la base est passée.')
  if (process === 'menus' && error.message?.includes('format')) throw new ErreurUtilisateurs('L’accès aux modules se règle dès que la mise à jour 0069 de la base est passée.')
  if (process === 'notifications' && error.message?.includes('format')) throw new ErreurUtilisateurs('Les notifications se règlent dès que la mise à jour 0061 de la base est passée.')
  if (error.message?.includes('acces_refuse')) throw new ErreurUtilisateurs(process === 'menus' ? 'Seul le Directeur de réseau ou un Administrateur règle l’accès aux modules.' : 'Seul le Directeur de réseau ou un Administrateur règle les process.')
  throw new ErreurUtilisateurs('Enregistrement impossible pour le moment. Réessaie dans un instant.')
}
