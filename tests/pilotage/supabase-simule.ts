import { expect, type Page, type Route } from '@playwright/test'
import type { Hypotheses } from '../../src/pilotage/moteur/types'
import { MAGASINS, magasinFictif } from './donnees-fictives'
import { ouvrirOnglet } from '../supabase-simule'

export const COMPTE = { email: 'joseph@vandb.test', motDePasse: 'bon-mot-de-passe' }

export interface MagasinSimule {
  magasin: string
  statut: 'propose' | 'en_discussion' | 'valide' | null
  hypotheses: Hypotheses | null
  maj_le: string | null
  base?: Hypotheses | null
  ajustements?: Record<string, unknown>
  groupe_id?: number | null
  parametres?: Record<string, unknown> | null // paramètres figés à la validation (lot 38)
  ajustements_siege?: Record<string, unknown> | null // lot 41 : position du siège (0022)
  envoye_le?: string | null
}
export type QuadrimestreSimule = { store_name: string; annee: number; quadrimestre: number; achats: number | null; variation_stock: number | null; charges_externes: number | null; impots_taxes: number | null; personnel: number | null; tresorerie: number | null }
export type PartSimulee = { store_name: string; annee: number; univers: string; part: number }
export type MessageSimule = {
  id: number; store_name: string; annee: number; sujet?: string; texte: string; auteur: string | null; auteur_role: string | null; auteur_nom: string | null; cree_le: string
  // Commentaires (migration 0025) : point commenté, réponse à, « Résolu »
  ancre?: string; ancre_libelle?: string | null; parent?: number | null; resolu_le?: string | null; resolu_par_role?: string | null; resolu_par_nom?: string | null
  // 0037 : équipe seule, collègues prévenus
  equipe?: boolean; mentions?: string[]
}
export type VersionSimulee = { id: number; store_name: string; annee: number; statut: string; base: unknown; ajustements: Record<string, unknown>; auteur_role: string | null; auteur_nom: string | null; cree_le: string }
export type ActionSimulee = {
  id: number; store_name: string; type_alerte: string; intitule: string; responsable: string; echeance: string | null; statut: string
  annee: number; depart: number | null; mois_depart: number | null; cree_par_role: string | null; cree_par_nom: string | null; cree_le: string; faite_le: string | null
}
export type CorrespondanceSimulee = { store_name: string; compte: string; rubrique: string }
export interface VenteSimulee { store_name: string; mois: string; univers: string; famille: string; ca_ht: number; ca_ttc: number | null; marge_ht: number | null }
export interface TicketsSimules { store_name: string; mois: string; univers: string; tickets: number }
export interface PretSimule { id: number; store_name: string; libelle: string; mode: 'initial' | 'restant'; montant: number; taux: number; duree: number | null; debut: string; differe: number; mensualite: number | null }
export interface PersonneSimulee { id: number; store_name: string; poste: string; categorie: string; heures_hebdo: number; brut_mensuel: number; primes: { mois: number; montant: number }[]; entree: string | null; sortie: string | null }
export interface PersonnelMoisSimule { store_name: string; annee: number; mois: number; frais: number | null; heures: number | null }
export interface PosteCommunSimule { id: number; magasins: string[]; poste: string; categorie: string; heures_hebdo: number; brut_mensuel: number; entree: string | null; sortie: string | null; repartition: string; cles: Record<string, number> }
export interface FraisSimule { store_name: string; code: string; libelle: string; rubrique: string; annuel: number | null; taux_ca: number | null }
export interface GroupeSimule { id: number; nom: string; cibles: Record<string, unknown> | null }
export interface OptionsSimulation {
  // Téléphone : le compte de résultat s'ouvre mois par mois (18A) ; les anciens tests lisent le tableau complet
  compteParMois?: boolean
  role?: 'directeur' | 'rr' | 'coach' | 'franchise' | 'aucun'
  magasins?: MagasinSimule[]
  reseau?: Record<string, unknown> | null
  groupes?: GroupeSimule[]
  parametres?: Record<string, unknown> | null // null : pas encore enregistrés pour l'année
  reel?: VenteSimulee[]
  tickets?: TicketsSimules[]
  codes?: { code: string; store_name: string }[]
  equipe?: PersonneSimulee[]
  prets?: PretSimule[]   // table emprunts (0026)
  frais?: FraisSimule[]
  coachs?: Record<string, string>
  rrs?: Record<string, string[]>
  quadrimestres?: QuadrimestreSimule[]
  personnelMois?: PersonnelMoisSimule[]     // 0067 : frais de personnel et heures du mois
  postesCommuns?: PosteCommunSimule[]       // 0067 : postes partagés entre magasins
  stocks?: StockSimule[]
  parts?: PartSimulee[]
  correspondances?: CorrespondanceSimulee[]
  messages?: MessageSimule[]
  actions?: ActionSimulee[]
  versions?: VersionSimulee[]
  ouvertures?: { store_name: string; ouverture: string }[]
  ouverturesReseau?: { store_name: string; ouverture: string }[] // 0024 : fiche magasin de l'app réseau
  versionsNommees?: VersionNommeeSimulee[]
  simulations?: SimulationSimulee[] | null   // null : table absente (migration 0031 pas encore passée)
  sansBilan?: boolean                         // migration 0056 pas encore passée : pas de colonnes du bilan
  panne?: boolean
  panneEcriture?: boolean
  // Lot 39 : paramètres d'autres années (l'année absente reprend « parametres »), contrôle de gestion, journal
  parametresAnnees?: Record<number, Record<string, unknown> | null>
  parametreur?: boolean
  controleGestion?: { user_id: string; email: string; ajoute_le: string }[]
  journal?: JournalSimule[]
  comptesConnus?: string[] // emails de comptes de connexion existants
  // Années du pilotage (0027) ; absentes : table pas encore créée, l'app suit le calendrier
  // Préparation de la fusion (0028) ; absentes : fonctions pas encore créées
  concordance?: { store_name: string; mois: string; ca_caisse: number | null; tickets_caisse: number | null; ca_reseau: number | null; tickets_reseau: number | null }[]
  orphelins?: { store_name: string; lignes: number; nouveau_nom: string | null }[]
  gammes?: GammeSimulee[]                     // liste partagée avec le test : une écriture d'ailleurs s'y simule
  gammeSansEtats?: boolean                    // avant la migration 0073 : pas de colonne etat_le
  gammeReferentiel?: Record<string, unknown> | null
  annees?: { annee: number; etat: 'campagne' | 'suivi' | 'close'; campagne_le?: string | null; suivi_le?: string | null; close_le?: string | null }[]
}
// Gamme (0065) ; gammeReferentiel null : migration pas encore passée
export type GammeSimulee = { store_name: string; exports: Record<string, unknown>; suivi: Record<string, unknown>; version: number; maj_le: string; maj_nom: string | null; etat_le?: string }
export type StockSimule = { store_name: string; annee: number; mois: number; cave: number | null; bar: number | null; exterieur?: number | null }
export type JournalSimule = { id: number; annee: number; rubrique: string; avant: unknown; apres: unknown; par_email: string | null; le: string }

