// Espace d'un franchisé : la base ne lui renvoie que ses magasins (fonction espace_franchise),
// dans le format des tables ; l'app le lit comme le réseau complet.
import { normaliserPlans, type Priorite } from './planAction'
import { lireMenusCaches, lireProcessNotifications } from './process'
import { supabase } from '../lib/supabase'
import { couperSelonBase } from './accesEquipe'
import { assemblerReseau, ErreurChargement, modifierAssociesMagasin, type Tables } from './chargement'
import { enPlace } from './associes'
import { franchises } from './personnes'
import type { Reseau } from './modele'
import type { Piece } from '../lib/pieces'

export type IndicateurRepere = 'pmCave' | 'pmBar' | 'fluxCave' | 'fluxBar' | 'panier' | 'marge' | 'evolution'
export interface Repere { n: number; mediane: number; quartHaut: number; quartBas?: number } // quartBas : depuis 0020
export interface Reperes { mois: string; indicateurs: Partial<Record<IndicateurRepere, Repere>> }
export interface EspaceFranchise { franchise: string; reperes: Reperes | null }

// Aperçu par le Directeur de réseau : la même fonction, pour un franchisé et ses magasins
export interface Apercu { franchise: string; magasins: string[] }

type Ligne = Record<string, unknown>
interface Reponse {
  franchise?: string; app_config?: Tables['config']; store_overrides?: Ligne[]; reassigns?: Ligne[]; cs_overrides?: Ligne[]
  visits?: Ligne[]; store_finance?: Ligne[]; reperes?: Reperes | null
}

export async function chargerEspaceFranchise(apercu: Apercu | null, jour = new Date().toISOString().slice(0, 10)): Promise<Reseau> {
  const { data, error } = await supabase.rpc('espace_franchise', apercu ? { p_franchise: apercu.franchise, p_magasins: apercu.magasins } : {})
  if (error || !data || typeof data !== 'object') throw new ErreurChargement(error?.message ?? 'espace vide')
  const d = data as Reponse
  const reseau = assemblerReseau({
    config: [...(d.app_config ?? []), ...(await chargerAnimationFranchise(apercu)), ...(await chargerConcurrenceFranchise(apercu))], surcharges: d.store_overrides ?? [], affectations: d.reassigns ?? [], coachs: d.cs_overrides ?? [],
    recrues: [], visites: d.visits ?? [], evenements: [], finances: d.store_finance ?? [],
  }, jour)
  reseau.espace = { franchise: d.franchise ?? apercu?.franchise ?? '', reperes: d.reperes && typeof d.reperes === 'object' ? d.reperes : null }
  // Tâches nées dans « Équipe seule » : la base ne les renvoie plus (0019) ; écartées aussi ici
  reseau.actionsLibres = Object.fromEntries(Object.entries(reseau.actionsLibres).map(([m, l]) => [m, l.filter((a) => a.fil !== 'equipe')]))
  reseau.plans = await chargerPlansFranchise(apercu)
  // Ses notifications suivent les process du réseau (0061) ; sans la mise à jour, les réglages par défaut
  // Pages cachées par le Directeur (0069) : lues par une fonction, le franchisé ne lit pas app_config
  const [process, menus] = await Promise.all([lireProcessNotifications(), lireMenusCaches()])
  reseau.process = { ...process, menus }
  return reseau
}

