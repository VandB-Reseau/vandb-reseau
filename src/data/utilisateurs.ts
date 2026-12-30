// Utilisateurs et droits gérés dans l'app (Joseph, 11/12/2026 ; migration 0059 et fonction Supabase « comptes ») :
// tous les comptes, leur rôle, leurs magasins, leur fin d'accès, le journal des accès et deux interrupteurs du réseau.
// Le Directeur de réseau seul ; la base refuse tout autre compte.
import { supabase } from '../lib/supabase'

export type RoleCollaborateur = 'directeur' | 'rr' | 'coach' | 'direction' | 'controle_gestion'
export const ROLES_COLLABORATEURS: { role: RoleCollaborateur; libelle: string }[] = [
  { role: 'directeur', libelle: 'Directeur de réseau' },
  { role: 'rr', libelle: 'Responsable Régional' },
  { role: 'coach', libelle: 'Coach' },
  { role: 'direction', libelle: 'Direction' },
  { role: 'controle_gestion', libelle: 'Contrôle de gestion' },
]
export const libelleRoleCompte = (r: string) => ROLES_COLLABORATEURS.find((x) => x.role === r)?.libelle ?? (r === 'franchise' ? 'Franchisé' : 'Sans rôle')

export interface Utilisateur {
  userId: string
  email: string
  role: string // directeur, rr, coach, direction, controle_gestion, franchise, sans_acces (coupé) ou vide
  nom: string
  roleAvant: string // rôle d'un accès coupé, rendu en le rouvrant
  nomAvant: string
  franchise: string
  magasins: string[]
  controleGestion: boolean // désigné au contrôle de gestion (en plus de son rôle, ou seul)
  administrateur: boolean // RR, Coach ou Direction qui gère aussi les utilisateurs (0060)
  fin: string // dernier jour d'accès (AAAA-MM-JJ), vide si sans fin
  derniereConnexion: string
  creeLe: string
  moi: boolean
}

// Compte qu'un Administrateur ne gère pas (0060) : un Directeur, même coupé, ou un autre Administrateur
export const compteReserve = (u: Utilisateur) => u.administrateur || u.role === 'directeur' || u.roleAvant === 'directeur'

// Rôle à afficher : le contrôle de gestion désigné sans autre rôle en est un
export const roleEffectif = (u: Utilisateur) => (u.role === 'sans_acces' ? u.roleAvant || '' : u.role === '' && u.controleGestion ? 'controle_gestion' : u.role)
export const estFranchiseCompte = (u: Utilisateur) => roleEffectif(u) === 'franchise' || !!u.franchise && u.role !== '' && !ROLES_COLLABORATEURS.some((r) => r.role === roleEffectif(u))
export type Etat = 'actif' | 'coupe' | 'termine' | 'sans_role'
export function etatCompte(u: Utilisateur, jour: string): Etat {
  if (u.role === 'sans_acces') return 'coupe'
  if (u.fin && u.fin < jour) return 'termine'
  if (!roleEffectif(u)) return 'sans_role'
  return 'actif'
}

export class ErreurUtilisateurs extends Error {}
const messages: Record<string, string> = {
  acces_refuse: 'Seul le Directeur de réseau ou un Administrateur gère les utilisateurs.',
  compte_reserve: 'Le compte d’un Directeur ou d’un Administrateur se gère par le Directeur de réseau.',
  directeur_reserve: 'Seul le Directeur de réseau nomme un Directeur.',
  administrateur_role: 'Un Administrateur est un Responsable Régional, un Coach ou la Direction.',
  son_compte: 'Ton propre compte ne se modifie pas ici.',
  dernier_directeur: 'Il faut toujours au moins un Directeur de réseau sans date de fin. Nomme d’abord un autre Directeur.',
  compte_franchise: 'Ce compte est l’accès d’un franchisé. Coupe d’abord cet accès.',
  compte_introuvable: 'Ce compte n’existe plus. Recharge la page.',
  rien_a_rouvrir: 'Ce compte n’avait pas de rôle à rendre : choisis-en un.',
  compte_directeur: 'Le compte d’un Directeur ne se supprime pas. Retire-lui d’abord ce rôle.',
  compte_equipe: 'Ce compte appartient à l’équipe V and B.',
  format: 'Une information manque ou n’est pas valide.',
}
function erreur(e: { message?: string; code?: string } | null): never {
  const cle = Object.keys(messages).find((k) => e?.message?.includes(k))
  if (cle) throw new ErreurUtilisateurs(messages[cle])
  if (e?.code === 'PGRST202' || e?.message?.includes('Could not find the function')) throw new ErreurUtilisateurs('La gestion des utilisateurs n’est pas encore activée dans la base.')
  throw new ErreurUtilisateurs('Enregistrement impossible pour le moment. Réessaie dans un instant.')
}
export const messageUtilisateurs = (e: unknown) => (e instanceof Error && e.message ? e.message : 'Enregistrement impossible pour le moment. Réessaie dans un instant.')