export type SimulationSimulee = { id: number; store_name: string; type: string; nom: string; donnees: Record<string, unknown>; resume: string; auteur: string; auteur_role: string | null; auteur_nom: string | null; cree_le: string
  evenement?: string | null; edition?: number | null; realise?: Record<string, unknown> | null; realise_nom?: string | null; realise_le?: string | null; modifie_le?: string | null }
export type VersionNommeeSimulee = { id: number; store_name: string; annee: number; nom: string; base: unknown; ajustements: Record<string, unknown>; auteur: string | null; auteur_role: string | null; auteur_nom: string | null; cree_le: string }

// Écritures reçues par la base simulée, pour les vérifier dans les tests
export interface Ecriture { table: string; methode: string; corps: unknown; filtre: string }

export const magasinsParDefaut: MagasinSimule[] = [
  { magasin: MAGASINS[0], statut: 'valide', hypotheses: magasinFictif, maj_le: '2026-10-20T09:30:00Z' },
  { magasin: MAGASINS[1], statut: 'en_discussion', hypotheses: { ...magasinFictif, familles: magasinFictif.familles.map((f) => ({ ...f, evolution: 0 })) }, maj_le: '2026-10-22T16:05:00Z' },
  { magasin: MAGASINS[2], statut: null, hypotheses: null, maj_le: null },
]

// Gamme : version posée par la base, écriture refusée si la version lue n'est plus la bonne (aucune ligne touchée)
function repondreGamme(route: Route, table: string, url: URL, options: OptionsSimulation, ecritures: Ecriture[]) {
  const req = route.request(), un = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
  if (!options.gammeReferentiel) return route.fulfill({ status: 404, json: { code: 'PGRST205', message: 'Could not find the table in the schema cache' } })
  const ref = options.gammeReferentiel, gammes = (options.gammes ??= [])
  const egal = (k: string) => url.searchParams.get(k)?.replace(/^eq\./, '')
  // États datés (0073) : un par jour et par magasin ; sans date, celui du 26/10/2026
  if (table === 'gammes' && options.gammeSansEtats && (url.search.includes('etat_le') || (req.postData() ?? '').includes('etat_le'))) return route.fulfill({ status: 400, json: { code: '42703', message: 'column gammes.etat_le does not exist' } })
  if (!options.gammeSansEtats) for (const g of gammes) g.etat_le ??= '2026-10-26'
  const ici = (g: GammeSimulee) => g.store_name === egal('store_name') && (!egal('etat_le') || g.etat_le === egal('etat_le'))
  if (req.method() === 'GET') {
    const lignes = table === 'gammes' ? gammes.filter(ici).sort((a, b) => (b.etat_le ?? '').localeCompare(a.etat_le ?? ''))
      : Object.entries(ref).map(([cle, valeur]) => ({ cle, valeur })).filter((l) => (url.searchParams.get('cle') ?? '').includes(l.cle))
    return route.fulfill({ json: un ? lignes[0] ?? null : lignes })
  }
  const corps = req.postDataJSON()
  ecritures.push({ table, methode: req.method(), corps, filtre: url.search })
  if (options.panneEcriture) return route.fulfill({ status: 500, json: { message: 'indisponible' } })
  if (table === 'gamme_referentiel') { for (const l of corps as { cle: string; valeur: unknown }[]) ref[l.cle] = l.valeur; return route.fulfill({ status: 201, body: '' }) }
  if (req.method() === 'POST') {
    if (gammes.some((g) => g.store_name === corps.store_name && g.etat_le === corps.etat_le)) return route.fulfill({ status: 409, json: { code: '23505', message: 'duplicate key' } })
    gammes.push({ exports: {}, suivi: {}, ...corps, version: 1, maj_le: '2026-10-27T09:00:00Z', maj_nom: null })
    return route.fulfill({ status: 201, json: un ? { version: 1 } : [{ version: 1 }] })
  }
  const g = gammes.find((x) => ici(x) && String(x.version) === egal('version'))
  if (!g) return route.fulfill({ json: [] })
  if (corps.etat_le && gammes.some((x) => x !== g && x.store_name === g.store_name && x.etat_le === corps.etat_le)) return route.fulfill({ status: 409, json: { code: '23505', message: 'duplicate key' } })
  Object.assign(g, corps, { version: g.version + 1 })
  return route.fulfill({ json: [{ version: g.version }] })
}