// Refonte vague 5 (0044) : temps forts de l'année, parcours d'intégration et son suivi, au format des clés d'app_config.
// Équipements du magasin (0046) ; le franchisé les modifie par ecrire_equipements(). Opérations commerciales (0047),
// modifiées par ecrire_operations().
// En aperçu, le Directeur lit les clés et la rubrique lui-même. Base d'avant 0044 : rien, sans erreur.
async function chargerAnimationFranchise(apercu: Apercu | null): Promise<Tables['config']> {
  const lignes = (v: { temps_forts?: unknown; parcours_integration?: unknown; integration?: unknown; equipements?: unknown; operations?: unknown; exterieur?: unknown; deploiements?: unknown; parcours_ouverture?: unknown; ouvertures?: unknown }) => [
    { key: 'temps_forts', value: JSON.stringify(v.temps_forts ?? []) },
    { key: 'deploiements', value: JSON.stringify(deploiementsFranchise(v.deploiements)) },
    ...(v.parcours_integration ? [{ key: 'parcours_integration', value: JSON.stringify(v.parcours_integration) }] : []),
    { key: 'integration_magasins', value: JSON.stringify(v.integration ?? {}) },
    { key: 'equipements_magasins', value: JSON.stringify(v.equipements ?? {}) },
    { key: 'operations_magasins', value: JSON.stringify(v.operations ?? {}) },
    { key: 'exterieur_magasins', value: JSON.stringify(v.exterieur ?? {}) },
    // 0058 : étapes d'ouverture de ses magasins (jamais une reprise) et modèle des étapes
    ...(v.parcours_ouverture ? [{ key: 'parcours_ouverture', value: JSON.stringify(v.parcours_ouverture) }] : []),
    { key: 'ouvertures_magasins', value: JSON.stringify(ouverturesFranchise(v.ouvertures)) },
  ]
  if (apercu) {
    const [config, suivi] = await Promise.all([
      supabase.from('app_config').select('key,value').in('key', ['temps_forts', 'parcours_integration', 'deploiements', 'parcours_ouverture']),
      supabase.from('suivi_magasins').select('store_name,cle,valeur').in('cle', ['integration', 'equipements', 'operations', 'exterieur', 'deploiements', 'ouverture']).in('store_name', apercu.magasins),
    ])
    if (config.error) return []
    const cle = (k: string) => { const l = (config.data ?? []).find((x) => x.key === k); try { return l ? JSON.parse(String(l.value)) : undefined } catch { return undefined } }
    const parRubrique = (r: string) => (suivi.error ? {} : Object.fromEntries((suivi.data ?? []).filter((l) => l.cle === r).map((l) => [l.store_name, l.valeur])))
    return lignes({ temps_forts: cle('temps_forts'), parcours_integration: cle('parcours_integration'), ...Object.fromEntries((['integration', 'equipements', 'operations', 'exterieur'] as const).map((r) => [r, parRubrique(r)])),
      deploiements: apercuDeploiements(cle('deploiements'), parRubrique('deploiements') as Record<string, unknown>, apercu.magasins),
      parcours_ouverture: cle('parcours_ouverture'), ouvertures: parRubrique('ouverture') })
  }
  const { data, error } = await supabase.rpc('animation_franchise')
  return error || !data || typeof data !== 'object' ? [] : lignes(data as Record<string, unknown>)
}

// Concurrence de ses magasins et repères du réseau (0070), au format des clés d'app_config. En aperçu, le Directeur lit
// la rubrique et la clé lui-même. Base d'avant 0070 : rien, sans erreur.
async function chargerConcurrenceFranchise(apercu: Apercu | null): Promise<Tables['config']> {
  const lignes = (analyses: unknown, reperes: unknown) => [
    { key: 'concurrents_magasins', value: JSON.stringify(analyses ?? {}) },
    ...(reperes ? [{ key: 'concurrence_reperes', value: JSON.stringify(reperes) }] : []),
  ]
  if (apercu) {
    const [suivi, config] = await Promise.all([
      supabase.from('suivi_magasins').select('store_name,valeur').eq('cle', 'concurrence').in('store_name', apercu.magasins),
      supabase.from('app_config').select('key,value').eq('key', 'concurrence_reperes'),
    ])
    let reperes: unknown
    try { const l = (config.data ?? [])[0]; reperes = l ? JSON.parse(String(l.value)) : undefined } catch { reperes = undefined }
    return lignes(suivi.error ? {} : Object.fromEntries((suivi.data ?? []).map((l) => [l.store_name, l.valeur])), config.error ? undefined : reperes)
  }
  const { data, error } = await supabase.rpc('concurrence_franchise')
  if (error || !data || typeof data !== 'object') return []
  const d = data as { analyses?: unknown; reperes?: unknown }
  return lignes(d.analyses, d.reperes)
}

