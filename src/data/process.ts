// Process du réseau, « qui fait, qui valide, qui est prévenu » (Joseph, 11/12/2026, au plus simple ; migration 0060).
// Réglés dans Réglages › Utilisateurs › Process par le Directeur ou un Administrateur, rangés dans la clé process
// d'app_config, écrits seulement par la fonction regler_process (journal des accès). Le budget garde sa validation :
// Directeur, Responsable Régional, et le Coach si l'interrupteur coach_valide_budget est ouvert (0059).
import { supabase } from '../lib/supabase'
import { ErreurUtilisateurs } from './utilisateurs'

export type RoleOuverture = 'directeur' | 'rr' | 'coach'
export type RoleDeploiement = 'rr' | 'directeur'
export interface ReglagesProcess {
  ouvertures: { prevenus: RoleOuverture[] } // prévenus d'une étape d'ouverture ou de reprise en retard
  deploiements: { porteur: 'coach' | 'rr'; prevenus: RoleDeploiement[] } // porteur par défaut ; il est toujours prévenu
}
export const PROCESS_DEFAUT: ReglagesProcess = { ouvertures: { prevenus: ['rr', 'directeur'] }, deploiements: { porteur: 'coach', prevenus: [] } }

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
  }
}

export async function reglerProcess<P extends keyof ReglagesProcess>(process: P, reglage: ReglagesProcess[P]) {
  const { error } = await supabase.rpc('regler_process', { p_process: process, p_reglage: reglage })
  if (!error) return
  if (error.code === 'PGRST202' || error.message?.includes('Could not find the function')) throw new ErreurUtilisateurs('Les process se règlent dès que la mise à jour 0060 de la base est passée.')
  if (error.message?.includes('acces_refuse')) throw new ErreurUtilisateurs('Seul le Directeur de réseau ou un Administrateur règle les process.')
  throw new ErreurUtilisateurs('Enregistrement impossible pour le moment. Réessaie dans un instant.')
}