// Simule l'authentification et les fonctions de la base partagée : seul COMPTE est accepté
// Base du pilotage (schéma « pilotage ») : à appeler APRÈS simulerSupabase de l'app réseau, qui répond au reste
export async function simulerPilotage(page: Page, options: OptionsSimulation = {}): Promise<Ecriture[]> {
  const ecritures: Ecriture[] = []
  if (!options.compteParMois) await page.addInitScript(() => { try { if (!localStorage.getItem('pilotage.compteTelephone')) localStorage.setItem('pilotage.compteTelephone', 'tableau') } catch { /* rien */ } })
  // État de la base simulée : les écritures sont relues au chargement suivant
  const magasins = structuredClone(options.magasins ?? magasinsParDefaut).map((m) => ({ ajustements: {}, base: null, groupe_id: null, ...m }))
  const groupes = structuredClone(options.groupes ?? [])
  let reseau = options.reseau ?? null
  const reel = { reel_mensuel: structuredClone(options.reel ?? []) as (VenteSimulee | TicketsSimules)[], reel_tickets: structuredClone(options.tickets ?? []) as (VenteSimulee | TicketsSimules)[] }
  let codes = structuredClone(options.codes ?? [])
  let equipe = structuredClone(options.equipe ?? [])
  let prets = structuredClone(options.prets ?? [])
  let frais = structuredClone(options.frais ?? [])
  let quadrimestres = structuredClone(options.quadrimestres ?? [])
  let personnelMois = structuredClone(options.personnelMois ?? [])
  let postesCommuns = structuredClone(options.postesCommuns ?? [])
  let stocks = structuredClone(options.stocks ?? [])
  let parts = structuredClone(options.parts ?? [])
  let correspondances = structuredClone(options.correspondances ?? [])
  let messages = structuredClone(options.messages ?? [])
  const versions = structuredClone(options.versions ?? [])
  let actions = structuredClone(options.actions ?? [])
  let ouvertures = structuredClone(options.ouvertures ?? [])
  let versionsNommees = structuredClone(options.versionsNommees ?? [])
  let simulations = options.simulations === null ? null : structuredClone(options.simulations ?? [])
  // Auteur posé par la base, comme le déclencheur de 0011
  const nomDuRole: Record<string, string | null> = { directeur: null, coach: 'Coach Nord', rr: 'RR Nord', franchise: 'Franchise Test' }
  const parametres = options.parametres === null ? null : options.parametres ?? { tauxRedevance: 0.02, tauxPublicite: 0.01 }
  const parametresAnnees = new Map<number, Record<string, unknown> | null>(Object.entries(options.parametresAnnees ?? {}).map(([a, v]) => [Number(a), v]))
  const parametresDe = (annee: number) => (parametresAnnees.has(annee) ? parametresAnnees.get(annee)! : parametres)
  let controleGestion = structuredClone(options.controleGestion ?? [])
  const journal = structuredClone(options.journal ?? [])
  const annees = options.annees ? structuredClone(options.annees) : null
  // Filtres PostgREST utilisés par l'app : eq, gte, lte, in, is.null
  const filtrer = <T extends Record<string, unknown>>(lignes: T[], params: URLSearchParams) => lignes.filter((l) => [...params.entries()].every(([k, v]) => {
    if (k === 'select' || k === 'order' || k === 'offset' || k === 'limit') return true
    const [op, ...reste] = v.split('.')
    const x = reste.join('.'), y = String(l[k])
    if (op === 'is' && x === 'null') return l[k] === null || l[k] === undefined
    if (op === 'in') return x.replace(/^\(|\)$/g, '').split(',').map((v) => v.replace(/^"|"$/g, '')).includes(y)
    return op === 'eq' ? y === x : op === 'gte' ? y >= x : op === 'lte' ? y <= x : true
  }))
  await page.route('https://supabase.test/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    // Fusion avec l'app réseau : connexion et rôle sont simulés par la base de l'app réseau (tests/supabase-simule.ts)
    const schema = req.headers()['accept-profile'] ?? req.headers()['content-profile']
    if (schema !== 'pilotage') return route.fallback()
    if (options.panne) return route.fulfill({ status: 500, json: { message: 'indisponible' } })
    if (url.pathname === '/rest/v1/rpc/mes_droits') {
      const controle = options.parametreur && options.role !== 'directeur'
      return route.fulfill({ json: { parametrer: options.role === undefined || options.role === 'directeur' || !!options.parametreur, controle_gestion: !!controle } })
    }
    if (url.pathname === '/rest/v1/rpc/budgets_du_compte') return route.fulfill({ json: { magasins, reseau, groupes } })
    if (url.pathname === '/rest/v1/rpc/concordance_ca' || url.pathname === '/rest/v1/rpc/magasins_orphelins') {
      if (!options.concordance) return route.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Could not find the function in the schema cache' } })
      if (url.pathname === '/rest/v1/rpc/magasins_orphelins') return route.fulfill({ json: options.orphelins ?? [] })
      const annee = (req.postDataJSON() as { p_annee: number }).p_annee
      return route.fulfill({ json: options.concordance.filter((l) => l.mois.startsWith(String(annee))) })
    }
    if (url.pathname === '/rest/v1/rpc/ouvertures_reseau') return route.fulfill({ json: options.ouverturesReseau ?? [] })
    // Réel totalisé par magasin et par mois, comme pilotage.reel_du_compte
    if (url.pathname === '/rest/v1/rpc/reel_du_compte') {
      const annee = (req.postDataJSON() as { p_annee: number }).p_annee
      type L = { magasin: string; mois: string; ca: number; marge: number; ca_marge: number; ttc: number; tickets: number; ttc_cave: number; ttc_bar: number; tickets_cave: number; tickets_bar: number }
      const lignes = new Map<string, L>()
      const ligne = (magasin: string, mois: string) => {
        const cle = `${magasin}|${mois.slice(0, 7)}`
        if (!lignes.has(cle)) lignes.set(cle, { magasin, mois: mois.slice(0, 7), ca: 0, marge: 0, ca_marge: 0, ttc: 0, tickets: 0, ttc_cave: 0, ttc_bar: 0, tickets_cave: 0, tickets_bar: 0 })
        return lignes.get(cle)!
      }
      const dansAnnees = (mois: string) => [annee, annee - 1].includes(Number(mois.slice(0, 4)))
      for (const v of reel.reel_mensuel as VenteSimulee[]) {
        if (!dansAnnees(v.mois)) continue
        const l = ligne(v.store_name, v.mois)
        l.ca += v.ca_ht; l.ttc += v.ca_ttc ?? 0
        if (v.univers === 'cave' || v.univers === 'bar') l[`ttc_${v.univers}`] += v.ca_ttc ?? 0
        if (v.marge_ht !== null) { l.marge += v.marge_ht; l.ca_marge += v.ca_ht }
      }
      for (const t of reel.reel_tickets as TicketsSimules[]) {
        if (!dansAnnees(t.mois)) continue
        const l = ligne(t.store_name, t.mois)
        l.tickets += t.tickets
        if (t.univers === 'cave' || t.univers === 'bar') l[`tickets_${t.univers}`] += t.tickets
      }
      return route.fulfill({ json: { mois: [...lignes.values()], coachs: options.coachs ?? {}, rrs: options.rrs ?? {} } })
    }
    const table = url.pathname.replace('/rest/v1/', '')
    if (table === 'gammes' || table === 'gamme_referentiel') return repondreGamme(route, table, url, options, ecritures)
    if (req.method() !== 'GET') {
      const corps = req.postDataJSON()
      const filtre = url.search
      ecritures.push({ table, methode: req.method(), corps, filtre })
      if (options.panneEcriture) return route.fulfill({ status: 500, json: { message: 'indisponible' } })
      const nom = decodeURIComponent(url.searchParams.get('store_name')?.replace(/^eq\./, '') ?? (corps as { store_name?: string })?.store_name ?? '')
      const m = magasins.find((x) => x.magasin === nom)
      if (table === 'budgets' && m) {
        const c = corps as Record<string, unknown>
        const creation = !m.statut && 'base' in c
        Object.assign(m, { ...('base' in c ? { base: c.base } : {}), ...('ajustements' in c ? { ajustements: c.ajustements } : {}), ...('hypotheses' in c ? { hypotheses: c.hypotheses } : {}) })
        // Comme garde_budget (0022) : le franchisé enregistre sans changer le statut, l'envoi le met en discussion ;
        // la position du siège suit les ajustements écrits par le Directeur
        if (options.role === 'franchise') {
          // 0066 : le franchisé crée le budget d'un magasin qui n'en a pas, toujours au statut proposé
          if (creation) { m.statut = 'propose'; m.ajustements_siege = {} }
          if (c.statut === 'en_discussion' && 'envoye_le' in c) { m.statut = 'en_discussion'; m.envoye_le = '2026-11-03T09:00:00Z' }
        } else {
          m.statut = (c.statut as MagasinSimule['statut']) ?? m.statut
          if ((options.role ?? 'directeur') === 'directeur' && ('ajustements' in c || creation)) m.ajustements_siege = structuredClone(m.ajustements ?? {})
        }
        m.maj_le = '2026-10-26T22:00:00Z'
      }
      if (table === 'cibles_reseau') reseau = (corps as { valeur: Record<string, unknown> }).valeur
      if (table === 'cibles_groupe') {
        const c = corps as { groupe_id: number; valeur: Record<string, unknown> }
        const g = groupes.find((x) => x.id === c.groupe_id)
        if (g) g.cibles = c.valeur
      }
      if (table === 'groupes' && req.method() === 'POST') {
        const id = Math.max(0, ...groupes.map((g) => g.id)) + 1
        groupes.push({ id, nom: (corps as { nom: string }).nom, cibles: null })
        return route.fulfill({ status: 201, json: { id } })
      }
      if (table === 'groupes' && req.method() === 'DELETE') {
        const id = Number(url.searchParams.get('id')?.replace(/^eq\./, ''))
        groupes.splice(groupes.findIndex((g) => g.id === id), 1)
        for (const x of magasins) if (x.groupe_id === id) x.groupe_id = null
      }
      if (table === 'rpc/resoudre_commentaire') {
        const c = corps as { p_id: number; p_resolu: boolean }
        const m = messages.find((x) => x.id === c.p_id && !x.parent)
        if (m) Object.assign(m, c.p_resolu
          ? { resolu_le: new Date().toISOString(), resolu_par_role: options.role ?? 'directeur', resolu_par_nom: nomDuRole[options.role ?? 'directeur'] ?? null }
          : { resolu_le: null, resolu_par_role: null, resolu_par_nom: null })
        return route.fulfill({ status: 204, body: '' })
      }
      // Rattachement d'un magasin renommé (0028) : Directeur seul ; ses lignes passent au nouveau nom
      if (table === 'rpc/renommer_magasin') {
        if ((options.role ?? 'directeur') !== 'directeur') return route.fulfill({ status: 400, json: { message: 'acces_refuse' } })
        const c = corps as { p_ancien: string; p_nouveau: string }
        const i = (options.orphelins ?? []).findIndex((o) => o.store_name === c.p_ancien)
        const lignes = i >= 0 ? options.orphelins!.splice(i, 1)[0].lignes : 0
        return route.fulfill({ json: { deplacees: Math.max(0, lignes - 1), restees: lignes ? 1 : 0 } })
      }
      // Années (0027) : mêmes règles que ouvrir_campagne, demarrer_suivi et clore_annee
      if (annees && ['rpc/ouvrir_campagne', 'rpc/demarrer_suivi', 'rpc/clore_annee'].includes(table)) {
        const a = (corps as { p_annee: number }).p_annee
        const l = annees.find((x) => x.annee === a)
        const quand = '2027-01-05T10:00:00Z'
        if ((options.role ?? 'directeur') !== 'directeur') return route.fulfill({ status: 400, json: { message: 'reserve_directeur' } })
        if (table === 'rpc/ouvrir_campagne') {
          const suivie = Math.max(...annees.filter((x) => x.etat !== 'campagne').map((x) => x.annee))
          if (a !== suivie + 1) return route.fulfill({ status: 400, json: { message: 'annee_inattendue' } })
          if (!l) annees.push({ annee: a, etat: 'campagne', campagne_le: quand })
        } else if (table === 'rpc/demarrer_suivi') {
          if (l?.etat !== 'campagne') return route.fulfill({ status: 400, json: { message: 'pas_de_campagne' } })
          Object.assign(l, { etat: 'suivi', suivi_le: quand })
        } else {
          if (l?.etat !== 'suivi' || !annees.some((x) => x.annee > a && x.etat === 'suivi')) return route.fulfill({ status: 400, json: { message: 'annee_pas_a_clore' } })
          Object.assign(l, { etat: 'close', close_le: quand })
        }
        return route.fulfill({ status: 204, body: '' })
      }
      if (table === 'rpc/remplacer_reel') {
        const c = corps as { p_ventes: VenteSimulee[]; p_tickets: TicketsSimules[] }
        for (const [t, lignes] of [['reel_mensuel', c.p_ventes], ['reel_tickets', c.p_tickets]] as const) {
          const vides = new Set(lignes.map((l) => `${l.store_name}|${l.mois}`))
          reel[t] = [...reel[t].filter((l) => !vides.has(`${l.store_name}|${l.mois}`)), ...lignes]
        }
        return route.fulfill({ json: c.p_ventes.length })
      }
      if ((table === 'reel_mensuel' || table === 'reel_tickets') && req.method() === 'DELETE') {
        const garder = new Set(filtrer(reel[table], url.searchParams))
        reel[table] = reel[table].filter((l) => !garder.has(l))
      }
      if (table === 'codes_caisse') {
        if (req.method() === 'DELETE') codes = codes.filter((c) => c.code !== url.searchParams.get('code')?.replace(/^eq\./, ''))
        else { const c = corps as { code: string; store_name: string }; codes = [...codes.filter((x) => x.code !== c.code), c] }
      }
      if (table === 'equipe') {
        const id = Number(url.searchParams.get('id')?.replace(/^eq\./, ''))
        if (req.method() === 'DELETE') equipe = equipe.filter((p) => p.id !== id)
        else if (req.method() === 'PATCH') equipe = equipe.map((p) => (p.id === id ? { ...p, ...(corps as object) } : p))
        else equipe.push({ ...(corps as PersonneSimulee), id: Math.max(0, ...equipe.map((p) => p.id)) + 1 })
      }
      if (table === 'emprunts') {
        const id = Number(url.searchParams.get('id')?.replace(/^eq\./, ''))
        if (req.method() === 'DELETE') prets = prets.filter((p) => p.id !== id)
        else if (req.method() === 'PATCH') prets = prets.map((p) => (p.id === id ? { ...p, ...(corps as object) } : p))
        else prets.push({ ...(corps as PretSimule), id: Math.max(0, ...prets.map((p) => p.id)) + 1 })
      }
      if (table === 'frais') {
        if (req.method() === 'DELETE') { const retirer = new Set(filtrer(frais, url.searchParams)); frais = frais.filter((l) => !retirer.has(l)) }
        else for (const l of ([] as FraisSimule[]).concat(corps as FraisSimule)) frais = [...frais.filter((x) => !(x.store_name === l.store_name && x.code === l.code)), l]
      }
      if (table === 'quadrimestres') {
        for (const l of ([] as QuadrimestreSimule[]).concat(corps as QuadrimestreSimule)) {
          quadrimestres = [...quadrimestres.filter((x) => !(x.store_name === l.store_name && x.annee === l.annee && x.quadrimestre === l.quadrimestre)), l]
        }
      }
      if (table === 'personnel_mois') {
        if (req.method() === 'DELETE') { const retirer = new Set(filtrer(personnelMois, url.searchParams)); personnelMois = personnelMois.filter((l) => !retirer.has(l)) }
        else for (const l of ([] as PersonnelMoisSimule[]).concat(corps as PersonnelMoisSimule)) personnelMois = [...personnelMois.filter((x) => !(x.store_name === l.store_name && x.annee === l.annee && x.mois === l.mois)), l]
      }
      if (table === 'postes_communs') {
        const id = Number(url.searchParams.get('id')?.replace(/^eq\./, ''))
        if (req.method() === 'DELETE') postesCommuns = postesCommuns.filter((p) => p.id !== id)
        else if (req.method() === 'PATCH') postesCommuns = postesCommuns.map((p) => (p.id === id ? { ...p, ...(corps as object) } : p))
        else postesCommuns.push({ ...(corps as PosteCommunSimule), id: Math.max(0, ...postesCommuns.map((p) => p.id)) + 1 })
      }
      if (table === 'stocks') {
        if (req.method() === 'DELETE') { const retirer = new Set(filtrer(stocks, url.searchParams)); stocks = stocks.filter((l) => !retirer.has(l)) }
        else for (const l of ([] as StockSimule[]).concat(corps as StockSimule)) stocks = [...stocks.filter((x) => !(x.store_name === l.store_name && x.annee === l.annee && x.mois === l.mois)), l]
      }
      if (table === 'parts_realisees') {
        if (req.method() === 'DELETE') { const retirer = new Set(filtrer(parts, url.searchParams)); parts = parts.filter((l) => !retirer.has(l)) }
        else parts = [...parts, ...([] as PartSimulee[]).concat(corps as PartSimulee)]
      }
      if (table === 'correspondances_fec') {
        if (req.method() === 'DELETE') { const retirer = new Set(filtrer(correspondances, url.searchParams)); correspondances = correspondances.filter((l) => !retirer.has(l)) }
        else correspondances = [...correspondances, ...([] as CorrespondanceSimulee[]).concat(corps as CorrespondanceSimulee)]
      }
      if (table === 'echanges_budget') {
        if (req.method() === 'DELETE') { const retirer = new Set(filtrer(messages, url.searchParams)); messages = messages.filter((l) => !retirer.has(l)) }
        else {
          // Comme le déclencheur de 0025 : une réponse prend le point de son commentaire ; rien n'arrive résolu
          const c = corps as { store_name: string; annee: number; texte: string; ancre?: string; ancre_libelle?: string; parent?: number; equipe?: boolean; mentions?: string[] }
          const p = c.parent ? messages.find((x) => x.id === c.parent) : undefined
          // Comme 0037 : une réponse prend la visibilité de son commentaire
          messages.push({ ...c, equipe: p ? p.equipe === true : c.equipe === true, mentions: c.mentions ?? [], ancre: p ? p.ancre ?? 'budget' : c.ancre ?? 'budget', ancre_libelle: p ? p.ancre_libelle ?? null : c.ancre_libelle ?? null, parent: c.parent ?? null,
            resolu_le: null, resolu_par_role: null, resolu_par_nom: null, id: Math.max(0, ...messages.map((x) => x.id)) + 1, auteur: '00000000-0000-0000-0000-000000000001', auteur_role: options.role ?? 'directeur', auteur_nom: nomDuRole[options.role ?? 'directeur'] ?? null, cree_le: new Date().toISOString() })
        }
      }
      if (table === 'actions') {
        const id = Number(url.searchParams.get('id')?.replace(/^eq\./, ''))
        if (req.method() === 'DELETE') actions = actions.filter((a) => a.id !== id)
        else if (req.method() === 'PATCH') {
          const c = corps as { statut: string }
          actions = actions.map((a) => (a.id === id ? { ...a, ...c, faite_le: c.statut === 'faite' ? new Date().toISOString() : null } : a))
        } else {
          const c = corps as Omit<ActionSimulee, 'id' | 'statut' | 'cree_par_role' | 'cree_par_nom' | 'cree_le' | 'faite_le'>
          actions.push({ ...c, id: Math.max(0, ...actions.map((a) => a.id)) + 1, statut: 'a_faire', cree_par_role: options.role ?? 'directeur', cree_par_nom: nomDuRole[options.role ?? 'directeur'] ?? null, cree_le: new Date().toISOString(), faite_le: null })
        }
      }
      if (table === 'ouvertures') {
        if (req.method() === 'DELETE') { const retirer = new Set(filtrer(ouvertures, url.searchParams)); ouvertures = ouvertures.filter((l) => !retirer.has(l)) }
        else { const c = corps as { store_name: string; ouverture: string }; ouvertures = [...ouvertures.filter((x) => x.store_name !== c.store_name), c] }
      }
      if (table === 'simulations') {
        if (!simulations) return route.fulfill({ status: 404, json: { code: '42P01', message: 'relation does not exist' } })
        if (req.method() === 'DELETE') { const retirer = new Set(filtrer(simulations, url.searchParams)); simulations = simulations.filter((l) => !retirer.has(l)) }
        else if (req.method() === 'PATCH') {
          // Comme 0056 : le réalisé, l'événement et l'édition ; qui a saisi le réalisé, posé par la base.
          // Comme 0062 : nom, saisies et résultat d'une simulation rouverte ; date de mise à jour posée par la base
          if (options.sansBilan) return route.fulfill({ status: 400, json: { code: '42703', message: 'column does not exist' } })
          const c = corps as Partial<Pick<SimulationSimulee, 'evenement' | 'edition' | 'realise' | 'nom' | 'donnees' | 'resume'>>
          const viser = new Set(filtrer(simulations, url.searchParams))
          simulations = simulations.map((l) => (!viser.has(l) ? l : { ...l, ...c,
            ...('realise' in c && JSON.stringify(c.realise ?? null) !== JSON.stringify(l.realise ?? null) ? { realise_nom: c.realise ? nomDuRole[options.role ?? 'directeur'] ?? null : null, realise_le: c.realise ? new Date().toISOString() : null } : {}),
            ...('nom' in c || 'donnees' in c || 'resume' in c ? { modifie_le: new Date().toISOString() } : {}) }))
        } else {
          // Comme le déclencheur de 0031 : auteur, rôle, nom et date posés par la base
          const v = corps as Pick<SimulationSimulee, 'store_name' | 'type' | 'nom' | 'donnees' | 'resume'>
          simulations.push({ ...v, id: Math.max(0, ...simulations.map((x) => x.id)) + 1, auteur: '00000000-0000-0000-0000-000000000001', auteur_role: options.role ?? 'directeur', auteur_nom: nomDuRole[options.role ?? 'directeur'] ?? null, cree_le: new Date().toISOString() })
        }
      }
      if (table === 'versions_nommees') {
        if (req.method() === 'DELETE') { const retirer = new Set(filtrer(versionsNommees, url.searchParams)); versionsNommees = versionsNommees.filter((l) => !retirer.has(l)) }
        else {
          const v = corps as Pick<VersionNommeeSimulee, 'store_name' | 'annee' | 'nom' | 'base' | 'ajustements'>
          versionsNommees.push({ ...v, id: Math.max(0, ...versionsNommees.map((x) => x.id)) + 1, auteur: '00000000-0000-0000-0000-000000000001', auteur_role: options.role ?? 'directeur', auteur_nom: nomDuRole[options.role ?? 'directeur'] ?? null, cree_le: new Date().toISOString() })
        }
      }
      if (table === 'parametres_reseau') {
        // Comme le déclencheur journal_parametres : une ligne par rubrique changée
        const { annee, valeur } = corps as { annee: number; valeur: Record<string, unknown> }
        const avant = parametresDe(annee) ?? {}
        for (const k of new Set([...Object.keys(avant), ...Object.keys(valeur)])) {
          if (JSON.stringify(avant[k]) !== JSON.stringify(valeur[k])) {
            journal.push({ id: journal.length + 1, annee, rubrique: k, avant: avant[k] ?? null, apres: valeur[k] ?? null, par_email: COMPTE.email, le: new Date().toISOString() })
          }
        }
        parametresAnnees.set(annee, valeur)
      }
      if (table === 'rpc/ajouter_controle_gestion') {
        const email = (corps as { p_email: string }).p_email.trim().toLowerCase()
        const connu = (options.comptesConnus ?? []).includes(email)
        if (connu && !controleGestion.some((c) => c.email === email)) controleGestion.push({ user_id: `compte-${email}`, email, ajoute_le: new Date().toISOString() })
        return route.fulfill({ json: connu })
      }
      if (table === 'controle_gestion' && req.method() === 'DELETE') {
        const id = new URLSearchParams(filtre).get('user_id')?.replace(/^eq\./, '')
        controleGestion = controleGestion.filter((c) => c.user_id !== id)
      }
      if (table === 'echanges_budget' && req.method() === 'POST') return route.fulfill({ status: 201, json: [{ id: messages.at(-1)?.id }] })
      if (table === 'groupe_magasins' && m) m.groupe_id = req.method() === 'DELETE' ? null : (corps as { groupe_id: number }).groupe_id
      return route.fulfill({ status: 204, body: '' })
    }
    if (table === 'reel_mensuel' || table === 'reel_tickets') return route.fulfill({ json: filtrer(reel[table], url.searchParams) })
    // Groupe budgétaire d'un magasin, lu par sa fiche (fusion, 0039)
    if (table === 'groupes') return route.fulfill({ json: groupes.map((g) => ({ id: g.id, nom: g.nom })).sort((a, b) => a.nom.localeCompare(b.nom)) })
    if (table === 'groupe_magasins') return route.fulfill({ json: filtrer(magasins.filter((x) => x.groupe_id !== null).map((x) => ({ store_name: x.magasin, groupe_id: x.groupe_id })), url.searchParams) })
    // Pages de 1 000 lignes au plus, comme l'API
    const page = <T,>(l: T[]) => { const de = Number(url.searchParams.get('offset') ?? 0); return l.slice(de, de + Math.min(1000, Number(url.searchParams.get('limit') ?? 1000))) }
    // Nombre de lignes demandé (Prefer: count=exact) : rendu dans Content-Range, comme PostgREST
    const paginer = <T,>(l: T[]) => {
      const de = Number(url.searchParams.get('offset') ?? 0), lignes = page(l)
      const compte = /count=exact/.test(req.headers()['prefer'] ?? '')
      return route.fulfill({ json: lignes, headers: compte ? { 'Content-Range': `${lignes.length ? `${de}-${de + lignes.length - 1}` : '*'}/${l.length}`, 'Access-Control-Expose-Headers': 'Content-Range' } : {} })
    }
    if (table === 'equipe') return paginer(equipe)
    if (table === 'emprunts') return paginer(prets)
    if (table === 'frais') return paginer(frais)
    if (table === 'quadrimestres') return paginer(filtrer(quadrimestres, url.searchParams))
    if (table === 'personnel_mois') return paginer(filtrer(personnelMois, url.searchParams))
    if (table === 'postes_communs') return paginer(postesCommuns)
    if (table === 'parts_realisees') return paginer(filtrer(parts, url.searchParams))
    if (table === 'stocks') return route.fulfill({ json: filtrer(stocks, url.searchParams) })
    if (table === 'correspondances_fec') return route.fulfill({ json: filtrer(correspondances, url.searchParams) })
    if (table === 'actions') return paginer(filtrer(actions, url.searchParams))
    // 0037 : le franchisé ne lit pas les commentaires de l'équipe seule
    if (table === 'echanges_budget') return route.fulfill({ json: filtrer(messages, url.searchParams).filter((m) => options.role !== 'franchise' || m.equipe !== true).sort((a, b) => a.cree_le.localeCompare(b.cree_le)) })
    if (table === 'versions_budget') return route.fulfill({ json: filtrer(versions, url.searchParams).sort((a, b) => b.cree_le.localeCompare(a.cree_le)) })
    if (table === 'ouvertures') return route.fulfill({ json: ouvertures })
    if (table === 'simulations' && simulations && options.sansBilan && (url.searchParams.get('select') ?? '').includes('realise')) return route.fulfill({ status: 400, json: { code: '42703', message: 'column simulations.realise does not exist' } })
    if (table === 'simulations') return simulations ? route.fulfill({ json: filtrer(simulations, url.searchParams).sort((a, b) => b.cree_le.localeCompare(a.cree_le)) }) : route.fulfill({ status: 404, json: { code: '42P01', message: 'relation does not exist' } })
    if (table === 'versions_nommees') return route.fulfill({ json: filtrer(versionsNommees, url.searchParams).sort((a, b) => a.cree_le.localeCompare(b.cree_le)) })
    if (table === 'annees' && annees) return route.fulfill({ json: [...annees].sort((a, b) => a.annee - b.annee) })
    if (table === 'codes_caisse') return route.fulfill({ json: [...codes].sort((a, b) => a.code.localeCompare(b.code)) })
    if (table === 'journal_parametres') return route.fulfill({ json: filtrer(journal, url.searchParams).sort((a, b) => b.le.localeCompare(a.le)) })
    if (table === 'controle_gestion') return route.fulfill({ json: [...controleGestion].sort((a, b) => a.email.localeCompare(b.email)) })
    if (url.pathname === '/rest/v1/parametres_reseau') {
      const annee = Number(url.searchParams.get('annee')?.replace(/^eq\./, ''))
      const valeur = parametresDe(annee)
      const lignes = valeur === null ? [] : [{ valeur }]
      const objet = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
      if (objet) return lignes.length ? route.fulfill({ json: lignes[0] }) : route.fulfill({ status: 406, json: { code: 'PGRST116', message: 'no rows' } })
      return route.fulfill({ json: lignes })
    }
    if (req.method() === 'GET' && table === 'annees') return route.fulfill({ status: 404, json: { code: '42P01', message: 'relation "pilotage.annees" does not exist' } })
    // Autres tables du budget (lues entières par la sauvegarde complète) : vides dans le réseau fictif
    if (req.method() === 'GET' && ['budgets', 'cibles_reseau', 'cibles_groupe', 'frais_archives', 'reel_mensuel', 'reel_tickets', 'journal_migrations'].includes(table)) return route.fulfill({ json: [] })
    return route.fulfill({ status: 404, json: { message: 'inconnu' } })
  })
  return ecritures
}