// Déploiements partagés avec le franchisé (0057) : chantiers marqués « franchise » qui concernent l'un de ses magasins,
// sans la liste des magasins concernés ; pour ses magasins, l'état, les étapes et le porteur de ces chantiers seulement.
// Remis au format de la clé « deploiements » (thematiques, valeurs, etapes, porteurs). Base d'avant 0057 : aucun.
type Objet = Record<string, unknown>
const objet = (v: unknown): Objet => (v && typeof v === 'object' && !Array.isArray(v) ? v as Objet : {})
function deploiementsFranchise(v: unknown) {
  const d = objet(v)
  const chantiers = Array.isArray(d.chantiers) ? d.chantiers.filter((t) => objet(t).id) : []
  const parMagasin = objet(d.magasins)
  const champ = (k: string) => Object.fromEntries(Object.entries(parMagasin).map(([m, x]) => [m, objet(objet(x)[k])]))
  return { thematiques: chantiers, valeurs: champ('valeurs'), etapes: champ('etapes'), porteurs: champ('porteurs'), journal: {} }
}
// Étapes d'ouverture de ses magasins (0058) : seulement les étapes, jamais la reprise
function ouverturesFranchise(v: unknown) {
  return Object.fromEntries(Object.entries(objet(v)).map(([m, x]) => [m, { etapes: objet(objet(x).etapes), par: '', maj: '' }]))
}
// Aperçu par le Directeur : le même tri, fait ici
function apercuDeploiements(config: unknown, lignes: Objet, magasins: string[]) {
  const ths = Array.isArray(objet(config).thematiques) ? (objet(config).thematiques as unknown[]).map(objet) : []
  const chantiers = ths.filter((t) => t.franchise === true && (!Array.isArray(t.magasins) || (t.magasins as unknown[]).some((m) => magasins.includes(String(m)))))
    .map((t) => Object.fromEntries(Object.entries(t).filter(([k]) => k !== 'magasins')))
  const ids = new Set(chantiers.map((t) => String(t.id)))
  const garder = (o: unknown) => Object.fromEntries(Object.entries(objet(o)).filter(([k]) => ids.has(k)))
  return { chantiers, magasins: Object.fromEntries(Object.entries(lignes).map(([m, x]) => [m, { valeurs: garder(objet(x).valeurs), etapes: garder(objet(x).etapes), porteurs: garder(objet(x).porteurs) }])) }
}

// Plan d'action de ses magasins (0043) : titres et statuts, jamais l'objectif chiffré. En aperçu, le Directeur lit la
// rubrique et l'app retire l'objectif. Base d'avant 0043 : aucun plan, sans erreur.
async function chargerPlansFranchise(apercu: Apercu | null): Promise<Record<string, Priorite[]>> {
  if (apercu) {
    const { data, error } = await supabase.from('suivi_magasins').select('store_name,valeur').eq('cle', 'plan').in('store_name', apercu.magasins)
    if (error) return {}
    return Object.fromEntries(Object.entries(normaliserPlans(Object.fromEntries((data ?? []).map((l) => [l.store_name, l.valeur])))).map(([m, l]) => [m, l.map((p) => ({ ...p, objectif: '' }))]))
  }
  const { data, error } = await supabase.rpc('plans_franchise')
  return error ? {} : normaliserPlans(data)
}

// ── Accès des franchisés, gérés par le Directeur de réseau ──
export interface AccesFranchise { userId: string; email: string; franchise: string; magasins: string[]; ouvertLe: string; derniereConnexion: string }

