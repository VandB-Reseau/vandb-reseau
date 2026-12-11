// Fonction Supabase « comptes » : comptes créés, réinitialisés et supprimés depuis l'app (23/10/2026 ; tous les comptes
// depuis le 11/12/2026, page Utilisateurs). À coller dans Supabase > Edge Functions > Deploy a new function > Via Editor,
// sous le nom « comptes » (puis redéployer à chaque changement de ce fichier).
// Réservée au Directeur de réseau et à l'Administrateur (0060) (rôle relu dans la base, jamais dans le jeton ; un compte
// arrivé à sa fin d'accès est refusé). L'Administrateur ne touche ni au compte d'un Directeur ni à celui d'un autre
// Administrateur. Aucun e-mail envoyé par Supabase : le Directeur transmet lui-même les identifiants, et le mot de passe
// provisoire est changé à la première connexion. Chaque action est notée dans le journal des accès (migration 0059).
//   { action: 'creer', email }                 → crée le compte d'un franchisé (refusé si c'est un compte de l'équipe)
//   { action: 'creer', email, equipe: true }   → crée le compte d'un collaborateur ; le rôle se pose ensuite par definir_role
//     (un compte déjà créé mais jamais connecté reçoit un nouveau mot de passe provisoire ; sinon il garde le sien)
//   { action: 'reinitialiser', user } → nouveau mot de passe provisoire pour tout compte, sauf le sien
//   { action: 'supprimer', user }     → supprime un compte, sauf le sien et celui d'un Directeur ; son accès part avec lui
import { createClient, type User } from 'npm:@supabase/supabase-js@2.45.4'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reponse = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const base = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const EQUIPE = ['directeur', 'rr', 'coach']
const role = (u: User) => String(u.app_metadata?.role ?? '')

// 12 caractères sans lettres ambiguës (0/O, 1/l/I), par groupes de 4 : facile à recopier
function motDePasse(): string {
  const lettres = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const tirage = crypto.getRandomValues(new Uint32Array(12))
  const s = Array.from(tirage, (n) => lettres[n % lettres.length]).join('')
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`
}

async function parEmail(email: string): Promise<User | null> {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await base.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    const u = data.users.find((x) => x.email?.toLowerCase() === email)
    if (u) return u
    if (data.users.length < 200) return null
  }
  return null
}

async function provisoire(u: User) {
  const mot = motDePasse()
  const { error } = await base.auth.admin.updateUserById(u.id, { password: mot, user_metadata: { ...u.user_metadata, mot_de_passe_provisoire: true } })
  if (error) throw error
  return reponse({ user_id: u.id, email: u.email, mot_de_passe: mot })
}

// Journal des accès (0059) ; sans la table (migration pas encore passée), rien n'est noté
async function noter(par: User, cible: { id?: string; email?: string } | null, action: string, detail = '') {
  await base.from('acces_journal').insert({ par: par.id, par_email: par.email, cible: cible?.id ?? null, cible_email: cible?.email ?? null, action, detail })
    .then(() => undefined, () => undefined)
}

// Fin d'accès passée (0059) : le compte n'a plus de droits, même Directeur
// Administrateur (0060) : un RR, un Coach ou la Direction désigné par le Directeur
async function estAdministrateur(u: User): Promise<boolean> {
  if (!['rr', 'coach', 'direction'].includes(role(u))) return false
  const { data, error } = await base.from('administrateurs').select('user_id').eq('user_id', u.id).maybeSingle()
  return !error && !!data
}
// Compte qu'un Administrateur ne touche pas : un Directeur (même coupé) ou un autre Administrateur
async function reserve(u: User): Promise<boolean> {
  if (role(u) === 'directeur' || String(u.app_metadata?.role_avant ?? '') === 'directeur') return true
  const { data, error } = await base.from('administrateurs').select('user_id').eq('user_id', u.id).maybeSingle()
  return error ? true : !!data
}

async function accesTermine(u: User): Promise<boolean> {
  const { data, error } = await base.from('acces_temporaires').select('fin').eq('user_id', u.id).maybeSingle()
  if (error || !data?.fin) return false
  const paris = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date())
  return String(data.fin) < paris
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: connecte } = await base.auth.getUser(jeton)
    if (!connecte?.user) return reponse({ erreur: 'non_connecte' }, 401)
    const { data: moi } = await base.auth.admin.getUserById(connecte.user.id)
    if (!moi?.user || await accesTermine(moi.user)) return reponse({ erreur: 'acces_refuse' }, 403)
    const estDirecteur = role(moi.user) === 'directeur'
    if (!estDirecteur && !await estAdministrateur(moi.user)) return reponse({ erreur: 'acces_refuse' }, 403)
    const directeur = moi.user
    const interdit = async (u: User) => !estDirecteur && await reserve(u)

    const corps = await req.json().catch(() => ({})) as { action?: string; email?: unknown; user?: unknown; equipe?: unknown }
    if (corps.action === 'creer') {
      const email = typeof corps.email === 'string' ? corps.email.trim().toLowerCase() : ''
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reponse({ erreur: 'format' }, 400)
      const existant = await parEmail(email)
      if (existant) {
        if (corps.equipe !== true && EQUIPE.includes(role(existant))) return reponse({ erreur: 'compte_equipe' }, 409)
        // Compte déjà créé mais jamais utilisé : on redonne un mot de passe provisoire ; sinon il garde le sien
        if (!existant.last_sign_in_at) {
          if (await interdit(existant)) return reponse({ erreur: 'compte_reserve' }, 409)
          return await provisoire(existant)
        }
        return reponse({ user_id: existant.id, email: existant.email, existant: true })
      }
      const mot = motDePasse()
      const { data, error } = await base.auth.admin.createUser({ email, password: mot, email_confirm: true, user_metadata: { mot_de_passe_provisoire: true } })
      if (error || !data.user) throw error ?? new Error('creation')
      await noter(directeur, data.user, 'Compte créé', corps.equipe === true ? 'collaborateur' : 'franchisé')
      return reponse({ user_id: data.user.id, email: data.user.email, mot_de_passe: mot })
    }
    if (corps.action === 'reinitialiser' || corps.action === 'supprimer') {
      if (typeof corps.user !== 'string') return reponse({ erreur: 'format' }, 400)
      const { data } = await base.auth.admin.getUserById(corps.user)
      if (!data?.user) return corps.action === 'supprimer' ? reponse({ supprime: true }) : reponse({ erreur: 'compte_introuvable' }, 404)
      if (data.user.id === directeur.id) return reponse({ erreur: 'son_compte' }, 409)
      if (await interdit(data.user)) return reponse({ erreur: 'compte_reserve' }, 409)
      if (corps.action === 'reinitialiser') {
        await noter(directeur, data.user, 'Nouveau mot de passe provisoire')
        return await provisoire(data.user)
      }
      if (role(data.user) === 'directeur') return reponse({ erreur: 'compte_directeur' }, 409)
      await noter(directeur, data.user, 'Compte supprimé')
      const { error } = await base.auth.admin.deleteUser(data.user.id)
      if (error) throw error
      return reponse({ supprime: true })
    }
    return reponse({ erreur: 'format' }, 400)
  } catch (err) {
    return reponse({ erreur: String((err as Error).message ?? err) }, 500)
  }
})
