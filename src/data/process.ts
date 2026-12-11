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
export type RoleNotification = 'directeur' | 'direction' | 'rr' | 'coach' | 'franchise' | 'porteur'
export type EvenementNotification = 'tacheRetard' | 'compteRenduVisite' | 'compteRenduEchange' | 'visiteRetard' | 'nineBox'
  | 'alerteBudget' | 'alerteCarnet' | 'commentaireBudget' | 'rapportMois' | 'clotureMois'
export interface EvenementProcess { cle: EvenementNotification; libelle: string; permis: RoleNotification[]; defaut: RoleNotification[] }
const EQUIPE: RoleNotification[] = ['directeur', 'direction', 'rr', 'coach']
// Mêmes listes que regler_process (0061) ; défauts = comportement d'avant pour les événements qui existaient déjà
export const EVENEMENTS_NOTIFICATION: EvenementProcess[] = [
  { cle: 'tacheRetard', libelle: 'Tâche en retard', permis: ['porteur', 'directeur', 'direction', 'rr', 'coach'], defaut: [] },
  { cle: 'compteRenduVisite', libelle: 'Compte rendu de visite publié', permis: EQUIPE, defaut: EQUIPE },
  { cle: 'compteRenduEchange', libelle: 'Compte rendu d’échange publié (appel, point)', permis: [...EQUIPE, 'franchise'], defaut: EQUIPE },
  { cle: 'visiteRetard', libelle: 'Visite en retard (délai de la nine box dépassé)', permis: EQUIPE, defaut: ['rr', 'coach'] },
  { cle: 'nineBox', libelle: 'Nine box mise à jour (le magasin change de case)', permis: EQUIPE, defaut: ['directeur', 'rr'] },
  { cle: 'alerteBudget', libelle: 'Alerte du budget (ventes, marge, chiffres en retard, trésorerie)', permis: [...EQUIPE, 'franchise'], defaut: [] },
  { cle: 'alerteCarnet', libelle: 'Alerte notée dans le carnet', permis: EQUIPE, defaut: ['directeur', 'direction', 'rr'] },
  { cle: 'commentaireBudget', libelle: 'Commentaire sur un budget', permis: [...EQUIPE, 'franchise'], defaut: [...EQUIPE, 'franchise'] },
  { cle: 'rapportMois', libelle: 'Rapport du mois disponible', permis: EQUIPE, defaut: EQUIPE },
  { cle: 'clotureMois', libelle: 'Clôture du mois à faire (stock de fin de mois)', permis: ['franchise', 'coach', 'rr'], defaut: ['franchise'] },
]
export type ReglagesNotifications = Record<EvenementNotification, RoleNotification[]>

export interface ReglagesProcess {
  ouvertures: { prevenus: RoleOuverture[] } // prévenus d'une étape d'ouverture ou de reprise en retard
  deploiements: { porteur: 'coach' | 'rr'; prevenus: RoleDeploiement[] } // porteur par défaut ; il est toujours prévenu
  notifications: ReglagesNotifications
}
const NOTIFICATIONS_DEFAUT = Object.fromEntries(EVENEMENTS_NOTIFICATION.map((e) => [e.cle, e.defaut])) as ReglagesNotifications
export const PROCESS_DEFAUT: ReglagesProcess = { ouvertures: { prevenus: ['rr', 'directeur'] }, deploiements: { porteur: 'coach', prevenus: [] }, notifications: NOTIFICATIONS_DEFAUT }

// Le rôle du compte est-il prévenu de cet événement ?
export const prevenu = (process: ReglagesProcess | undefined, evenement: EvenementNotification, role: string | undefined) =>
  !!role && ((process ?? PROCESS_DEFAUT).notifications[evenement] as string[]).includes(role)

const parmi = <T extends string>(v: unknown, permis: readonly T[]): T[] | null =>
  Array.isArray(v) ? permis.filter((p) => v.includes(p)) : null

export function normaliserProcess(v: unknown): ReglagesProcess {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, Record<string, unknown> | undefined>
  return {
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
  // Avant 0061, la base ne connaît pas encore les notifications
  if (process === 'notifications' && error.message?.includes('format')) throw new ErreurUtilisateurs('Les notifications se règlent dès que la mise à jour 0061 de la base est passée.')
  if (error.message?.includes('acces_refuse')) throw new ErreurUtilisateurs('Seul le Directeur de réseau ou un Administrateur règle les process.')
  throw new ErreurUtilisateurs('Enregistrement impossible pour le moment. Réessaie dans un instant.')
}