export class ErreurAcces extends Error {}
const messages: Record<string, string> = {
  compte_introuvable: 'Aucun compte n’existe avec cet email. Crée-le dans Réglages, Utilisateurs.',
  format: 'Cet email n’est pas valide.',
  compte_equipe: 'Ce compte appartient à l’équipe V and B : il ne peut pas devenir un accès franchisé.',
  compte_deja_pris: 'Ce compte est déjà l’accès d’un autre franchisé.',
  sans_magasin: 'Ce franchisé n’a aucun magasin en place.',
  acces_refuse: 'Seul le Directeur de réseau peut gérer les accès.',
}
function erreur(e: { message?: string; code?: string } | null): never {
  const cle = Object.keys(messages).find((k) => e?.message?.includes(k))
  if (cle) throw new ErreurAcces(messages[cle])
  if (e?.code === 'PGRST202' || e?.message?.includes('Could not find the function')) throw new ErreurAcces('Les accès franchisés ne sont pas encore activés dans la base.')
  throw new ErreurAcces('Enregistrement impossible pour le moment. Réessaie dans un instant.')
}

// null : accès pas encore activés dans la base (script non passé)
export async function listerAcces(): Promise<AccesFranchise[] | null> {
  const { data, error } = await supabase.rpc('liste_acces_franchises')
  if (error || !Array.isArray(data)) return null
  return (data as Ligne[]).map((a) => ({
    userId: String(a.user_id), email: String(a.email ?? ''), franchise: String(a.franchise ?? ''),
    magasins: Array.isArray(a.magasins) ? a.magasins.map(String) : [], ouvertLe: String(a.ouvert_le ?? '').slice(0, 10), derniereConnexion: String(a.derniere_connexion ?? '').slice(0, 10),
  }))
}

export async function ouvrirAcces(email: string, franchise: string, magasins: string[]) {
  const { error } = await supabase.rpc('ouvrir_acces_franchise', { p_email: email.trim(), p_franchise: franchise, p_magasins: magasins })
  if (error) erreur(error)
}

export async function couperAcces(userId: string) {
  const error = await couperSelonBase(userId, 'couper_acces_franchise')
  if (error) erreur(error)
}

// ── Comptes des franchisés, créés et supprimés par la fonction Supabase « comptes » (supabase/functions/comptes) ──
// null : fonction pas encore déployée (on garde alors le compte créé à la main dans Supabase)
async function appelComptes(corps: Record<string, unknown>): Promise<Ligne | null> {
  const { data, error } = await supabase.functions.invoke('comptes', { body: corps })
  if (!error) return (data ?? {}) as Ligne
  const contexte = (error as { context?: unknown }).context
  if (!(contexte instanceof Response)) return null // fonction injoignable : pas encore déployée
  const lu = await contexte.json().catch(() => ({})) as { erreur?: string }
  if (lu.erreur && lu.erreur in messages) throw new ErreurAcces(messages[lu.erreur])
  if (lu.erreur) throw new ErreurAcces('Enregistrement impossible pour le moment. Réessaie dans un instant.')
  return null // réponse qui ne vient pas de notre fonction (absente, ou modèle de Supabase pas encore remplacé)
}

// Ouvre l'accès en créant le compte s'il n'existe pas. Mot de passe provisoire : null si le compte avait déjà le sien
export async function creerEtOuvrirAcces(email: string, franchise: string, magasins: string[]): Promise<string | null> {
  const compte = await appelComptes({ action: 'creer', email: email.trim() })
  await ouvrirAcces(email, franchise, magasins)
  return typeof compte?.mot_de_passe === 'string' ? compte.mot_de_passe : null
}

export async function nouveauMotDePasse(userId: string): Promise<string> {
  const compte = await appelComptes({ action: 'reinitialiser', user: userId })
  if (typeof compte?.mot_de_passe !== 'string') throw new ErreurAcces('La création des comptes depuis l’app n’est pas encore activée dans Supabase.')
  return compte.mot_de_passe
}