type Ligne = Record<string, unknown>
const texte = (v: unknown) => (typeof v === 'string' ? v : '')

// null : migration 0059 pas encore passée
export async function listerUtilisateurs(): Promise<Utilisateur[] | null> {
  const { data, error } = await supabase.rpc('liste_utilisateurs')
  if (error || !Array.isArray(data)) return null
  return (data as Ligne[]).map((u) => ({
    userId: String(u.user_id), email: texte(u.email), role: texte(u.role), nom: texte(u.nom), roleAvant: texte(u.role_avant), nomAvant: texte(u.nom_avant),
    franchise: texte(u.franchise), magasins: Array.isArray(u.magasins) ? u.magasins.map(String) : [], controleGestion: u.controle_gestion === true, administrateur: u.administrateur === true,
    fin: texte(u.fin).slice(0, 10), derniereConnexion: texte(u.derniere_connexion).slice(0, 10), creeLe: texte(u.cree_le).slice(0, 10), moi: u.moi === true,
  }))
}

const appel = async (fn: string, args: Record<string, unknown>) => {
  const { error } = await supabase.rpc(fn, args)
  if (error) erreur(error)
}
export const definirRole = (userId: string, role: RoleCollaborateur, nom: string) => appel('definir_role', { p_user: userId, p_role: role, p_nom: nom.trim() })
export const couperAccesCompte = (userId: string) => appel('couper_acces', { p_user: userId })
export const rouvrirAcces = (userId: string) => appel('rouvrir_acces', { p_user: userId })
export const definirFinAcces = (userId: string, fin: string) => appel('definir_fin_acces', { p_user: userId, p_fin: fin || null })
export const designerAdministrateur = (userId: string, oui: boolean) => appel('designer_administrateur', { p_user: userId, p_oui: oui })
export const reglerDroit = (cle: CleDroit, actif: boolean) => appel('regler_droit', { p_cle: cle, p_actif: actif })

// ── Fonction Supabase « comptes » : créer, réinitialiser, supprimer
async function comptes(corps: Ligne): Promise<Ligne> {
  const { data, error } = await supabase.functions.invoke('comptes', { body: corps })
  if (!error) return (data ?? {}) as Ligne
  const contexte = (error as { context?: unknown }).context
  const lu = contexte instanceof Response ? await contexte.json().catch(() => ({})) as { erreur?: string } : {}
  if (lu.erreur && lu.erreur in messages) throw new ErreurUtilisateurs(messages[lu.erreur])
  if (!lu.erreur) throw new ErreurUtilisateurs('La création des comptes depuis l’app n’est pas encore activée dans Supabase.')
  throw new ErreurUtilisateurs('Enregistrement impossible pour le moment. Réessaie dans un instant.')
}
// Compte d'un collaborateur : créé s'il n'existe pas. Mot de passe provisoire : vide si le compte avait déjà le sien
export async function creerCompteCollaborateur(email: string): Promise<{ userId: string; motDePasse: string }> {
  const r = await comptes({ action: 'creer', email: email.trim().toLowerCase(), equipe: true })
  return { userId: texte(r.user_id), motDePasse: texte(r.mot_de_passe) }
}
export async function nouveauMotDePasseCompte(userId: string): Promise<string> {
  const r = await comptes({ action: 'reinitialiser', user: userId })
  if (!texte(r.mot_de_passe)) throw new ErreurUtilisateurs('La création des comptes depuis l’app n’est pas encore activée dans Supabase.')
  return texte(r.mot_de_passe)
}
export async function supprimerCompteUtilisateur(userId: string) {
  await comptes({ action: 'supprimer', user: userId })
}