// Textes visibles sous 12 px (le logo est une image)
export async function textesTropPetits(page: Page, min = 12): Promise<string[]> {
  return page.evaluate((min) => {
    const fautifs: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const n = walker.currentNode
      const t = n.textContent?.trim()
      const el = n.parentElement
      if (!t || !el || el.closest('[role=img]')) continue
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      if (r.width === 0 || r.height === 0 || s.visibility === 'hidden' || s.display === 'none') continue
      if (parseFloat(s.fontSize) < min) fautifs.push(`${t} (${s.fontSize})`)
    }
    return fautifs
  }, min)
}

// Liens et boutons visibles de moins de 48 px de haut
export async function zonesTropPetites(page: Page, min = 48): Promise<string[]> {
  return page.evaluate((min) => {
    // Contenu de la page seulement : l'en-tête et les menus de l'app réseau ont leurs propres tests
    return [...document.querySelectorAll<HTMLElement>('main a, main button, main [role=button], main input')]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < min && getComputedStyle(el).visibility !== 'hidden' })
      .map((el) => `${el.textContent?.trim() || el.getAttribute('aria-label') || el.tagName} (${Math.round(el.getBoundingClientRect().height)} px)`)
  }, min)
}

// Fiche magasin (lot 36) : une partie s'ouvre en choisissant son espace (Données, Budget, Suivi), puis la partie, en
// onglets de la fiche (03/11/2026). Les anciens noms des tests restent acceptés.
// Joseph (03/11/2026) : le budget tient en 3 étapes ; les hypothèses s'ouvrent par thème depuis leur carte (« theme »)
// Option A (Joseph, 03/11/2026) : onglets Suivi (une page, sections repliées « section »), Budget (étapes en frise),
// Saisies (pages en puces) ; libelle absent : l'onglet suffit
const PARTIES: [string, { espace: string; libelle?: RegExp; theme?: string; section?: RegExp }][] = [
  ['Réel', { espace: 'Saisies', libelle: /^Réel du mois/ }],
  ['Quadrimestres', { espace: 'Saisies', libelle: /^Comptes du quadrimestre/ }],
  // Joseph (09/11/2026) : le Suivi en puces (Vue d'ensemble, Mois par mois, Comptes et trésorerie, Atterrissage, Stock, Analyse)
  ['Comptes du quadrimestre', { espace: 'Suivi', libelle: /^Comptes et trésorerie/ }],
  ['Frais du budget', { espace: 'Budget', libelle: /^1 · Construire/, theme: 'Frais' }],
  ['Frais', { espace: 'Saisies', libelle: /^Frais \d{4}/ }],
  ['Suivi du budget', { espace: 'Suivi', libelle: /^Vue d’ensemble/ }],
  ['Où on va', { espace: 'Suivi', libelle: /^Vue d’ensemble/ }],
  ['Synthèse', { espace: 'Suivi', libelle: /^Vue d’ensemble/ }],
  ['Où en est le magasin', { espace: 'Suivi', libelle: /^Vue d’ensemble/ }],
  ['Trésorerie du budget', { espace: 'Budget', libelle: /^1 · Construire/, theme: 'Point de départ' }],
  ['Trésorerie', { espace: 'Suivi', libelle: /^Comptes et trésorerie/ }],
  ['Stock', { espace: 'Saisies', libelle: /^Stock de fin de mois/ }],
  // Joseph (03/11/2026) : l'atterrissage de l'année en cours passe dans Suivi ; le point de départ devient une carte
  ['Atterrissage', { espace: 'Suivi', libelle: /^Atterrissage \d{4}/ }],
  ['Point de départ', { espace: 'Budget', libelle: /^1 · Construire/, theme: 'Point de départ' }],
  // Lot 42 : hypothèses, ventes et résultat sur la page « 1 · Construire »
  ['Cartes des hypothèses', { espace: 'Budget', libelle: /^1 · Construire/ }],
  ['Construire', { espace: 'Budget', libelle: /^1 · Construire/ }],
  // Joseph (03/11/2026) : les hypothèses de ventes s'ouvrent depuis les cartes des univers
  ['Hypothèses', { espace: 'Budget', libelle: /^1 · Construire/, theme: 'Ventes Cave' }],
  ['Ventes', { espace: 'Budget', libelle: /^1 · Construire/, theme: 'Ventes Cave' }],
  ['Calendrier', { espace: 'Budget', libelle: /^1 · Construire/, theme: 'Évènements & Temps forts' }],
  ['Évènements', { espace: 'Budget', libelle: /^1 · Construire/, theme: 'Évènements & Temps forts' }],
  ['Investissements', { espace: 'Budget', libelle: /^1 · Construire/, theme: 'Investissements & Financements' }],
  ['Équipe', { espace: 'Budget', libelle: /^1 · Construire/, theme: 'Équipe' }],
  // Le résultat et la trésorerie ont leur étape, « 2 · Visualiser »
  ['Résultat', { espace: 'Budget', libelle: /^2 · Visualiser/ }],
  ['Visualiser', { espace: 'Budget', libelle: /^2 · Visualiser/ }],
  ['Échanges', { espace: 'Budget', libelle: /^3 · Envoyer et valider/ }],
  ['Envoyer', { espace: 'Budget', libelle: /^3 · Envoyer et valider/ }],
]
export async function ouvrir(page: Page, partie: string) {
  const cible = PARTIES.find(([k]) => partie.startsWith(k))?.[1]
  if (!cible) throw new Error(`Partie inconnue : ${partie}`)
  await page.waitForURL(/#\/magasins\//)
  const pages = page.getByRole('navigation', { name: 'Pages du magasin' })
  // Juste après l'ouverture de la fiche, le premier clic peut partir avant la fin du chargement : on recommence alors
  for (let essai = 0; ; essai++) {
    const delai = essai < 2 ? 5_000 : undefined
    try {
      await ouvrirEspace(page, cible.espace, delai)
      if (cible.libelle) {
        // Refonte vague 2 (09/11/2026, 12A) : les saisies s'ouvrent depuis la clôture du mois (puce « Clôture du mois »)
        const saisie = cible.espace === 'Saisies' && !(await espacesEnOnglets(page))
        const cloture = page.getByRole('region', { name: 'Clôture du mois' })
        if (saisie && !(await cloture.isVisible())) await pages.getByRole('button', { name: 'Clôture du mois' }).click({ timeout: delai })
        const lien = saisie ? cloture.getByRole('button', { name: cible.libelle }) : pages.getByRole('tab', { name: cible.libelle })
        // Les comptes du quadrimestre ne sont dans la clôture qu'en avril, août et décembre : on remonte jusqu'au dernier
        if (saisie) {
          await cloture.getByRole('list').waitFor({ timeout: delai })
          for (let n = 0; n < 4 && !(await lien.count()); n++) await cloture.getByRole('button', { name: 'Mois précédent' }).click({ timeout: delai })
        }
        await lien.click({ timeout: delai })
      }
      break
    } catch (e) { if (essai >= 2) throw e }
  }
  // En revenant aux cartes (10/11/2026 : le thème ouvert en pleine largeur se ferme), l'impact quitte sa bande du haut
  // pour sa colonne ; on attend la fin de ce passage avant d'agir dans l'impact
  if (!cible.theme && cible.espace === 'Budget') await expect(page.getByRole('link', { name: 'Toutes les hypothèses' })).toHaveCount(0)
  if (cible.theme) await page.locator('main').getByRole('region', { name: cible.theme, exact: true }).getByRole('link').click()
  if (cible.section) await ouvrirSection(page, cible.section)
}
// Espace du contrôle de gestion : les trois espaces en onglets ; fiche de l'app réseau (refonte 09/11/2026) : onglets Chiffres
// (suivi, santé et saisies en puces) et Budget de la fiche
async function espacesEnOnglets(page: Page) {
  return (await page.getByRole('navigation', { name: 'Pages du magasin' }).getByRole('tablist', { name: 'Espaces du magasin' }).count()) > 0
}
async function ouvrirEspace(page: Page, espace: string, timeout?: number) {
  await expect(page.getByRole('navigation', { name: 'Pages du magasin' }).or(page.getByRole('tablist', { name: /^Rubriques de / })).first()).toBeVisible({ timeout })
  // Onglet sélectionné, ou bouton « Clôturer <mois> » de la page affichée (vague 6, 76A)
  const actif = (o: ReturnType<typeof ongletEspace>) => o.evaluate((e) => e.getAttribute('aria-selected') === 'true' || e.getAttribute('aria-current') === 'page', undefined, { timeout })
  const selectionner = async (onglet: ReturnType<typeof ongletEspace>) => {
    if (!(await actif(onglet))) await onglet.click({ timeout })
    await expect.poll(() => actif(onglet), { timeout }).toBe(true)
  }
  if (await espacesEnOnglets(page)) return selectionner(ongletEspace(page, espace))
  const nom = espace === 'Budget' ? 'Budget' : 'Chiffres'
  if (!(await ongletFicheVisible(page, nom))) await ouvrirOnglet(page, nom)
  await expect(ongletEspace(page, nom === 'Budget' ? 'Budget' : 'Suivi')).toHaveAttribute('aria-selected', 'true', { timeout })
  if (espace === 'Saisies') await selectionner(ongletEspace(page, 'Saisies'))
}
async function ongletFicheVisible(page: Page, nom: string) {
  const onglet = page.getByRole('tablist', { name: /^Rubriques de / }).getByRole('tab', { name: new RegExp(`^${nom}(, autres rubriques)?$`) })
  return (await onglet.count()) > 0 && (await onglet.first().getAttribute('aria-selected')) === 'true'
}
// Partie du Suivi (09/11/2026 : puces, plus de sections repliées) ; la trésorerie est avec les comptes
export async function ouvrirSection(page: Page, nom: RegExp) {
  const cible = nom.test('Trésorerie') ? /^Comptes et trésorerie/ : nom
  const puce = page.getByRole('navigation', { name: 'Pages du magasin' }).getByRole('tab', { name: cible })
  if ((await puce.getAttribute('aria-selected')) !== 'true') await puce.click()
}

// Onglet d'un espace : Suivi, Budget, Saisies dans l'espace du contrôle de gestion ; dans la fiche de l'app réseau
// (refonte 09/11/2026), Suivi = onglet Chiffres, Budget = onglet Budget, Saisies = puce « Saisies » des chiffres
export const ongletEspace = (page: Page, nom: string) => {
  const pages = page.getByRole('navigation', { name: 'Pages du magasin' })
  const ancien = pages.getByRole('tablist', { name: 'Espaces du magasin' }).getByRole('tab', { name: new RegExp(`^${nom}`) })
  const fiche = page.getByRole('tablist', { name: /^Rubriques de / })
  const nouveau = nom.startsWith('Saisies') ? pages.getByRole('button', { name: /^Clôturer / })
    : fiche.getByRole('tab', { name: new RegExp(`^${nom.startsWith('Budget') ? 'Budget' : 'Chiffres'}(, autres rubriques)?$`) })
  return ancien.or(nouveau)
}
// Page affichée : l'onglet sélectionné de la fiche du magasin
export function partieAffichee(page: Page, nom: RegExp) {
  return expect(page.getByRole('navigation', { name: 'Pages du magasin' }).getByRole('tab', { name: nom })).toHaveAttribute('aria-selected', 'true')
}
// Pages de l'espace affiché : la rangée d'onglets sous les espaces (étapes du budget, parties du suivi ou des chiffres)
export function partiesAffichees(page: Page) {
  return page.getByRole('navigation', { name: 'Pages du magasin' }).getByRole('tablist', { name: /^(Étapes du budget|Parties du suivi|Parties des chiffres)/ }).getByRole('tab')
}
// Saisies du magasin : la liste de la clôture du mois, sous la puce « Clôture du mois » de l'onglet Chiffres (vague 2, 12A).
// Depuis une saisie, le bouton « Clôture du mois » y ramène.
export async function saisiesAffichees(page: Page) {
  const region = page.getByRole('region', { name: 'Clôture du mois' })
  const retour = page.getByRole('button', { name: 'Clôture du mois', exact: true })
  const boutons = region.getByRole('list').getByRole('button')
  // Une saisie ouverte (adresse « partie=reel », « saisieStock »…) : l'adresse change avant l'écran, et la clôture encore
  // affichée un instant disparaît ensuite ; on attend donc le bouton de retour de la saisie plutôt que la clôture
  const partie = new URL(page.url()).hash.match(/[?&]partie=([^&]+)/)?.[1]
  if (partie && partie !== 'cloture') await retour.click()
  else {
    await region.or(retour).first().waitFor()
    if (await retour.isVisible()) await retour.click()
  }
  await expect(boutons.first()).toBeVisible()
  return boutons
}
// Année du budget affichée dans l'en-tête de la fiche (lot 38)
export async function anneeEnTete(page: Page) {
  return Number((await page.locator('main header').getByText(/^Budget \d{4}$/).textContent())?.match(/\d{4}/)?.[0])
}

// Pages du réseau : un thème du menu de gauche ; sur téléphone, le menu s'ouvre par l'icône en haut à gauche
export async function allerVers(page: Page, nom: string) {
  const telephone = (page.viewportSize()?.width ?? 1440) < 900
  if (telephone) await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
  await page.getByRole('navigation', { name: 'Menu principal' }).getByRole('link', { name: nom }).click()
}

// Analyse du magasin (graphique, leviers, face au réseau, familles) : sa puce du Suivi depuis le 09/11/2026
export async function plusLoin(page: Page) {
  await ouvrirSection(page, /^Analyse$/)
}

// Paramètres réseau (lot 39) : un onglet par rubrique
export async function ongletParametres(page: Page, nom: 'Années' | 'Franchise et impôts' | 'Équipe' | 'Trésorerie' | 'Alertes et campagne' | 'Grille des frais' | 'Règles de calcul' | 'Journal' | 'Accès') {
  await page.getByRole('tablist', { name: 'Rubriques des paramètres' }).getByRole('tab', { name: nom }).click()
}

// Points d'attention du budget (vague 6, 74A) : chacun se justifie en une phrase avant l'envoi au siège
export async function justifierPointsAttention(page: Page, texte = 'Choix assumé, vu avec le Coach.') {
  const zone = page.getByRole('region', { name: 'Points d’attention' })
  if (!(await zone.count())) return
  const champs = zone.getByRole('textbox', { name: 'Pourquoi ce point reste' })
  for (let n = await champs.count(); n > 0; n--) {
    await champs.first().fill(texte)
    await zone.getByRole('button', { name: 'Justifier' }).first().click()
    await expect(champs).toHaveCount(n - 1)
  }
  await expect(zone).toContainText('Tous justifiés')
}