// Supprime le compte ; sans la fonction, l'accès est seulement coupé
export async function supprimerCompte(userId: string) {
  if (!(await appelComptes({ action: 'supprimer', user: userId }))) await couperAcces(userId)
}

async function majAcces(userId: string, franchise: string, magasins: string[]) {
  const { error } = await supabase.rpc('maj_acces_franchise', { p_user: userId, p_franchise: franchise, p_magasins: magasins })
  if (error) erreur(error)
}

// Magasins en place d'un franchisé, dans l'ordre du réseau
export const magasinsDuFranchise = (reseau: Reseau, nom: string) => franchises(reseau).find((f) => f.nom === nom)?.magasins.map((m) => m.nom) ?? null

// Après chaque chargement du réseau par le Directeur : les accès suivent les associés et les renommages.
// Un franchisé introuvable (renommé hors de l'app) garde ses magasins, pour ne jamais lui couper l'accès par erreur.
export async function synchroniserAcces(reseau: Reseau): Promise<void> {
  const liste = await listerAcces()
  if (!liste) return
  for (const a of liste) {
    // Associé sorti de tous ses magasins : plus aucun magasin
    const sorti = Object.values(reseau.associes).some((l) => l.some((x) => x.nom === a.franchise))
    const magasins = magasinsDuFranchise(reseau, a.franchise) ?? (sorti ? [] : null)
    if (!magasins || (magasins.length === a.magasins.length && magasins.every((m) => a.magasins.includes(m)))) continue
    await majAcces(a.userId, a.franchise, magasins).catch(() => undefined)
  }
}

// Fiche du compte d'un franchisé (Joseph, 31/12/2026) : rattacher ou retirer un magasin passe par ses associés,
// pour que la synchronisation ne défasse jamais le changement. Retirer pose sa sortie au jour (historique gardé).
export async function changerMagasinAcces(reseau: Reseau, a: { userId: string; franchise: string; magasins: string[] }, magasin: string, rattacher: boolean): Promise<string[]> {
  const nom = a.franchise
  await modifierAssociesMagasin(reseau, magasin, (l) => {
    if (!rattacher) return l.map((x) => (x.nom === nom && enPlace(x, reseau.jour) ? { ...x, sortie: reseau.jour } : x))
    return l.some((x) => x.nom === nom) ? l.map((x) => (x.nom === nom ? { ...x, sortie: '' } : x)) : [...l, { id: '', nom, entree: reseau.jour, sortie: '', mandats: [] }]
  })
  const voulus = new Set(rattacher ? [...a.magasins, magasin] : a.magasins.filter((x) => x !== magasin))
  const magasins = reseau.magasins.map((m) => m.nom).filter((x) => voulus.has(x))
  await majAcces(a.userId, nom, magasins)
  return magasins
}

// Un franchisé renommé dans l'app : son accès suit
export async function renommerAcces(ancien: string, nouveau: string, magasins: string[]) {
  const liste = await listerAcces()
  for (const a of liste ?? []) if (a.franchise === ancien) await majAcces(a.userId, nouveau, magasins.length ? magasins : a.magasins).catch(() => undefined)
}

// Franchisé supprimé : son compte est supprimé (ou son accès coupé, tant que la fonction « comptes » n'est pas déployée)
export async function supprimerComptesDe(nom: string) {
  for (const a of (await listerAcces()) ?? []) if (a.franchise === nom) await supprimerCompte(a.userId)
}

// Repères réseau d'un magasin pour l'équipe (fiche avant visite). null : pas assez de chiffres,
// ou fonction pas encore activée dans la base
export async function chargerReperesEquipe(magasins: string[]): Promise<Reperes | null> {
  const { data, error } = await supabase.rpc('reperes_equipe', { p_magasins: magasins })
  return !error && data && typeof data === 'object' ? data as Reperes : null
}