// ── Interrupteurs du réseau (macro, pas case par case : Joseph, 11/12/2026)
export type CleDroit = 'coach_valide_budget' | 'controle_gestion_parametres'
export type Interrupteurs = Record<CleDroit, boolean>
export const INTERRUPTEURS_DEFAUT: Interrupteurs = { coach_valide_budget: false, controle_gestion_parametres: true }
export async function lireInterrupteurs(): Promise<Interrupteurs | null> {
  const { data, error } = await supabase.rpc('droits_du_reseau')
  if (error || !data || typeof data !== 'object') return null
  const d = data as Ligne
  return { coach_valide_budget: d.coach_valide_budget === true, controle_gestion_parametres: d.controle_gestion_parametres !== false }
}

// ── Journal des accès (Directeur seul)
export interface EntreeJournal { id: number; le: string; par: string; cible: string; action: string; detail: string }
export async function lireJournal(limite = 200): Promise<EntreeJournal[] | null> {
  const { data, error } = await supabase.from('acces_journal').select('id, le, par_email, cible_email, action, detail').order('le', { ascending: false }).limit(limite)
  if (error || !Array.isArray(data)) return null
  return (data as Ligne[]).map((e) => ({ id: Number(e.id), le: texte(e.le), par: texte(e.par_email), cible: texte(e.cible_email), action: texte(e.action), detail: texte(e.detail) }))
}

// ── Tableau « Qui voit, qui modifie quoi », par rôle, d'après les interrupteurs
export type Niveau = 'tout' | 'perimetre' | 'lecture' | 'siens' | 'reperes' | 'admin' | 'non'
export const LIBELLE_NIVEAU: Record<Niveau, string> = { tout: 'Tout le réseau', perimetre: 'Ses magasins', lecture: 'Lecture seule', siens: 'Les siens', reperes: 'Repères anonymes', admin: 'Si Administrateur', non: 'Non' }
export const COLONNES_DROITS = ['Directeur', 'Responsable Régional', 'Coach', 'Direction', 'Contrôle de gestion', 'Franchisé'] as const
export function tableauDroits(i: Interrupteurs): { sujet: string; niveaux: Niveau[] }[] {
  return [
    { sujet: 'Voir les magasins', niveaux: ['tout', 'perimetre', 'perimetre', 'lecture', 'non', 'siens'] },
    { sujet: 'Visites et comptes rendus', niveaux: ['tout', 'perimetre', 'perimetre', 'lecture', 'non', 'lecture'] },
    { sujet: 'Tâches', niveaux: ['tout', 'perimetre', 'perimetre', 'lecture', 'non', 'siens'] },
    { sujet: 'Carnet de l’équipe', niveaux: ['tout', 'perimetre', 'perimetre', 'tout', 'non', 'non'] },
    { sujet: 'Budgets et chiffres', niveaux: ['tout', 'perimetre', 'perimetre', 'lecture', 'lecture', 'siens'] },
    { sujet: 'Valider un budget', niveaux: ['tout', 'perimetre', i.coach_valide_budget ? 'perimetre' : 'non', 'non', 'non', 'non'] },
    // Le franchisé lit la médiane et le quart supérieur du réseau, sans nom de magasin (« Repères réseau », reperes_reseau)
    { sujet: 'Médianes et comparaisons du réseau', niveaux: ['tout', 'tout', 'tout', 'tout', 'tout', 'reperes'] },
    { sujet: 'Paramètres des budgets', niveaux: ['tout', 'lecture', 'non', 'lecture', i.controle_gestion_parametres ? 'tout' : 'lecture', 'non'] },
    { sujet: 'Magasins, affectations, équipe, campagnes', niveaux: ['tout', 'lecture', 'lecture', 'lecture', 'non', 'non'] },
    { sujet: 'Utilisateurs, droits et process', niveaux: ['tout', 'admin', 'admin', 'admin', 'non', 'non'] },
  ]
}