// ── Actions du franchisé sur ses magasins (script supabase/migrations/0007_actions_franchise.sql) ──
// La base vérifie que le magasin est le sien et y inscrit son nom et la date.
export class ErreurAction extends Error {}
function erreurAction(e: { message?: string; code?: string }): never {
  if (e.code === 'PGRST202' || e.message?.includes('Could not find the function')) throw new ErreurAction('Les tâches ne peuvent pas encore être modifiées depuis ton espace. Ton Coach peut le faire pour toi.')
  if (e.message?.includes('action_introuvable')) throw new ErreurAction('Cette tâche a été modifiée entre-temps. Recharge la page et réessaie.')
  throw new ErreurAction('La tâche n’a pas pu être enregistrée. Vérifie ta connexion et réessaie.')
}

export async function ajouterActionFranchise(magasin: string, action: string, porteur: string, echeance: string, pieces: Piece[] = []) {
  const { error } = await supabase.rpc('ajouter_action_franchise', { p_store: magasin, p_action: action, p_porteur: porteur, p_echeance: echeance, ...(pieces.length ? { p_pieces: pieces } : {}) })
  if (error) erreurAction(error)
}

// Tâche du plan « Marché extérieur » (0049) : créée, modifiée ou supprimée par le franchisé depuis son plan
export async function tacheExterieurFranchise(magasin: string, t: { id?: string; cible: string; nom: string; action: string; porteur: string; echeance: string; supprimer?: boolean }): Promise<string> {
  const { data, error } = await supabase.rpc('tache_exterieur_franchise', { p_store: magasin, p_id: t.id ?? '', p_cible: t.cible, p_nom: t.nom, p_action: t.action, p_porteur: t.porteur, p_echeance: t.echeance, p_supprimer: !!t.supprimer })
  if (error) erreurAction(error)
  return typeof data === 'string' ? data : ''
}

// Point d'une campagne constaté fait par le franchisé depuis sa tâche (0051) ; il ne rouvre que ses propres constats
export async function constatCampagneFranchise(magasin: string, campagne: string, point: string, fait: boolean) {
  const { error } = await supabase.rpc('constat_campagne_franchise', { p_store: magasin, p_campagne: campagne, p_point: point, p_fait: fait })
  if (error) erreurAction(error)
}

// Étape d'ouverture qui revient au franchisé (0058) : faite (date) ou rouverte ('')
export async function etapeOuvertureFranchise(magasin: string, etape: string, fait: string) {
  const { error } = await supabase.rpc('etape_ouverture_franchise', { p_store: magasin, p_etape: etape, p_fait: fait || null })
  if (error) erreurAction(error)
}

// Action hors visite (libre) ou action du plan d'une visite (visite, index, texte vérifié par la base)
// Statut d'une tâche posé par le franchisé (0043) : à faire, en cours, bloquée avec sa raison
export async function statutActionFranchise(magasin: string, statut: '' | 'en_cours' | 'bloquee', raison: string, cible: { libre: string } | { visite: number; index: number; texte: string }) {
  const base = { p_store: magasin, p_statut: statut || 'a_faire', p_raison: raison }
  const { error } = await supabase.rpc('statut_action_franchise', 'libre' in cible ? { ...base, p_libre: cible.libre } : { ...base, p_visite: cible.visite, p_index: cible.index, p_texte: cible.texte })
  if (error) erreurAction(error)
}
export async function marquerActionFranchise(magasin: string, faite: boolean, cible: { libre: string } | { visite: number; index: number; texte: string }) {
  const { error } = await supabase.rpc('marquer_action_franchise', 'libre' in cible
    ? { p_store: magasin, p_faite: faite, p_libre: cible.libre }
    : { p_store: magasin, p_faite: faite, p_visite: cible.visite, p_index: cible.index, p_texte: cible.texte })
  if (error) erreurAction(error)
}
