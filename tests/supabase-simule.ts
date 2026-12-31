import './horloge'
import { expect, type Locator, type Page } from '@playwright/test'
import { assembler, eclater, estSuivie, rubriques, type CleSuivie } from '../src/data/suivi'
import { decalerHorloge } from './horloge'
import { affectationsFictives, coachsFictifs, congesFictifs, evenementsFictifs, recruesFictives, visitesFictives, configRRFictive, magasinsFictifs, santeFictive, deploiementsFictifs, fichesFictives, notesMagasinsFictives, chiffresFictifs, auditsFictifs } from './donnees-fictives'

export const COMPTE = { email: 'joseph@vandb.test', motDePasse: 'bon-mot-de-passe' }

// Simule l'API d'authentification Supabase : seul COMPTE est accepté.
export interface Ecriture { methode: string; table: string; corps: unknown; filtre: string }

// Accès lu dans la base (fonction mon_acces) ; null : fonctions pas encore créées (script non passé)
export interface AccesSimule { administrateur?: boolean; role: string; franchise?: string; magasins?: string[]; coach?: string; rr?: string; direction?: string; fin_acces?: string }
// Accès Direction (0054) : comptes en lecture ouverts par le Directeur
export interface AccesDirectionSimule { user_id: string; email: string; nom: string; derniere_connexion?: string | null }
export interface AccesFranchiseSimule { user_id: string; email: string; franchise: string; magasins: string[]; ouvert_le?: string; derniere_connexion?: string | null }
export interface AccesEquipeSimule { user_id: string; email: string; role: 'coach' | 'rr'; nom: string; derniere_connexion?: string | null }
export interface EspaceSimule { plans?: Record<string, Record<string, unknown>[]>; actions?: Record<string, Record<string, unknown>[]>; mots?: Record<string, Record<string, unknown>[]>; visites?: Record<string, unknown>[]; reperes?: unknown; campagnes?: unknown; pratiques?: unknown[] }
// Messagerie (script supabase/migrations/0006_messagerie.sql) : null = pas encore activée
// destinataire : échange à deux (clé de la personne), avec auteur_cle et magasins cités ; sinon ancien message par magasin (store)
export interface MessageSimule {
  id: number; store?: string | null; auteur: string; auteur_nom: string; auteur_role: string; texte: string; mentions: string[]; cree_le: string
  equipe?: boolean; lot?: string | null; destinataire?: string | null; auteur_cle?: string | null; magasins?: string[]; pieces?: { chemin: string; nom: string; taille: number; type: string }[]
  groupe?: number | null // groupe libre (script 0018_echanges_groupes.sql)
  // Vague 6 (0045) : citation, modification, épingle, demande née du message, réactions (par = clé de la personne)
  repond_a?: number | null; modifie_le?: string | null; epingle_le?: string | null; epingle_par?: string | null; demande?: number | null
  reactions?: { reaction: string; nom: string; par: string }[]
}
// Groupe libre (script 0018_echanges_groupes.sql) : membres = clés des personnes
export interface GroupeSimule { id: number; nom: string; membres: string[]; cree_par: string }
// version 1 et 2 : base d'avant les échanges à deux (script 0006_messagerie.sql pas encore repassé) ; 3 : avant les groupes (0018)
export interface MessagerieSimulee { messages?: MessageSimule[]; lus?: Record<string, string>; reference?: string | null; version?: number; groupes?: GroupeSimule[] }
export const MOI = '00000000-0000-0000-0000-000000000001'
// Comme la base : seuls les fichiers rangés sous le compte connecté, 10 au plus
const piecesPropres = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, 10).filter((p) => typeof p?.chemin === 'string' && p.chemin.startsWith(`${MOI}/`))
// Périmètre envoyé par l'app du Directeur (fonction maj_perimetre_equipe)
// Communications du réseau (script 0008_communications.sql), au format renvoyé par la base
export interface CommunicationSimulee {
  id: number; titre: string; texte: string; html?: string | null; entete?: string | null; pieces?: unknown[]; magasins: string[] | null; auteur: string; auteur_nom: string; auteur_role: string; cree_le: string
  pouces?: { user_id: string; nom: string }[]; commentaires?: { id: number; auteur: string; auteur_nom: string; auteur_role: string; texte: string; cree_le: string }[]
  // Franchisés concernés qui l'ont lue ou pas (script 0013_lectures_communications.sql)
  lus?: string[]; non_lus?: string[]
  a_la_une?: string | null // AAAA-MM-JJ (script 0014_communications_a_la_une.sql)
  // Prise de connaissance (script 0044_actualites_vague5.sql) : demandée ou non, qui l'a donnée, qui est attendu
  connaissance?: boolean; pris?: { franchise: string; le: string }[]; attendus?: string[]
}
// « J'aime » et commentaires des bonnes pratiques (script 0010_pratiques_reactions.sql), rangés par pratique
export interface ReactionsPratiquesSimulees { pouces?: Record<string, { user_id: string; nom: string }[]>; commentaires?: Record<string, { id: number; auteur: string; auteur_nom: string; auteur_role: string; texte: string; cree_le: string }[]> }
export interface PerimetreRecu { magasin: string; coach: string; rrs: string[] }
// Réunions et formations (script 0025_reunions.sql) : événements avec invités, réponses et présences ; absent = base d'avant 0025
// heure et html : script 0030_animation_reseau.sql
export interface ReunionsSimulees { evenements: { id: number; title: string; type?: string; start_date: string; end_date?: string | null; color?: string; notes?: string | null; invites?: string[] | null; heure?: string | null; html?: string | null }[]; presences: { event: number; magasin: string; reponse: 'present' | 'absent' | null; present: boolean | null }[] }
// Sondages (scripts 0026_questions_eclair.sql et 0029_sondages.sql) : résultats vus par le Directeur et le RR, sondages ouverts du franchisé et de l'équipe
export interface QuestionsSimulees { resultats: Record<string, unknown>[]; franchise: Record<string, unknown>[]; equipe?: Record<string, unknown>[] }
// Bonnes pratiques proposées par les franchisés (script 0027_pratiques_proposees.sql)
export interface PropositionsSimulees { equipe: Record<string, unknown>[]; miennes: Record<string, unknown>[] }
// Challenges (script 0028_challenges.sql), au format renvoyé par la base
export interface ChallengesSimules { equipe: Record<string, unknown>[]; franchise: Record<string, unknown>[] }
// Fonction Supabase « comptes » (supabase/functions/comptes) : absente = pas encore déployée
export interface ComptesSimules { equipe?: string[] }
// Page Utilisateurs (migration 0059) : comptes au format de liste_utilisateurs ; absent = migration pas encore passée
export interface UtilisateurSimule { user_id: string; email: string; role: string; nom?: string; role_avant?: string; nom_avant?: string; franchise?: string; magasins?: string[]; controle_gestion?: boolean; administrateur?: boolean; fin?: string | null; derniere_connexion?: string | null; moi?: boolean }
export interface JournalSimule { id: number; le: string; par_email: string; cible_email: string; action: string; detail: string }
// Refonte vague 4 (migration 0043) : entretiens RR–Coach et demandes des franchisés ; null = table absente
// Rapports de l'onglet Pilotage (script 0050_rapports_pilotage.sql) : définitions seules
export interface RapportSimule { id: number; titre: string; definition: Record<string, unknown>; modele: boolean; partage: boolean; publics?: string[]; auteur: string; role: string; moi?: boolean }
export interface OptionsSimulation { bandesRepliees?: boolean; entretiens?: Record<string, unknown>[] | null; demandes?: Record<string, unknown>[] | null; magasinsEnPlus?: (typeof magasinsFictifs)[number][]; chiffresFermes?: boolean; chiffresCaisse?: Record<string, unknown>[] | null; surchargesMagasins?: Record<string, unknown>[]; affectationsEnPlus?: Record<string, unknown>[]; comptes?: ComptesSimules; userMetadata?: Record<string, unknown>; challenges?: ChallengesSimules; propositions?: PropositionsSimulees; questions?: QuestionsSimulees; reunions?: ReunionsSimulees; reactionsPratiques?: ReactionsPratiquesSimulees; lecturesPratiques?: Record<string, { lus: string[]; non_lus: string[] }> | null; reactionsVisites?: ReactionsPratiquesSimulees; communications?: CommunicationSimulee[] | null; messagerie?: MessagerieSimulee | null; perimetreRecu?: PerimetreRecu[]; suiviEnConfig?: boolean; fichesEnConfig?: boolean; acces?: AccesSimule | null; accesFranchises?: AccesFranchiseSimule[]; accesEquipe?: AccesEquipeSimule[]; accesDirection?: AccesDirectionSimule[] | null; utilisateurs?: UtilisateurSimule[]; interrupteurs?: Record<string, boolean>; journalAcces?: JournalSimule[]; reperesEquipe?: unknown; espace?: EspaceSimule; appMetadata?: Record<string, unknown>; panne?: boolean; historique?: Record<string, unknown>[] | null; ecritures?: Ecriture[]; persister?: boolean; config?: Record<string, unknown>; sansPhotos?: boolean; campagnesRegions?: { id: string; rr: string; valeur: unknown }[] | null; preferences?: Record<string, unknown> | null; overpass?: 'panne' | 'vide' | 'principalSature'; rapports?: RapportSimule[] | null; relevesEnseignes?: Record<string, unknown>[] | null; journalPerso?: Record<string, unknown>[] | null; usage?: Record<string, unknown>[] | null; usageNote?: Record<string, unknown>[] }
// Image PNG de 40 × 40 px, rouge
export const PNG = 'iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAIAAAADnC86AAAAL0lEQVR4nO3NMQ0AAAgDsMmZfxXIwgQJT5P+zbQvIhaLxWKxWCwWi8VisVgsFt9ZvKLWW/PEN6QAAAAASUVORK5CYII='

export async function simulerSupabase(page: Page, options: OptionsSimulation = {}) {
  await decalerHorloge(page)
  // 209A : sur téléphone, le point du jour et « Mon magasin » se replient au-dessus du fil. Les tests écrits avant
  // les trouvent dépliés, comme pour quelqu'un qui les a ouverts une fois ; bandesRepliees : premier passage
  if (!options.bandesRepliees) await page.addInitScript(() => {
    try { for (const t of ['Mon point du jour', 'Mon magasin']) if (localStorage.getItem(`vandb-bande-${t}`) === null) localStorage.setItem(`vandb-bande-${t}`, '1') } catch { /* sans stockage */ }
  })
  // « config » remplace des clés d'app_config ; avec « persister », les clés réécrites sont relues telles qu'enregistrées
  const configEcrite = new Map<string, string>(Object.entries(options.config ?? {}).map(([k, v]) => [k, JSON.stringify(v)]))
  // Suivi rangé par magasin (table suivi_magasins) : données fictives et clés fournies par le test, éclatées par magasin.
  // suiviEnConfig : script de cloisonnement pas encore passé, tout reste dans app_config.
  const suiviDeBase = (Object.keys(rubriques) as CleSuivie[]).flatMap((k) => {
    const fictif: Partial<Record<CleSuivie, unknown>> = { sante_parc: santeFictive, deploiements: deploiementsFictifs, notes_magasins: notesMagasinsFictives, audits: auditsFictifs }
    const brut = configEcrite.has(k) ? JSON.parse(configEcrite.get(k)!) : fictif[k]
    return Object.entries(eclater(k, brut).parMagasin).map(([store_name, valeur]) => ({ store_name, cle: rubriques[k] as string, valeur }))
  })
  if (!options.suiviEnConfig) for (const k of Object.keys(rubriques) as CleSuivie[]) {
    const commun = eclater(k, configEcrite.has(k) ? JSON.parse(configEcrite.get(k)!) : k === 'deploiements' ? deploiementsFictifs : undefined).commun
    if (commun === undefined) configEcrite.delete(k)
    else configEcrite.set(k, JSON.stringify(commun))
  }
  let suiviPersiste = structuredClone(suiviDeBase)
  let suiviCourant = structuredClone(suiviDeBase)
  // Pour les tests, chaque écriture dans suivi_magasins est aussi notée comme la valeur complète de l'ancienne clé d'app_config
  const noterSuivi = (rubrique: string) => {
    if (options.persister) suiviPersiste = structuredClone(suiviCourant)
    const cle = (Object.keys(rubriques) as CleSuivie[]).find((k) => rubriques[k] === rubrique)!
    const commun = configEcrite.has(cle) ? JSON.parse(configEcrite.get(cle)!) : undefined
    const value = JSON.stringify(assembler(cle, commun, Object.fromEntries(suiviCourant.filter((l) => l.cle === rubrique).map((l) => [l.store_name, l.valeur]))))
    options.ecritures?.push({ methode: 'SUIVI', table: 'app_config', corps: { key: cle, value }, filtre: `?key=eq.${cle}` })
  }
  // Fiches des personnes (table fiches_personnes, 0015) ; fichesEnConfig : 0015 pas encore passée, fiches dans app_config.
  // Chaque écriture dans la table est aussi notée comme la valeur complète de l'ancienne clé d'app_config.
  const fichesDeBase: Record<string, unknown> = configEcrite.has('fiches_personnes') ? JSON.parse(configEcrite.get('fiches_personnes')!) : structuredClone(fichesFictives)
  if (!options.fichesEnConfig) configEcrite.delete('fiches_personnes')
  let fichesPersistees = structuredClone(fichesDeBase)
  let fichesCourantes = structuredClone(fichesDeBase)
  const noterFiches = () => {
    if (options.persister) fichesPersistees = structuredClone(fichesCourantes)
    options.ecritures?.push({ methode: 'FICHES', table: 'app_config', corps: { key: 'fiches_personnes', value: JSON.stringify(fichesCourantes) }, filtre: '?key=eq.fiches_personnes' })
  }
  await page.route('https://*.tile.openstreetmap.org/**', (r) => r.fulfill({ status: 204, body: '' }))
  // Communes simulées (centre des villes des fiches personnes)
  await page.route('https://geo.api.gouv.fr/**', (r) => {
    const cp = new URL(r.request().url()).searchParams.get('codePostal')
    const communes: Record<string, unknown[]> = { '59000': [{ nom: 'Lille', centre: { type: 'Point', coordinates: [3.06, 50.63] }, population: 236000 }] }
    return r.fulfill({ json: communes[cp ?? ''] ?? [] })
  })
  // Service d'itinéraire simulé : 1,25 fois la distance à vol d'oiseau, à 72 km/h
  await page.route('https://router.project-osrm.org/**', (r) => {
    const u = new URL(r.request().url())
    const pts = decodeURIComponent(u.pathname.split('/').pop()!).split(';').map((c) => c.split(',').map(Number))
    const idx = (k: string) => u.searchParams.get(k)!.split(';').map(Number)
    const m = (a: number[], b: number[]) => {
      const rad = Math.PI / 180, dLat = (b[1] - a[1]) * rad, dLon = (b[0] - a[0]) * rad
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2
      return 6371000 * 2 * Math.asin(Math.sqrt(h)) * 1.25
    }
    const distances = idx('sources').map((i) => idx('destinations').map((k) => m(pts[i], pts[k])))
    return r.fulfill({ json: { code: 'Ok', distances, durations: distances.map((l) => l.map((x) => x / 20)) } })
  })
  // Géolocalisation simulée : toute adresse avec un code postal est trouvée dans sa commune (position fictive)
  await page.route('https://data.geopf.fr/**', (r) => {
    const q = new URL(r.request().url()).searchParams.get('q') ?? ''
    const cp = q.match(/\b\d{5}\b/)?.[0]
    if (!cp) return r.fulfill({ json: { features: [] } })
    return r.fulfill({ json: { features: [{ geometry: { coordinates: [-2.0 + Number(cp.slice(0, 2)) / 100, 47.65] }, properties: { score: 0.9, postcode: cp } }] } })
  })
  await page.route('https://nominatim.openstreetmap.org/**', (r) => r.fulfill({ json: [] }))
  // Concurrents à 2 km (OpenStreetMap, service Overpass) : deux commerces fictifs autour du point demandé, plus un V and B écarté
  // Le serveur principal et ses miroirs : « panne » les met tous hors service, « principalSature » seulement le premier interrogé
  await page.route(/^https:\/\/(overpass-api\.de|overpass\.private\.coffee|maps\.mail\.ru)\//, (r) => {
    if (options.overpass === 'panne') return r.fulfill({ status: 504, body: '' })
    if (options.overpass === 'principalSature' && r.request().url().startsWith('https://overpass.private.coffee/')) return r.fulfill({ status: 429, body: '' })
    const q = decodeURIComponent(new URL(r.request().url()).searchParams.get('data') ?? '')
    const [lat, lon] = (/around:\d+,([-\d.]+),([-\d.]+)/.exec(q) ?? []).slice(1).map(Number)
    if (options.overpass === 'vide' || !Number.isFinite(lat)) return r.fulfill({ json: { elements: [] } })
    return r.fulfill({ json: { elements: [
      { type: 'node', id: 11, lat: lat + 0.003, lon, tags: { shop: 'wine', name: 'Cave Fictive du Centre', 'addr:housenumber': '4', 'addr:street': 'rue des Essais' } },
      { type: 'way', id: 12, center: { lat: lat - 0.014, lon }, tags: { shop: 'alcohol', name: 'Spiritueux Simulés' } },
      { type: 'node', id: 13, lat: lat + 0.001, lon, tags: { shop: 'alcohol', name: 'V and B Ailleurs' } },
      { type: 'node', id: 14, lat: lat + 0.05, lon, tags: { shop: 'wine', name: 'Trop Loin' } },
    ] } })
  })
  // Annuaire des entreprises (marché extérieur, 0048) : par défaut, rien autour du magasin ; un test le remplace au besoin
  await page.route(/^https:\/\/recherche-entreprises\.api\.gouv\.fr\//, (r) => r.fulfill({ json: { results: [], total_results: 0, page: 1, per_page: 25, total_pages: 1 } }))
  await simulerGeo(page)
  await page.route(/^https:\/\/www\.google\.com\/maps/, (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>Carte</title><p>Carte simulée</p>' }))
  await page.route('https://supabase.test/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
      const corps = req.postDataJSON() as { email: string; password: string }
      if (corps.email !== COMPTE.email || corps.password !== COMPTE.motDePasse) {
        return route.fulfill({ status: 400, json: { error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials', code: 'invalid_credentials' } })
      }
      const maintenant = Math.floor(Date.now() / 1000)
      return route.fulfill({
        json: {
          access_token: 'jeton-test', token_type: 'bearer', expires_in: 3600, expires_at: maintenant + 3600, refresh_token: 'rafraichissement-test',
          user: { id: '00000000-0000-0000-0000-000000000001', aud: 'authenticated', role: 'authenticated', email: COMPTE.email, app_metadata: options.appMetadata ?? {}, user_metadata: options.userMetadata ?? {}, created_at: '2026-10-14T00:00:00Z' },
        },
      })
    }
    if (url.pathname === '/functions/v1/comptes') {
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, body: 'ok' })
      if (!options.comptes) return route.fulfill({ status: 404, json: { code: 'NOT_FOUND', message: 'Requested function was not found' } })
      const corps = req.postDataJSON() as { action: string; email?: string; user?: string }
      options.ecritures?.push({ methode: 'POST', table: 'functions/comptes', corps, filtre: '' })
      if (corps.action === 'creer') {
        if (options.comptes.equipe?.includes(String(corps.email)) && (corps as { equipe?: boolean }).equipe !== true) return route.fulfill({ status: 409, json: { erreur: 'compte_equipe' } })
        options.utilisateurs?.push({ user_id: 'u-nouveau', email: String(corps.email), role: '' })
        return route.fulfill({ json: { user_id: 'u-nouveau', email: corps.email, mot_de_passe: 'Abcd-Efgh-Jk23' } })
      }
      if (corps.action === 'reinitialiser') return route.fulfill({ json: { user_id: corps.user, mot_de_passe: 'Mnop-Qrst-Uv45' } })
      // Le compte supprimé emporte son accès (clé étrangère ON DELETE CASCADE)
      options.accesFranchises = (options.accesFranchises ?? []).filter((a) => a.user_id !== corps.user)
      return route.fulfill({ json: { supprime: true } })
    }
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, body: '' })
    if (url.pathname === '/auth/v1/user' && req.method() === 'PUT') {
      options.ecritures?.push({ methode: 'PUT', table: 'auth/user', corps: req.postDataJSON(), filtre: '' })
      return route.fulfill({ json: { id: '00000000-0000-0000-0000-000000000001', aud: 'authenticated', role: 'authenticated', email: COMPTE.email, app_metadata: options.appMetadata ?? {}, user_metadata: {} } })
    }
    // Fonctions de la base (script supabase/migrations/0004_acces_franchises.sql)
    if (url.pathname.startsWith('/rest/v1/rpc/')) {
      const fn = url.pathname.replace('/rest/v1/rpc/', '')
      const corps = (req.postDataJSON() ?? {}) as Record<string, unknown>
      const absente = () => route.fulfill({ status: 404, json: { code: 'PGRST202', message: `Could not find the function public.${fn}` } })
      if (options.acces === null) return absente()
      const meta = options.appMetadata ?? {}
      const acces: AccesSimule = options.acces ?? (meta.role === 'coach' || meta.role === 'rr' ? { role: String(meta.role), coach: meta.coach as string, rr: meta.rr as string } : { role: 'directeur' })
      if (fn === 'maj_perimetre_equipe') options.perimetreRecu = corps.p_lignes as PerimetreRecu[]
      if (!['mon_acces', 'espace_franchise', 'liste_acces_franchises', 'liste_acces_equipe', 'reperes_equipe', 'maj_perimetre_equipe', 'messagerie', 'communications', 'lectures_communications', 'a_la_une', 'reactions_pratiques', 'reactions_visites', 'lectures_pratiques', 'questions_equipe', 'chiffres_mensuels', 'saisie_chiffres_fermee', 'connaissances', 'animation_franchise', 'rapports_du_compte', 'concurrence_franchise', 'releves_enseignes', 'noter_usage', 'usage_comptes'].includes(fn)) options.ecritures?.push({ methode: 'POST', table: `rpc/${fn}`, corps, filtre: '' })
      // Mesure de l'usage (0073) : notes à part des écritures, cumuls rendus au Directeur seul
      if (fn === 'noter_usage') { (options.usageNote ??= []).push(corps); return route.fulfill({ status: 204, body: '' }) }
      if (fn === 'usage_comptes') return options.usage == null ? absente() : route.fulfill({ json: acces.role === 'directeur' ? options.usage : [] })
      // Chiffres mensuels (script 0039_chiffres_caisse.sql) : la caisse passe devant la saisie, mois par mois
      if (fn === 'saisie_chiffres_fermee') return options.chiffresFermes === undefined ? route.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Could not find the function public.saisie_chiffres_fermee' } }) : route.fulfill({ json: options.chiffresFermes })
      if (fn === 'chiffres_mensuels') {
        if (options.chiffresCaisse === null) return absente()
        if (!['directeur', 'rr', 'coach'].includes(acces.role)) return route.fulfill({ json: [] })
        const caisse = options.chiffresCaisse ?? []
        const cle = (l: Record<string, unknown>) => `${l.store_name}|${String(l.month).slice(0, 7)}`
        const deCaisse = new Set(caisse.map(cle))
        const toutes = [...chiffresFictifs.filter((l) => !deCaisse.has(cle(l))).map((l) => ({ ...l, source: 'saisie' })), ...caisse.map((l) => ({ ...l, source: 'caisse' }))]
        // Pages de 1 000 lignes au plus (offset et limit), et leur nombre si l'app le demande (Prefer: count=exact), comme la base
        const de = Number(url.searchParams.get('offset') ?? 0), lignes = toutes.slice(de, de + Math.min(1000, Number(url.searchParams.get('limit') ?? 1000)))
        const compte = /count=exact/.test(req.headers()['prefer'] ?? '')
        return route.fulfill({ json: lignes, headers: compte ? { 'Content-Range': `${lignes.length ? `${de}-${de + lignes.length - 1}` : '*'}/${toutes.length}`, 'Access-Control-Expose-Headers': 'Content-Range' } : {} })
      }
      // Lien de l'agenda dans Google Agenda (script 0034_agenda_abonne.sql) : refusé au franchisé
      if (fn === 'mon_agenda') {
        if (!['directeur', 'rr', 'coach'].includes(acces.role)) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        return route.fulfill({ json: (corps.p_nouveau ? 'b' : 'a').repeat(64) })
      }
      // « Vu par » des bonnes pratiques (script 0023_lectures_pratiques.sql)
      if (fn === 'lectures_pratiques' || fn === 'lire_pratiques') {
        if (options.lecturesPratiques === null) return absente()
        const vues = (options.lecturesPratiques ??= {})
        if (fn === 'lectures_pratiques') {
          if (!['directeur', 'rr'].includes(acces.role)) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
          return route.fulfill({ json: Object.entries(vues).map(([id, l]) => ({ id, ...l })) })
        }
        if (acces.role === 'franchise') for (const id of corps.p_ids as string[]) {
          const l = (vues[id] ??= { lus: [], non_lus: [] })
          l.non_lus = l.non_lus.filter((n) => n !== acces.franchise)
          if (!l.lus.includes(acces.franchise ?? '')) l.lus.push(acces.franchise ?? '')
        }
        return route.fulfill({ status: 200, json: null })
      }
      if (['presences_reunions', 'pointer_presence', 'reunions_franchise', 'repondre_reunion'].includes(fn)) {
        const r = options.reunions
        if (!r) return absente()
        const refus = () => route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const ligne = (ev: number, m: string) => r.presences.find((p) => p.event === ev && p.magasin === m) ?? (r.presences.push({ event: ev, magasin: m, reponse: null, present: null }), r.presences.at(-1)!)
        if (fn === 'presences_reunions') return acces.role === 'franchise' ? refus() : route.fulfill({ json: r.presences })
        if (fn === 'pointer_presence') {
          if (acces.role === 'franchise') return refus()
          ligne(Number(corps.p_id), String(corps.p_magasin)).present = corps.p_present as boolean | null
          return route.fulfill({ status: 200, json: null })
        }
        if (acces.role !== 'franchise') return refus()
        const miens = acces.magasins ?? []
        if (fn === 'repondre_reunion') {
          const e = r.evenements.find((x) => x.id === Number(corps.p_id))
          for (const m of (e?.invites ?? []).filter((x) => miens.includes(x))) ligne(e!.id, m).reponse = corps.p_reponse as 'present' | 'absent'
          return route.fulfill({ status: 200, json: null })
        }
        return route.fulfill({ json: r.evenements.filter((e) => e.invites?.some((m) => miens.includes(m))).map((e) => {
          const p = r.presences.filter((x) => x.event === e.id && miens.includes(x.magasin))
          return { id: e.id, titre: e.title, type: e.type ?? 'event', heure: e.heure ?? null, html: e.html ?? null, debut: e.start_date, fin: e.end_date ?? e.start_date, notes: e.notes ?? '', magasins: e.invites!.filter((m) => miens.includes(m)), reponse: p.find((x) => x.reponse)?.reponse ?? null, present: p.some((x) => x.present) || null }
        }) })
      }
      if (['resultats_questions', 'publier_sondage', 'supprimer_question', 'questions_franchise', 'questions_equipe', 'repondre_sondage'].includes(fn)) {
        const q = options.questions
        if (!q) return absente()
        const refus = () => route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const poseur = ['directeur', 'rr'].includes(acces.role)
        if (fn === 'resultats_questions') return poseur ? route.fulfill({ json: q.resultats }) : refus()
        if (fn === 'publier_sondage') {
          if (!poseur) return refus()
          const id = Math.max(0, ...q.resultats.map((x) => Number(x.id))) + 1
          q.resultats.unshift({ id, titre: corps.p_titre, questions: corps.p_questions, cible: corps.p_cible, anonyme: corps.p_anonyme, magasins: corps.p_magasins, jusqu_au: corps.p_jusqu_au, auteur: MOI, auteur_nom: 'Dominique DIRECTION', cree_le: new Date().toISOString(), reponses: [], sans_reponse: [], concernes: 0 })
          return route.fulfill({ json: id })
        }
        if (fn === 'supprimer_question') { q.resultats = q.resultats.filter((x) => x.id !== corps.p_id); return route.fulfill({ status: 200, json: null }) }
        const franchise = acces.role === 'franchise'
        if (fn === 'questions_franchise') return franchise ? route.fulfill({ json: q.franchise }) : refus()
        if (fn === 'questions_equipe') return franchise ? refus() : route.fulfill({ json: q.equipe ?? [] })
        const x = (franchise ? q.franchise : q.equipe ?? []).find((y) => y.id === corps.p_id)
        if (!x || x.repondu) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'deja_repondu' } })
        x.repondu = true
        return route.fulfill({ status: 200, json: null })
      }
      if (['propositions_pratiques', 'traiter_proposition', 'mes_propositions', 'proposer_pratique'].includes(fn)) {
        const pr = options.propositions
        if (!pr) return absente()
        const refus = () => route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const franchise = acces.role === 'franchise'
        if (fn === 'propositions_pratiques') return franchise ? refus() : route.fulfill({ json: pr.equipe })
        if (fn === 'traiter_proposition') { if (franchise) return refus(); pr.equipe = pr.equipe.filter((x) => x.id !== corps.p_id); return route.fulfill({ status: 200, json: null }) }
        if (!franchise) return refus()
        if (fn === 'mes_propositions') return route.fulfill({ json: pr.miennes })
        const id = Math.max(0, ...pr.miennes.map((x) => Number(x.id))) + 1
        pr.miennes.unshift({ id, magasin: corps.p_magasin, titre: corps.p_titre, texte: corps.p_texte, propose_le: new Date().toISOString(), statut: 'proposee' })
        return route.fulfill({ json: id })
      }
      if (['challenges_equipe', 'challenges_franchise', 'creer_challenge', 'supprimer_challenge'].includes(fn)) {
        const ch = options.challenges
        if (!ch) return absente()
        const refus = () => route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        if (fn === 'challenges_franchise') return acces.role === 'franchise' ? route.fulfill({ json: ch.franchise }) : refus()
        if (acces.role === 'franchise') return refus()
        if (fn === 'challenges_equipe') return route.fulfill({ json: ch.equipe })
        if (!['directeur', 'rr'].includes(acces.role)) return refus()
        if (fn === 'supprimer_challenge') { ch.equipe = ch.equipe.filter((x) => x.id !== corps.p_id); return route.fulfill({ status: 200, json: null }) }
        const id = Math.max(0, ...ch.equipe.map((x) => Number(x.id))) + 1
        ch.equipe.unshift({ id, titre: corps.p_titre, indicateur: corps.p_indicateur, mois: corps.p_mois, magasins: corps.p_magasins, franchises: corps.p_franchises, auteur: MOI, auteur_nom: 'Dominique DIRECTION', classement: [] })
        return route.fulfill({ json: id })
      }
      // Historique des modifications (script 0036_historique_modifications.sql) : Directeur seul
      if (fn === 'historique_modifications' || fn === 'remettre_modification') {
        const h = options.historique
        if (!h) return absente()
        if (acces.role !== 'directeur') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        if (fn === 'historique_modifications') return route.fulfill({ json: h })
        const l = h.find((x) => x.id === corps.p_id)
        if (!l || l.operation !== 'suppression') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'introuvable' } })
        if (l.remplace) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'deja_remplace' } })
        if (l.remis_le) return route.fulfill({ json: false })
        l.remis_le = new Date().toISOString()
        return route.fulfill({ json: true })
      }
      if (fn === 'mon_acces') return route.fulfill({ json: { role: acces.role, coach: acces.coach ?? null, rr: acces.rr ?? null, direction: acces.direction ?? null, franchise: acces.franchise ?? null, magasins: acces.magasins ?? [], fin_acces: acces.fin_acces ?? null, administrateur: acces.administrateur === true } })
      if (fn === 'espace_franchise') {
        const apercu = Array.isArray(corps.p_magasins)
        if (apercu ? acces.role !== 'directeur' : acces.role !== 'franchise') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        options.ecritures?.push({ methode: 'POST', table: 'rpc/espace_franchise', corps, filtre: '' })
        const magasins = apercu ? (corps.p_magasins as string[]) : acces.magasins ?? []
        return route.fulfill({ json: espaceSimule(apercu ? String(corps.p_franchise) : acces.franchise ?? '', magasins, options.espace ?? {}, options.magasinsEnPlus) })
      }
      if (['messagerie', 'envoyer_message', 'envoyer_a', 'marquer_lu', 'marquer_lu_personne', 'supprimer_message', 'renommer_magasin_messages', 'envoyer_fil', 'marquer_lu_fil', 'creer_groupe', 'modifier_groupe', 'quitter_groupe', 'supprimer_groupe',
        'ecrire_fil', 'ecrire_a', 'ecrire_magasins', 'modifier_message', 'epingler_message', 'reagir_message', 'demande_depuis_message'].includes(fn)) {
        if (options.messagerie === null) return absente()
        const mg = (options.messagerie ??= {})
        mg.messages ??= []; mg.lus ??= {}; mg.groupes ??= []
        const visibles = (st: string) => acces.role !== 'franchise' || (acces.magasins ?? []).includes(st)
        const cle = acces.role === 'directeur' ? 'directeur' : acces.role === 'rr' ? `rr:${acces.rr}` : acces.role === 'coach' ? `coach:${acces.coach}` : `franchise:${acces.franchise}`
        const version = mg.version ?? 4
        const refus = () => route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const nom = acces.role === 'franchise' ? acces.franchise : acces.role === 'coach' ? acces.coach : acces.role === 'rr' ? configRRFictive.drs.find((d) => d.id === acces.rr)?.name : configRRFictive.directeur.name
        const mesGroupes = version >= 4 ? mg.groupes.filter((g) => g.membres.includes(cle)) : []
        const lisible = (m: MessageSimule) => (m.groupe ? version >= 4 && mesGroupes.some((g) => g.id === m.groupe) : m.destinataire ? m.auteur === MOI || m.destinataire === cle : visibles(String(m.store)) && !(m.equipe && acces.role === 'franchise'))
        if (fn === 'messagerie') {
          if (!['directeur', 'rr', 'coach', 'franchise'].includes(acces.role)) return refus()
          return route.fulfill({ json: { moi: MOI, ...(version >= 2 ? { version } : {}), ...(version >= 3 ? { cle } : {}), ...(version >= 4 ? { groupes: mesGroupes } : {}), reference: mg.reference ?? null, lus: mg.lus,
            messages: mg.messages.filter(lisible).map((m) => (version >= 5 ? { ...m, reactions: (m.reactions ?? []).map((r) => ({ reaction: r.reaction, nom: r.nom, moi: r.par === cle })) } : m)) } })
        }
        // Vague 6 (0045)
        if (['ecrire_fil', 'ecrire_a', 'ecrire_magasins', 'modifier_message', 'epingler_message', 'reagir_message', 'demande_depuis_message'].includes(fn)) {
          if (version < 5) return absente()
          options.ecritures?.push({ methode: 'POST', table: `rpc/${fn}`, corps, filtre: '' })
          const cible = mg.messages.find((m) => m.id === Number(corps.p_id))
          if (fn === 'modifier_message') {
            if (!cible || cible.auteur !== MOI) return refus()
            cible.texte = String(corps.p_texte ?? '').trim(); cible.modifie_le = new Date().toISOString()
            return route.fulfill({ status: 200, json: null })
          }
          if (fn === 'epingler_message') {
            if (!cible || !lisible(cible)) return refus()
            cible.epingle_le = corps.p_epingle ? new Date().toISOString() : null; cible.epingle_par = corps.p_epingle ? nom ?? '' : null
            return route.fulfill({ status: 200, json: null })
          }
          if (fn === 'reagir_message') {
            if (!cible || !lisible(cible)) return refus()
            const l = (cible.reactions ??= [])
            const i = l.findIndex((r) => r.par === cle && r.reaction === corps.p_reaction)
            if (i >= 0) l.splice(i, 1); else l.push({ reaction: String(corps.p_reaction), nom: nom ?? '', par: cle })
            return route.fulfill({ json: i < 0 })
          }
          if (fn === 'demande_depuis_message') {
            if (acces.role === 'franchise' || !cible || !cible.store || cible.equipe || cible.destinataire || !visibles(String(cible.store))) return refus()
            const liste = (options.demandes ??= [])
            const id = Math.max(0, ...liste.map((d) => Number(d.id))) + 1
            const le = new Date().toISOString()
            liste.push({ id, magasin: cible.store, franchise: cible.auteur_role === 'franchise' ? cible.auteur_nom : '', theme: corps.p_theme, titre: corps.p_titre, statut: 'nouvelle',
              echanges: [{ par: cible.auteur_nom, role: cible.auteur_role === 'franchise' ? 'franchise' : 'equipe', texte: cible.texte, le: cible.cree_le }], ouverte_le: le, maj_le: le })
            cible.demande = id
            return route.fulfill({ json: id })
          }
          const maintenant = new Date().toISOString()
          const prochain = () => Math.max(0, ...mg.messages!.map((m) => m.id)) + 1
          if (fn === 'ecrire_magasins') {
            const liste = [...new Set((corps.p_magasins as string[]) ?? [])]
            if (acces.role === 'franchise' || !liste.length || !liste.every(visibles)) return refus()
            const lot = `lot-${prochain()}`
            const ids: number[] = []
            for (const st of liste) {
              const prenom = (magasinsFictifs.find((x) => x.n === st) as { resp?: string } | undefined)?.resp?.split(' ')[0] ?? ''
              const id = prochain()
              mg.messages.push({ id, store: st, destinataire: null, groupe: null, auteur: MOI, auteur_nom: nom ?? 'joseph', auteur_role: acces.role, auteur_cle: cle,
                texte: String(corps.p_texte ?? '').replace(/\{pr[ée]nom\}/gi, prenom).trim(), mentions: [], cree_le: maintenant, equipe: false, lot, pieces: [] })
              mg.lus[`${st}|messages`] = maintenant
              ids.push(id)
            }
            return route.fulfill({ json: { lot, ids } })
          }
          const cite = Number(corps.p_repond_a) || null
          if (fn === 'ecrire_a') {
            const dest = String(corps.p_destinataire ?? '')
            if (!/^(directeur|rr:.+|coach:.+|franchise:.+)$/.test(dest) || dest === cle) return refus()
            const id = prochain()
            mg.messages.push({ id, store: null, auteur: MOI, auteur_nom: nom ?? 'joseph', auteur_role: acces.role, texte: String(corps.p_texte).trim(), mentions: [dest], cree_le: maintenant, destinataire: dest, auteur_cle: cle, magasins: (corps.p_magasins as string[]) ?? [], pieces: piecesPropres(corps.p_pieces), repond_a: cite })
            mg.lus[`personne:${dest}|messages`] = maintenant
            return route.fulfill({ json: { id, cree_le: maintenant } })
          }
          // ecrire_fil
          const fil = String(corps.p_fil ?? '')
          const genre = fil.split(':')[0], valeur = fil.slice(genre.length + 1)
          const groupe = genre === 'groupe' ? mg.groupes.find((x) => x.id === Number(valeur)) : undefined
          const permis = genre === 'magasin' ? visibles(valeur) : genre === 'equipe' ? acces.role !== 'franchise' && visibles(valeur) : !!groupe?.membres.includes(cle)
          if (!valeur || !permis) return refus()
          const id = prochain()
          mg.messages.push({ id, store: groupe ? null : valeur, destinataire: groupe ? fil : null, groupe: groupe?.id ?? null, auteur: MOI, auteur_nom: nom ?? 'joseph', auteur_role: acces.role, auteur_cle: cle, texte: String(corps.p_texte ?? '').trim(), mentions: (corps.p_mentions as string[]) ?? [], cree_le: maintenant, equipe: genre === 'equipe', pieces: piecesPropres(corps.p_pieces), repond_a: cite })
          mg.lus[genre === 'groupe' ? `${fil}|messages` : `${valeur}|${genre === 'equipe' ? 'equipe' : 'messages'}`] = maintenant
          return route.fulfill({ json: { id, cree_le: maintenant } })
        }
        // Groupes et fils (script 0018_echanges_groupes.sql) : magasin:<nom>, equipe:<nom>, groupe:<id>
        if (['envoyer_fil', 'marquer_lu_fil', 'creer_groupe', 'modifier_groupe', 'quitter_groupe', 'supprimer_groupe'].includes(fn)) {
          if (version < 4) return absente()
          const prochain = () => Math.max(0, ...mg.messages!.map((m) => m.id)) + 1
          if (fn === 'creer_groupe') {
            if (acces.role !== 'directeur' && acces.role !== 'rr') return refus()
            const g = { id: Math.max(0, ...mg.groupes!.map((x) => x.id)) + 1, nom: String(corps.p_nom ?? '').trim(), membres: [...new Set([...((corps.p_membres as string[]) ?? []), cle])], cree_par: cle }
            mg.groupes!.push(g)
            return route.fulfill({ json: g.id })
          }
          const g = mg.groupes!.find((x) => x.id === Number(corps.p_id))
          if (fn === 'modifier_groupe' || fn === 'supprimer_groupe') {
            if (!g || (acces.role !== 'directeur' && g.cree_par !== cle)) return refus()
            if (fn === 'supprimer_groupe') { mg.groupes = mg.groupes!.filter((x) => x !== g); mg.messages = mg.messages!.filter((m) => m.groupe !== g.id) }
            else { g.nom = String(corps.p_nom ?? g.nom).trim(); g.membres = [...new Set([...((corps.p_membres as string[]) ?? []), g.cree_par])] }
            return route.fulfill({ status: 200, json: null })
          }
          if (fn === 'quitter_groupe') { if (g) g.membres = g.membres.filter((x) => x !== cle); return route.fulfill({ status: 200, json: null }) }
          const fil = String(corps.p_fil ?? '')
          const genre = fil.split(':')[0], valeur = fil.slice(genre.length + 1)
          const groupe = genre === 'groupe' ? mg.groupes!.find((x) => x.id === Number(valeur)) : undefined
          const permis = genre === 'magasin' ? visibles(valeur) : genre === 'equipe' ? acces.role !== 'franchise' && visibles(valeur) : !!groupe?.membres.includes(cle)
          if (!valeur || !permis) return refus()
          const lu = genre === 'groupe' ? `${fil}|messages` : `${valeur}|${genre === 'equipe' ? 'equipe' : 'messages'}`
          const maintenant = new Date().toISOString()
          mg.lus[lu] = maintenant
          if (fn === 'marquer_lu_fil') return route.fulfill({ status: 200, json: null })
          const mentions = ((corps.p_mentions as string[]) ?? []).filter((x) => (genre !== 'equipe' || !x.startsWith('franchise:')) && (!groupe || groupe.membres.includes(x)))
          const id = prochain()
          mg.messages.push({ id, store: groupe ? null : valeur, destinataire: groupe ? fil : null, groupe: groupe?.id ?? null, auteur: MOI, auteur_nom: nom ?? 'joseph', auteur_role: acces.role, auteur_cle: cle, texte: String(corps.p_texte ?? '').trim(), mentions, cree_le: maintenant, equipe: genre === 'equipe', pieces: piecesPropres(corps.p_pieces) })
          return route.fulfill({ json: { id, cree_le: maintenant } })
        }
        if ((fn === 'envoyer_a' || fn === 'marquer_lu_personne') && version < 3) return absente()
        if (fn === 'envoyer_a') {
          const dest = String(corps.p_destinataire ?? '')
          const magasins = (corps.p_magasins as string[] | undefined) ?? []
          if (!/^(directeur|rr:.+|coach:.+|franchise:.+)$/.test(dest) || dest === cle || (acces.role === 'franchise' && dest.startsWith('franchise:')) || !magasins.every(visibles)) return refus()
          const maintenant = new Date().toISOString()
          mg.messages.push({ id: Math.max(0, ...mg.messages.map((m) => m.id)) + 1, store: null, auteur: MOI, auteur_nom: nom ?? 'joseph', auteur_role: acces.role, texte: String(corps.p_texte).trim(), mentions: [dest], cree_le: maintenant, destinataire: dest, auteur_cle: cle, magasins: [...new Set(magasins)], pieces: piecesPropres(corps.p_pieces) })
          mg.lus[`personne:${dest}|messages`] = maintenant
          return route.fulfill({ json: { id: mg.messages.length } })
        }
        if (fn === 'marquer_lu_personne') { mg.lus[`personne:${String(corps.p_cle)}|messages`] = new Date().toISOString(); return route.fulfill({ status: 200, json: null }) }
        const st = String(corps.p_store ?? '')
        if ((fn === 'envoyer_message' || fn === 'marquer_lu') && !visibles(st)) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        if (fn === 'envoyer_message') {
          if (corps.p_equipe && acces.role === 'franchise') return refus()
          const maintenant = new Date().toISOString()
          mg.messages.push({ id: Math.max(0, ...mg.messages.map((m) => m.id)) + 1, store: st, auteur: MOI, auteur_nom: nom ?? 'joseph', auteur_role: acces.role, texte: String(corps.p_texte).trim(), mentions: (corps.p_mentions as string[]) ?? [], cree_le: maintenant, equipe: corps.p_equipe === true, lot: (corps.p_lot as string | null) ?? null })
          mg.lus[`${st}|messages`] = maintenant
          return route.fulfill({ json: { id: mg.messages.length } })
        }
        if (fn === 'marquer_lu') mg.lus[`${st}|${String(corps.p_sujet ?? 'messages')}`] = new Date().toISOString()
        if (fn === 'supprimer_message') {
          const lot = mg.messages.find((m) => m.id === corps.p_id && m.auteur === MOI)?.lot
          mg.messages = mg.messages.filter((m) => !(m.auteur === MOI && (m.id === corps.p_id || (lot && m.lot === lot))))
        }
        return route.fulfill({ status: 200, json: null })
      }
      // Réactions aux bonnes pratiques (0010_pratiques_reactions.sql) et aux comptes rendus (0022_reactions_visites.sql) :
      // absentes des options = migration pas encore passée
      const reaction = /^(reactions|basculer_pouce|commenter|supprimer_commentaire)_?(pratiques?|visites?)$/.exec(fn)
      if (reaction) {
        const surVisite = reaction[2].startsWith('visite')
        const suffixe = surVisite ? 'visite' : 'pratique'
        const r = surVisite ? options.reactionsVisites : options.reactionsPratiques
        if (!r) return absente()
        const pouces = (r.pouces ??= {}), commentaires = (r.commentaires ??= {})
        const nom = acces.role === 'franchise' ? acces.franchise : acces.role === 'coach' ? acces.coach : acces.role === 'rr' ? configRRFictive.drs.find((d) => d.id === acces.rr)?.name : configRRFictive.directeur.name
        if (fn === `reactions_${suffixe}s`) return route.fulfill({ json: { moi: MOI, pouces, commentaires } })
        const id = String(corps.p_id)
        if (fn === `basculer_pouce_${suffixe}`) {
          const avant = pouces[id] ?? []
          pouces[id] = avant.some((p) => p.user_id === MOI) ? avant.filter((p) => p.user_id !== MOI) : [...avant, { user_id: MOI, nom: nom ?? '' }]
          return route.fulfill({ json: pouces[id].some((p) => p.user_id === MOI) })
        }
        if (fn === `supprimer_commentaire_${suffixe}`) { for (const k of Object.keys(commentaires)) commentaires[k] = commentaires[k].filter((c) => !(c.id === corps.p_id && c.auteur === MOI)); return route.fulfill({ status: 200, json: null }) }
        const tous = Object.values(commentaires).flat()
        commentaires[id] = [...(commentaires[id] ?? []), { id: Math.max(0, ...tous.map((k) => k.id)) + 1, auteur: MOI, auteur_nom: nom ?? '', auteur_role: acces.role, texte: String(corps.p_texte ?? '').trim(), cree_le: new Date().toISOString() }]
        return route.fulfill({ json: { id: tous.length + 1 } })
      }
      // Communications du réseau (script 0008_communications.sql) : le Directeur pour tout le réseau, un RR pour ses magasins
      // Temps forts, parcours et suivi d'intégration des magasins du franchisé (script 0044_actualites_vague5.sql)
      // Équipements tenus par le franchisé sur ses magasins (script 0046_equipements_magasins.sql)
      if (fn === 'ecrire_equipements') {
        if (acces.role !== 'franchise' || !(acces.magasins ?? []).includes(String(corps.p_store))) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const liste = corps.p_liste as unknown[]
        suiviCourant = [...suiviCourant.filter((l) => !(l.cle === 'equipements' && l.store_name === corps.p_store)), ...(liste.length ? [{ store_name: String(corps.p_store), cle: 'equipements', valeur: liste }] : [])]
        if (options.persister) suiviPersiste = structuredClone(suiviCourant)
        return route.fulfill({ status: 200, json: null })
      }
      // Journal des opérations commerciales tenu par le franchisé sur ses magasins (script 0047_operations_mesure_priorites.sql)
      if (fn === 'ecrire_operations') {
        if (acces.role !== 'franchise' || !(acces.magasins ?? []).includes(String(corps.p_store))) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const liste = corps.p_liste as unknown[]
        suiviCourant = [...suiviCourant.filter((l) => !(l.cle === 'operations' && l.store_name === corps.p_store)), ...(liste.length ? [{ store_name: String(corps.p_store), cle: 'operations', valeur: liste }] : [])]
        if (options.persister) suiviPersiste = structuredClone(suiviCourant)
        return route.fulfill({ status: 200, json: null })
      }
      // Plan d'action marché extérieur tenu par le franchisé sur ses magasins (script 0048_marche_exterieur.sql)
      if (fn === 'ecrire_exterieur') {
        if (acces.role !== 'franchise' || !(acces.magasins ?? []).includes(String(corps.p_store))) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        suiviCourant = [...suiviCourant.filter((l) => !(l.cle === 'exterieur' && l.store_name === corps.p_store)), { store_name: String(corps.p_store), cle: 'exterieur', valeur: corps.p_plan }]
        if (options.persister) suiviPersiste = structuredClone(suiviCourant)
        return route.fulfill({ status: 200, json: null })
      }
      // Concurrence du franchisé (script 0070_concurrence_franchise.sql) : ses magasins seulement, repères du réseau
      if (fn === 'concurrence_franchise') {
        if (acces.role !== 'franchise') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const reperes = configEcrite.has('concurrence_reperes') ? JSON.parse(configEcrite.get('concurrence_reperes')!) : null
        return route.fulfill({ json: { analyses: Object.fromEntries(suiviCourant.filter((l) => l.cle === 'concurrence' && (acces.magasins ?? []).includes(l.store_name)).map((l) => [l.store_name, l.valeur])), reperes } })
      }
      if (fn === 'ecrire_concurrence') {
        if (acces.role !== 'franchise' || !(acces.magasins ?? []).includes(String(corps.p_store))) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const a = corps.p_analyse as { concurrents?: unknown[] }
        suiviCourant = [...suiviCourant.filter((l) => !(l.cle === 'concurrence' && l.store_name === corps.p_store)), ...(a.concurrents?.length ? [{ store_name: String(corps.p_store), cle: 'concurrence', valeur: a }] : [])]
        if (options.persister) suiviPersiste = structuredClone(suiviCourant)
        return route.fulfill({ status: 200, json: null })
      }
      // Relevés des enseignes connues dans tout le réseau, sans rien qui désigne un magasin (0070)
      if (fn === 'releves_enseignes') {
        if (options.relevesEnseignes === null) return absente()
        const tous = [...magasinsFictifs, ...(options.magasinsEnPlus ?? [])] as Record<string, unknown>[]
        const lignes = suiviCourant.filter((l) => l.cle === 'concurrence').flatMap((l) => {
          const dept = String(tous.find((m) => m.n === l.store_name)?.dept ?? '')
          return (((l.valeur as { concurrents?: Record<string, unknown>[] }).concurrents) ?? []).filter((c) => String(c.enseigne ?? '').trim())
            .flatMap((c) => ((c.releves ?? []) as Record<string, unknown>[]).filter((r) => typeof r.prix === 'number').map((r) => ({
              enseigne: c.enseigne, famille: c.famille, dep: /(?:^|\D)(\d{5})(?:\D|$)/.exec(String(c.adresse ?? ''))?.[1].slice(0, 2) ?? dept,
              ref: r.ref ?? '', produit: r.produit ?? '', prix: r.prix, promo: r.promo === true, le: r.le })))
        })
        return route.fulfill({ json: [...lignes, ...(options.relevesEnseignes ?? [])] })
      }
      if (['rapports_du_compte', 'enregistrer_rapport', 'supprimer_rapport'].includes(fn)) {
        if (options.rapports === null) return absente()
        const liste = (options.rapports ??= [])
        const refus = () => route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const equipe = acces.role !== 'franchise'
        if (fn === 'rapports_du_compte') return route.fulfill({ json: liste.filter((r) => r.moi || (r.modele && (acces.role === 'directeur' || (r.publics ?? ['rr', 'coach', 'franchise']).includes(acces.role))) || (r.partage && equipe)).map((r) => ({ id: r.id, titre: r.titre, definition: r.definition, modele: r.modele, partage: r.partage, publics: r.publics ?? ['rr', 'coach', 'franchise'], auteur: r.auteur, mien: !!r.moi })) })
        if (fn === 'enregistrer_rapport') {
          if ((corps.p_modele && acces.role !== 'directeur') || (corps.p_partage && !equipe) || !String(corps.p_titre ?? '').trim()) return refus()
          const id = corps.p_id === null || corps.p_id === undefined ? Math.max(0, ...liste.map((r) => r.id)) + 1 : Number(corps.p_id)
          const ancien = liste.find((r) => r.id === id)
          if (ancien && !ancien.moi) return refus()
          const r: RapportSimule = { id, titre: String(corps.p_titre), definition: corps.p_definition as Record<string, unknown>, modele: !!corps.p_modele, partage: !!corps.p_partage, publics: Array.isArray(corps.p_publics) ? corps.p_publics as string[] : undefined, auteur: 'Moi', role: acces.role, moi: true }
          options.rapports = [...liste.filter((x) => x.id !== id), r]
          return route.fulfill({ json: id })
        }
        const r = liste.find((x) => x.id === Number(corps.p_id))
        if (!r || !(r.moi || (r.modele && acces.role === 'directeur'))) return refus()
        options.rapports = liste.filter((x) => x.id !== r.id)
        return route.fulfill({ status: 200, json: null })
      }
      if (fn === 'animation_franchise') {
        if (acces.role !== 'franchise') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const lire = (k: string) => (configEcrite.has(k) ? JSON.parse(configEcrite.get(k)!) : undefined)
        const rubrique = (r: string) => Object.fromEntries(suiviCourant.filter((l) => l.cle === r && (acces.magasins ?? []).includes(l.store_name)).map((l) => [l.store_name, l.valeur]))
        // Équipements du magasin, en lecture seule (script 0046_equipements_magasins.sql)
        // Déploiements partagés (0057) : chantiers « franchise » qui concernent ses magasins, sans la liste des magasins
        const mesMag = acces.magasins ?? []
        const chantiers = ((lire('deploiements')?.thematiques ?? []) as Record<string, unknown>[])
          .filter((t) => t.franchise === true && (!Array.isArray(t.magasins) || (t.magasins as string[]).some((m) => mesMag.includes(m))))
          .map(({ magasins: _m, ...t }) => t)
        const ids = new Set(chantiers.map((t) => String(t.id)))
        const garder = (o: unknown) => Object.fromEntries(Object.entries((o ?? {}) as Record<string, unknown>).filter(([k]) => ids.has(k)))
        const deploiements = { chantiers, magasins: Object.fromEntries(Object.entries(rubrique('deploiements')).map(([m, v]) => { const x = v as Record<string, unknown>; return [m, { valeurs: garder(x.valeurs), etapes: garder(x.etapes), porteurs: garder(x.porteurs) }] })) }
        return route.fulfill({ json: { temps_forts: lire('temps_forts') ?? [], parcours_integration: lire('parcours_integration') ?? null, integration: rubrique('integration'), equipements: rubrique('equipements'), operations: rubrique('operations'), exterieur: rubrique('exterieur'), deploiements,
          // Étapes d'ouverture de ses magasins, jamais la reprise (0058)
          parcours_ouverture: lire('parcours_ouverture') ?? null, ouvertures: Object.fromEntries(Object.entries(rubrique('ouverture')).map(([m, v]) => [m, { etapes: (v as { etapes?: unknown }).etapes ?? {} }])) } })
      }
      if (['communications', 'publier_communication', 'supprimer_communication', 'basculer_pouce_communication', 'commenter_communication', 'supprimer_commentaire_communication', 'lectures_communications', 'lire_communications', 'a_la_une', 'mettre_a_la_une', 'connaissances', 'prendre_connaissance', 'demander_connaissance'].includes(fn)) {
        if (options.communications === null) return absente()
        const liste = (options.communications ??= [])
        const refus = () => route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const mesMagasins = acces.role === 'franchise' ? acces.magasins ?? [] : acces.role === 'directeur' ? null : [...magasinsFictifs, ...(options.magasinsEnPlus ?? [])].map((m) => String(m.n))
        const visible = (c: CommunicationSimulee) => c.magasins === null || c.auteur === MOI || mesMagasins === null || c.magasins.some((m) => mesMagasins.includes(m))
        const nom = acces.role === 'franchise' ? acces.franchise : acces.role === 'coach' ? acces.coach : acces.role === 'rr' ? configRRFictive.drs.find((d) => d.id === acces.rr)?.name : configRRFictive.directeur.name
        const id = Number(corps.p_id)
        const c = liste.find((x) => x.id === id)
        if (fn === 'communications') return route.fulfill({ json: { moi: MOI, role: acces.role, liste: structuredClone(liste.filter(visible)).sort((a, b) => b.cree_le.localeCompare(a.cree_le)).map((x) => ({ pouces: [], commentaires: [], pieces: [], ...x, lus: undefined, non_lus: undefined, a_la_une: undefined, connaissance: undefined, pris: undefined, attendus: undefined })) } })
        if (fn === 'a_la_une') {
          const jour = new Date().toLocaleDateString('sv-SE')
          return route.fulfill({ json: liste.filter((x) => visible(x) && x.a_la_une && x.a_la_une >= jour).map((x) => ({ id: x.id, jusqu_au: x.a_la_une })) })
        }
        if (fn === 'connaissances') {
          return route.fulfill({ json: liste.filter((x) => visible(x) && x.connaissance).map((x) => {
            const moi = (x.pris ?? []).find((k) => k.franchise === acces.franchise)?.le ?? null
            if (acces.role === 'franchise') return { id: x.id, moi, pris: [], manquants: [] }
            return { id: x.id, moi: null, pris: x.pris ?? [], manquants: (x.attendus ?? []).filter((n) => !(x.pris ?? []).some((k) => k.franchise === n)) }
          }) })
        }
        if (fn === 'demander_connaissance') {
          if (!['directeur', 'rr'].includes(acces.role) || !c || !(c.auteur === MOI || acces.role === 'directeur')) return refus()
          c.connaissance = !!corps.p_oui
          return route.fulfill({ status: 200, json: null })
        }
        if (fn === 'prendre_connaissance') {
          if (acces.role !== 'franchise' || !c || !visible(c) || !c.connaissance) return refus()
          if (!(c.pris ?? []).some((k) => k.franchise === acces.franchise)) c.pris = [...(c.pris ?? []), { franchise: acces.franchise ?? '', le: new Date().toISOString() }]
          return route.fulfill({ status: 200, json: null })
        }
        if (fn === 'mettre_a_la_une') {
          if (!['directeur', 'rr'].includes(acces.role) || !c || !(c.auteur === MOI || acces.role === 'directeur')) return refus()
          c.a_la_une = corps.p_jusqu_au ? String(corps.p_jusqu_au) : null
          return route.fulfill({ status: 200, json: null })
        }
        if (fn === 'lectures_communications') {
          if (!['directeur', 'rr'].includes(acces.role)) return refus()
          return route.fulfill({ json: liste.filter(visible).filter((x) => x.lus || x.non_lus).map((x) => ({ id: x.id, lus: x.lus ?? [], non_lus: x.non_lus ?? [] })) })
        }
        if (fn === 'lire_communications') {
          if (acces.role === 'franchise') for (const x of liste.filter((x) => visible(x) && (corps.p_ids as number[]).includes(x.id))) {
            x.non_lus = (x.non_lus ?? []).filter((n) => n !== acces.franchise)
            if (!(x.lus ?? []).includes(acces.franchise ?? '')) x.lus = [...(x.lus ?? []), acces.franchise ?? '']
          }
          return route.fulfill({ status: 200, json: null })
        }
        if (fn === 'publier_communication') {
          if (!['directeur', 'rr'].includes(acces.role) || !String(corps.p_titre ?? '').trim()) return refus()
          // Comme la base : la photo d'en-tête est une des photos jointes
          const pieces = corps.p_id === null ? piecesPropres(corps.p_pieces) : [...(c?.pieces ?? []).filter((p) => (corps.p_pieces as { chemin: string }[]).some((x) => x.chemin === (p as { chemin: string }).chemin)), ...piecesPropres(corps.p_pieces).filter((p) => !(c?.pieces ?? []).some((x) => (x as { chemin: string }).chemin === p.chemin))]
          const forme = { html: corps.p_html ? String(corps.p_html) : null, entete: pieces.some((p) => p.chemin === corps.p_entete && String(p.type).startsWith('image/')) ? String(corps.p_entete) : null }
          if (corps.p_id === null) liste.push({ id: Math.max(0, ...liste.map((x) => x.id)) + 1, titre: String(corps.p_titre), texte: String(corps.p_texte ?? ''), ...forme, pieces, magasins: acces.role === 'rr' ? ['Lyon Test', 'Metz Test'] : null, auteur: MOI, auteur_nom: nom ?? '', auteur_role: acces.role, cree_le: new Date().toISOString() })
          else if (!c || c.auteur !== MOI) return refus()
          else Object.assign(c, { titre: String(corps.p_titre), texte: String(corps.p_texte ?? ''), ...forme, pieces })
          return route.fulfill({ json: { id: corps.p_id ?? liste.length } })
        }
        if (fn === 'supprimer_communication') { options.communications = liste.filter((x) => !(x.id === id && (x.auteur === MOI || acces.role === 'directeur'))); return route.fulfill({ status: 200, json: null }) }
        if (fn === 'supprimer_commentaire_communication') { for (const x of liste) x.commentaires = (x.commentaires ?? []).filter((k) => !(k.id === id && k.auteur === MOI)); return route.fulfill({ status: 200, json: null }) }
        if (!c || !visible(c)) return refus()
        if (fn === 'basculer_pouce_communication') {
          const avant = c.pouces ?? []
          c.pouces = avant.some((p) => p.user_id === MOI) ? avant.filter((p) => p.user_id !== MOI) : [...avant, { user_id: MOI, nom: nom ?? '' }]
          return route.fulfill({ json: c.pouces.some((p) => p.user_id === MOI) })
        }
        const texte = String(corps.p_texte ?? '').trim()
        if (!texte) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'message_vide' } })
        const tous = liste.flatMap((x) => x.commentaires ?? [])
        c.commentaires = [...(c.commentaires ?? []), { id: Math.max(0, ...tous.map((k) => k.id)) + 1, auteur: MOI, auteur_nom: nom ?? '', auteur_role: acces.role, texte, cree_le: new Date().toISOString() }]
        return route.fulfill({ json: { id: c.commentaires.length } })
      }
      // Mot du franchisé avant une visite planifiée (script 0038) : visite à venir de son magasin, une entrée par visite
      if (fn === 'ecrire_mot_franchise') {
        const st = String(corps.p_store ?? '')
        if (acces.role !== 'franchise' || !(acces.magasins ?? []).includes(st)) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const e = (options.espace ??= {})
        const jour = new Date().toISOString().slice(0, 10)
        const v = [...visitesFictives, ...(e.visites ?? [])].find((x) => x.id === corps.p_visite && x.store === st)
        if (!v || String(v.visit_date) < jour || ['appel', 'point'].includes(String(v.type))) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'visite_introuvable' } })
        const mots = (e.mots ??= {})
        const autres = (mots[st] ?? []).filter((x) => x.visite !== corps.p_visite)
        const t = (k: string) => String(corps[k] ?? '').trim()
        const vide = !t('p_marche') && !t('p_bloque') && !t('p_besoin')
        mots[st] = vide ? autres : [...autres, { visite: corps.p_visite, date: v.visit_date, marche: t('p_marche'), bloque: t('p_bloque'), besoin: t('p_besoin'), par: acces.franchise, le: new Date().toISOString() }]
        return route.fulfill({ status: 200, json: null })
      }
      // Refonte vague 4 (migration 0043) : plan d'action vu du franchisé, statut d'une tâche, demandes, remarques d'entretien
      if (fn === 'plans_franchise') {
        if (acces.role !== 'franchise') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const plans = options.espace?.plans ?? {}
        return route.fulfill({ json: Object.fromEntries(Object.entries(plans).filter(([k]) => (acces.magasins ?? []).includes(k)).map(([k, l]) => [k, l.map(({ objectif: _o, ...x }) => x)])) })
      }
      if (fn === 'statut_action_franchise') {
        const st = String(corps.p_store ?? '')
        if (acces.role !== 'franchise' || !(acces.magasins ?? []).includes(st)) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const a = options.espace?.actions?.[st]?.find((x) => x.id === corps.p_libre)
        if (!a) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'action_introuvable' } })
        if (corps.p_statut === 'a_faire') { delete a.statut; delete a.raison } else Object.assign(a, { statut: corps.p_statut, ...(corps.p_statut === 'bloquee' ? { raison: corps.p_raison } : {}) })
        return route.fulfill({ status: 200, json: null })
      }
      if (['creer_demande', 'mes_demandes', 'completer_demande', 'repondre_demande'].includes(fn)) {
        if (options.demandes === null) return absente()
        const liste = (options.demandes ??= [])
        const maintenant = new Date().toISOString()
        if (fn === 'mes_demandes') return route.fulfill({ json: liste.filter((d) => (acces.magasins ?? []).includes(String(d.magasin))) })
        if (fn === 'creer_demande') {
          if (acces.role !== 'franchise' || !(acces.magasins ?? []).includes(String(corps.p_store))) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
          const id = liste.length + 1
          liste.unshift({ id, magasin: corps.p_store, franchise: acces.franchise, theme: corps.p_theme, titre: corps.p_titre, statut: 'nouvelle', ouverte_le: maintenant, premiere_reponse_le: null, resolue_le: null, maj_le: maintenant,
            echanges: corps.p_texte ? [{ par: acces.franchise, role: 'franchise', texte: corps.p_texte, le: maintenant }] : [] })
          return route.fulfill({ json: id })
        }
        const d = liste.find((x) => x.id === corps.p_id)
        if (!d) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'demande_introuvable' } })
        if (fn === 'completer_demande') {
          d.echanges = [...(d.echanges as unknown[]), { par: acces.franchise, role: 'franchise', texte: corps.p_texte, le: maintenant }]
          if (d.statut === 'attente' || d.statut === 'resolue') d.statut = 'en_cours'
        } else {
          if (acces.role === 'franchise') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
          if (corps.p_texte) d.echanges = [...(d.echanges as unknown[]), { par: 'Noé MODELE', role: 'equipe', texte: corps.p_texte, le: maintenant }]
          if (!d.premiere_reponse_le) d.premiere_reponse_le = maintenant
          d.statut = corps.p_statut
          d.resolue_le = corps.p_statut === 'resolue' ? maintenant : null
        }
        return route.fulfill({ status: 200, json: null })
      }
      if (fn === 'remarque_entretien') {
        const e = (options.entretiens ?? []).find((x) => x.id === corps.p_id)
        if (!e || acces.role !== 'coach' || e.coach !== acces.coach) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        e.remarques = corps.p_texte
        return route.fulfill({ status: 200, json: null })
      }
      // Tâches du plan « Marché extérieur » tenues par le franchisé (0049) : seulement celles marquées « exterieur »
      if (fn === 'tache_exterieur_franchise') {
        const st = String(corps.p_store ?? '')
        if (acces.role !== 'franchise' || !(acces.magasins ?? []).includes(st)) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const actions = ((options.espace ??= {}).actions ??= {})
        const l = (actions[st] ??= [])
        const id = String(corps.p_id ?? '')
        const existante = id ? l.find((x) => x.id === id) : undefined
        if (id && (!existante || !existante.exterieur)) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'action_introuvable' } })
        if (corps.p_supprimer) { actions[st] = l.filter((x) => x.id !== id); return route.fulfill({ json: id }) }
        const champs = { action: String(corps.p_action).trim(), porteur: String(corps.p_porteur ?? ''), echeance: String(corps.p_echeance ?? ''), exterieur: { cible: String(corps.p_cible), nom: String(corps.p_nom) } }
        if (existante) { Object.assign(existante, champs); return route.fulfill({ json: id }) }
        const nouvel = `l_ext_simule${Object.values(actions).flat().length + 1}`
        l.push({ id: nouvel, ...champs, creeLe: new Date().toISOString().slice(0, 10), auteur: acces.franchise })
        return route.fulfill({ json: nouvel })
      }
      // Étape d'ouverture qui revient au franchisé, datée ou rouverte (0058)
      if (fn === 'etape_ouverture_franchise') {
        const st = String(corps.p_store ?? '')
        if (acces.role !== 'franchise' || !(acces.magasins ?? []).includes(st)) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        let l = suiviCourant.find((x) => x.store_name === st && x.cle === 'ouverture')
        if (!l) { l = { store_name: st, cle: 'ouverture', valeur: { etapes: {} } }; suiviCourant.push(l) }
        const v = l.valeur as { etapes: Record<string, Record<string, unknown>> }
        const e = (v.etapes[String(corps.p_etape)] ??= { prevu: '' })
        const modele = configEcrite.has('parcours_ouverture') ? JSON.parse(configEcrite.get('parcours_ouverture')!) as { id: string; responsable: string }[] : null
        const qui = e.qui ?? (modele ? modele.find((x) => x.id === corps.p_etape)?.responsable : corps.p_etape === 'recrutement' ? 'franchise' : undefined)
        if (qui !== 'franchise') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'action_introuvable' } })
        e.fait = corps.p_fait ?? ''
        return route.fulfill({ status: 200, json: null })
      }
      // Point d'une campagne marqué fait par le franchisé depuis sa tâche (0051) ; il ne rouvre que ses propres constats
      if (fn === 'constat_campagne_franchise') {
        const st = String(corps.p_store ?? '')
        if (acces.role !== 'franchise' || !(acces.magasins ?? []).includes(st)) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const cp = ((options.espace ??= {}).campagnes ??= { liste: [], constats: {} }) as { liste: { id: string; points: { id: string }[] }[]; constats: Record<string, Record<string, Record<string, Record<string, unknown>>>> }
        const id = String(corps.p_campagne), point = String(corps.p_point)
        if (!cp.liste.some((c) => c.id === id && c.points.some((p) => p.id === point))) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'action_introuvable' } })
        const k = ((cp.constats[id] ??= {})[st] ??= {})
        if (corps.p_fait) k[point] = { fait: true, date: new Date().toISOString().slice(0, 10), par: acces.franchise }
        else if (k[point]?.par !== acces.franchise) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'action_introuvable' } })
        else delete k[point]
        return route.fulfill({ status: 200, json: null })
      }
      // Actions du franchisé (script 0007_actions_franchise.sql) : la base pose son nom et la date
      if (fn === 'ajouter_action_franchise' || fn === 'marquer_action_franchise') {
        const st = String(corps.p_store ?? '')
        const introuvable = () => route.fulfill({ status: 400, json: { code: 'P0001', message: 'action_introuvable' } })
        if (acces.role !== 'franchise' || !(acces.magasins ?? []).includes(st)) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const e = (options.espace ??= {})
        const actions = (e.actions ??= {})
        const jour = new Date().toISOString().slice(0, 10)
        const marquer = (a: Record<string, unknown>) => { if (corps.p_faite) Object.assign(a, { faite: jour, faitePar: acces.franchise }); else { delete a.faite; delete a.faitePar } }
        if (fn === 'ajouter_action_franchise') {
          actions[st] = [...(actions[st] ?? []), { id: `l_simule${Object.values(actions).flat().length + 1}`, action: String(corps.p_action).trim(), porteur: String(corps.p_porteur ?? ''), echeance: String(corps.p_echeance ?? ''), creeLe: jour, auteur: acces.franchise, ...(piecesPropres(corps.p_pieces).length ? { pieces: piecesPropres(corps.p_pieces) } : {}) }]
        } else if (corps.p_libre) {
          const a = actions[st]?.find((x) => x.id === corps.p_libre)
          if (!a) return introuvable()
          marquer(a)
        } else {
          const v = e.visites?.find((x) => x.id === corps.p_visite && x.store === st)
          const plan = ((v?.action_plan ?? []) as Record<string, unknown>[]).filter((a) => String(a.action ?? '').trim())
          const a = plan[Number(corps.p_index)]
          if (!v || !a || a.action !== corps.p_texte) return introuvable()
          marquer(a)
          v.action_plan = plan
        }
        return route.fulfill({ status: 200, json: null })
      }
      // Pages cachées (0069) : lues par tout compte ; null tant que le Directeur ne les a pas réglées
      if (fn === 'menus_caches') {
        const p = configEcrite.has('process') ? JSON.parse(configEcrite.get('process')!) as Record<string, unknown> : {}
        return route.fulfill({ json: p.menus ?? null })
      }
      // Utilisateurs et droits (0059) : absents tant que le test ne les donne pas (les anciennes fonctions prennent le relais).
      // Administrateur et process (0060) : un Administrateur gère comme le Directeur, sauf Directeurs et Administrateurs.
      if (['liste_utilisateurs', 'definir_role', 'couper_acces', 'rouvrir_acces', 'definir_fin_acces', 'droits_du_reseau', 'regler_droit', 'designer_administrateur', 'regler_process'].includes(fn)) {
        const us = options.utilisateurs
        if (!us) return absente()
        const refus = (m: string) => route.fulfill({ status: 400, json: { code: 'P0001', message: m } })
        if (fn === 'droits_du_reseau') return route.fulfill({ json: { coach_valide_budget: false, controle_gestion_parametres: true, ...options.interrupteurs } })
        const directeur = acces.role === 'directeur'
        if (!directeur && !(acces.administrateur && ['rr', 'coach', 'direction'].includes(acces.role))) return refus('acces_refuse')
        if (fn === 'liste_utilisateurs') return route.fulfill({ json: us.map((u) => ({ derniere_connexion: null, fin: null, magasins: [], controle_gestion: false, administrateur: false, moi: false, ...u })) })
        if (fn === 'regler_droit') { options.interrupteurs = { ...options.interrupteurs, [String(corps.p_cle)]: corps.p_actif === true }; return route.fulfill({ json: null }) }
        if (fn === 'regler_process') {
          const actuel = configEcrite.has('process') ? JSON.parse(configEcrite.get('process')!) as Record<string, unknown> : {}
          configEcrite.set('process', JSON.stringify({ ...actuel, [String(corps.p_process)]: corps.p_reglage }))
          return route.fulfill({ json: null })
        }
        if (fn === 'definir_role' && corps.p_role === 'directeur' && !directeur) return refus('directeur_reserve')
        const u = us.find((x) => x.user_id === corps.p_user)
        if (!u) return refus('compte_introuvable')
        if (u.moi) return refus('son_compte')
        if (fn === 'designer_administrateur') {
          if (!directeur) return refus('acces_refuse')
          if (corps.p_oui === true && !['rr', 'coach', 'direction'].includes(u.role)) return refus('administrateur_role')
          u.administrateur = corps.p_oui === true
          return route.fulfill({ json: null })
        }
        if (!directeur && (u.administrateur || u.role === 'directeur' || u.role_avant === 'directeur')) return refus('compte_reserve')
        if (fn === 'definir_role') {
          if (u.role === 'franchise') return refus('compte_franchise')
          if (u.role === 'directeur' && corps.p_role !== 'directeur' && !us.some((x) => x !== u && x.role === 'directeur' && !x.fin)) return refus('dernier_directeur')
          Object.assign(u, { role: String(corps.p_role), nom: String(corps.p_nom), controle_gestion: corps.p_role === 'controle_gestion' })
        }
        if (fn === 'couper_acces') {
          if (u.role === 'directeur' && !us.some((x) => x !== u && x.role === 'directeur' && !x.fin)) return refus('dernier_directeur')
          Object.assign(u, { role_avant: u.role, nom_avant: u.nom, role: 'sans_acces', nom: '' })
        }
        if (fn === 'rouvrir_acces') { if (u.role === 'sans_acces') Object.assign(u, { role: u.role_avant ?? '', nom: u.nom_avant ?? '', role_avant: '', nom_avant: '' }); if (u.fin && u.fin < '2026-10-27') u.fin = null }
        if (fn === 'definir_fin_acces') u.fin = (corps.p_fin as string | null) ?? null
        return route.fulfill({ json: null })
      }
      // Accès de l'équipe et repères réseau (script 0005_cloisonnement_equipe.sql)
      if (fn === 'reperes_equipe') {
        if (!['directeur', 'rr', 'coach', 'direction'].includes(acces.role)) return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        return route.fulfill({ json: options.reperesEquipe === undefined ? { mois: '2026-09', indicateurs: { evolution: { n: 40, mediane: -2, quartHaut: 3 }, pmCave: { n: 40, mediane: 38, quartHaut: 42 } } } : options.reperesEquipe })
      }
      if (['liste_acces_direction', 'ouvrir_acces_direction', 'couper_acces_direction'].includes(fn)) {
        if (options.accesDirection === null) return absente()
        if (acces.role !== 'directeur') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
        const dir = options.accesDirection ?? []
        if (fn === 'liste_acces_direction') return route.fulfill({ json: dir.map((a) => ({ derniere_connexion: null, ...a })) })
        if (fn === 'ouvrir_acces_direction') {
          if (corps.p_email === 'coach@exemple.test') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'compte_equipe' } })
          options.accesDirection = [...dir, { user_id: `u-direction-${dir.length + 1}`, email: String(corps.p_email), nom: String(corps.p_nom) }]
        } else options.accesDirection = dir.filter((a) => a.user_id !== corps.p_user)
        return route.fulfill({ json: null })
      }
      const equipe = options.accesEquipe ?? []
      if (['liste_acces_equipe', 'ouvrir_acces_equipe', 'couper_acces_equipe'].includes(fn) && acces.role !== 'directeur') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'acces_refuse' } })
      if (fn === 'liste_acces_equipe') return route.fulfill({ json: equipe.map((a) => ({ derniere_connexion: null, ...a })) })
      if (fn === 'ouvrir_acces_equipe') {
        if (corps.p_email === 'inconnu@exemple.test') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'compte_introuvable' } })
        options.accesEquipe = [...equipe.filter((a) => !(a.role === corps.p_role && a.nom === corps.p_nom)), { user_id: 'u-equipe', email: String(corps.p_email), role: corps.p_role as 'coach' | 'rr', nom: String(corps.p_nom) }]
      }
      if (fn === 'couper_acces_equipe') options.accesEquipe = equipe.filter((a) => a.user_id !== corps.p_user)
      const liste = options.accesFranchises ?? []
      if (fn === 'liste_acces_franchises') return route.fulfill({ json: liste.map((a) => ({ ouvert_le: '2026-10-19T10:00:00Z', derniere_connexion: null, ...a })) })
      if (fn === 'ouvrir_acces_franchise') {
        if (corps.p_email === 'inconnu@exemple.test') return route.fulfill({ status: 400, json: { code: 'P0001', message: 'compte_introuvable' } })
        liste.push({ user_id: 'u-nouveau', email: String(corps.p_email), franchise: String(corps.p_franchise), magasins: corps.p_magasins as string[] })
        options.accesFranchises = liste
      }
      if (fn === 'couper_acces_franchise') options.accesFranchises = liste.filter((a) => a.user_id !== corps.p_user)
      if (fn === 'maj_acces_franchise') { const a = liste.find((x) => x.user_id === corps.p_user); if (a) { a.franchise = String(corps.p_franchise); a.magasins = corps.p_magasins as string[] } }
      return route.fulfill({ status: 200, json: null })
    }
    // Espace photos (Storage) : envoi, liens temporaires, suppression
    if (url.pathname.startsWith('/storage/v1/')) {
      const chemin = url.pathname.replace('/storage/v1/object/', '')
      if (options.sansPhotos) return route.fulfill({ status: 400, json: { statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' } })
      if (req.method() === 'GET') return route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from(PNG, 'base64') })
      if (chemin.startsWith('sign/')) return route.fulfill({ json: { signedURL: `/object/${chemin}?token=jeton` } })
      options.ecritures?.push({ methode: req.method(), table: 'storage', corps: req.method() === 'DELETE' ? req.postDataJSON() : { taille: req.postDataBuffer()?.length ?? 0 }, filtre: chemin })
      if (req.method() === 'DELETE') return route.fulfill({ json: [] })
      return route.fulfill({ json: { Key: chemin, Id: 'photo-test' } })
    }
    if (options.panne && url.pathname.startsWith('/rest/')) return route.fulfill({ status: 500, json: { message: 'indisponible' } })
    // Schéma du budget sans son simulateur (tests/pilotage/supabase-simule.ts) : schéma pas exposé
    if ((req.headers()['accept-profile'] ?? req.headers()['content-profile']) === 'pilotage') return route.fulfill({ status: 406, json: { code: 'PGRST106', message: 'Invalid schema: pilotage' } })
    const table = url.pathname.replace('/rest/v1/', '')
    if (table === 'acces_journal') return options.journalAcces ? route.fulfill({ json: options.journalAcces }) : route.fulfill({ status: 404, json: { code: '42P01', message: 'relation "public.acces_journal" does not exist' } })
    if (table === 'suivi_magasins' && options.suiviEnConfig) return route.fulfill({ status: 404, json: { code: '42P01', message: 'relation "public.suivi_magasins" does not exist' } })
    if (table === 'fiches_personnes' && options.fichesEnConfig) return route.fulfill({ status: 404, json: { code: '42P01', message: 'relation "public.fiches_personnes" does not exist' } })
    // Préférences : notées seulement quand le test s'en occupe (sinon chaque fiche ouverte en écrirait une)
    if (table === 'preferences' && options.preferences === undefined && req.method() !== 'GET') return route.fulfill({ status: 201, json: [] })
    if (req.method() !== 'GET' && req.method() !== 'HEAD') {
      options.ecritures?.push({ methode: req.method(), table, corps: req.postDataJSON(), filtre: url.search })
      // Campagnes régionales : enregistrées telles quelles, relues au chargement suivant
      if (table === 'campagnes_regions' && options.campagnesRegions !== null) {
        const liste = (options.campagnesRegions ??= [])
        const id = url.searchParams.get('id')?.replace(/^eq\./, '')
        if (req.method() === 'DELETE') options.campagnesRegions = liste.filter((l) => l.id !== id)
        else if (req.method() === 'PATCH') { const l = liste.find((x) => x.id === id); if (l) Object.assign(l, req.postDataJSON()) }
        else for (const l of [req.postDataJSON()].flat() as { id: string; rr: string; valeur: unknown }[]) options.campagnesRegions = [...options.campagnesRegions!.filter((x) => x.id !== l.id), { id: l.id, rr: l.rr, valeur: l.valeur }]
        return route.fulfill({ status: 201, json: [] })
      }
      if (table === 'fiches_personnes') {
        if (req.method() === 'DELETE') {
          for (const k of url.searchParams.get('cle')!.replace(/^in\.\(|\)$/g, '').split(',').map((x) => x.replace(/^"|"$/g, ''))) delete fichesCourantes[k]
        } else for (const l of [req.postDataJSON()].flat() as { cle: string; fiche: unknown }[]) fichesCourantes[l.cle] = l.fiche
        noterFiches()
        return route.fulfill({ status: 201, json: [] })
      }
      if (table === 'suivi_magasins') {
        const corps = req.postDataJSON() as { store_name: string; cle: string; valeur: unknown }[] | null
        const rubrique = req.method() === 'DELETE' ? url.searchParams.get('cle')!.replace(/^eq\./, '') : corps![0].cle
        if (req.method() === 'DELETE') {
          const noms = url.searchParams.get('store_name')!.replace(/^in\.\(|\)$/g, '').split(',').map((x) => x.replace(/^"|"$/g, ''))
          suiviCourant = suiviCourant.filter((l) => !(l.cle === rubrique && noms.includes(l.store_name)))
        } else {
          for (const l of corps!) suiviCourant = [...suiviCourant.filter((x) => !(x.cle === l.cle && x.store_name === l.store_name)), { store_name: l.store_name, cle: l.cle, valeur: l.valeur }]
        }
        noterSuivi(rubrique)
        return route.fulfill({ status: 201, json: [] })
      }
      if (table === 'entretiens' && options.entretiens !== null) {
        const liste = (options.entretiens ??= [])
        const l = req.postDataJSON() as Record<string, unknown>
        const id = url.searchParams.get('id')?.replace(/^eq\./, '')
        const e = id ? liste.find((x) => String(x.id) === id) : liste.find((x) => x.coach === l.coach && x.mois === l.mois)
        if (e) Object.assign(e, l)
        else liste.push({ id: liste.length + 1, remarques: '', ...l })
        return route.fulfill({ status: 201, json: [] })
      }
      // Mon journal du Directeur (0071) : passages ajoutés, modifiés, supprimés, relus au chargement suivant
      if (table === 'journal_perso' && options.journalPerso !== null) {
        const liste = (options.journalPerso ??= [])
        const id = url.searchParams.get('id')?.replace(/^eq\./, '')
        if (req.method() === 'DELETE') options.journalPerso = liste.filter((l) => String(l.id) !== id)
        else if (req.method() === 'PATCH') { const l = liste.find((x) => String(x.id) === id); if (l) Object.assign(l, req.postDataJSON()) }
        else for (const l of [req.postDataJSON()].flat() as Record<string, unknown>[]) liste.push({ id: 100 + liste.length, ...l })
        return route.fulfill({ status: 201, json: [] })
      }
      // Nouvel événement : la base renvoie son numéro (demandé par l'app pour prévenir les invités)
      if (table === 'events' && req.method() === 'POST') return route.fulfill({ status: 201, json: [{ id: 900 + (options.ecritures?.filter((e) => e.table === 'events' && e.methode === 'POST').length ?? 0) }] })
      const cle = url.searchParams.get('key')?.replace(/^eq\./, '') ?? (table === 'app_config' && req.method() === 'POST' ? (req.postDataJSON() as { key?: string }).key : undefined)
      if (options.persister && table === 'app_config' && cle) configEcrite.set(cle, (req.postDataJSON() as { value: string }).value)
      return route.fulfill({ status: 201, json: [] })
    }
    // Filtres simples « colonne=eq.valeur » appliqués comme le ferait Supabase
    const filtrer = (lignes: Record<string, unknown>[]) => lignes.filter((l) => [...url.searchParams].every(([k, v]) => {
      if (v.startsWith('eq.')) return String(l[k]) === v.slice(3)
      // « in.(a,b) » : sans lui, une clé oubliée dans la liste chargée passerait inaperçue
      if (v.startsWith('in.(')) return v.slice(4, -1).split(',').map((x) => x.replace(/^"|"$/g, '')).includes(String(l[k]))
      return true
    }))
    // Préférences du compte (migration 0021) : null = table absente
    if (table === 'preferences') {
      if (options.preferences === null) return route.fulfill({ status: 404, json: { code: '42P01', message: 'relation "public.preferences" does not exist' } })
      return route.fulfill({ json: options.preferences ? [{ valeur: options.preferences }] : [] })
    }
    if (table === 'campagnes_regions') {
      if (options.campagnesRegions === null) return route.fulfill({ status: 404, json: { code: '42P01', message: 'relation "public.campagnes_regions" does not exist' } })
      return route.fulfill({ json: structuredClone(options.campagnesRegions ?? []) })
    }
    if (table === 'fiches_personnes') {
      fichesCourantes = structuredClone(options.persister ? fichesPersistees : fichesDeBase)
      return route.fulfill({ json: filtrer(Object.entries(fichesCourantes).map(([cle, fiche]) => ({ cle, fiche }))) })
    }
    if (table === 'suivi_magasins') {
      suiviCourant = structuredClone(options.persister ? suiviPersiste : suiviDeBase)
      return route.fulfill({ json: filtrer(suiviCourant) })
    }
    if (table === 'app_config') {
      const enTable = (k: string) => !options.suiviEnConfig && estSuivie(k)
      return route.fulfill({ json: filtrer([
        { key: 'store_adds', value: JSON.stringify([...magasinsFictifs, ...(options.magasinsEnPlus ?? [])]) },
        { key: 'drs_data', value: JSON.stringify(configRRFictive) },
        { key: 'sante_parc', value: JSON.stringify(santeFictive) },
        { key: 'deploiements', value: JSON.stringify(deploiementsFictifs) },
        { key: 'fiches_personnes', value: JSON.stringify(fichesFictives) },
        { key: 'notes_magasins', value: JSON.stringify(notesMagasinsFictives) },
        { key: 'audits', value: JSON.stringify(auditsFictifs) },
        { key: 'params', value: JSON.stringify({ prepDuration: 2, postDuration: 4, directionHorizon: 6 }) },
      ].map((l) => (configEcrite.has(l.key) ? { ...l, value: configEcrite.get(l.key)! } : l))
        // Clés fournies par le test et absentes des données de base
        .concat([...configEcrite].filter(([k]) => !['store_adds', 'drs_data', 'sante_parc', 'deploiements', 'fiches_personnes', 'notes_magasins', 'audits', 'params'].includes(k)).map(([key, value]) => ({ key, value })))
        // Une fois le cloisonnement passé, app_config ne garde que la partie commune (thématiques, liste des campagnes)
        .filter((l) => !enTable(l.key) || configEcrite.has(l.key))
        .filter((l) => options.fichesEnConfig || l.key !== 'fiches_personnes')) })
    }
    if (table === 'store_overrides') return route.fulfill({ json: filtrer([{ store_name: 'Nice Test', resp: 'Responsable surchargé' }, { store_name: 'Metz Test', rr: 'rr1' }, ...(options.surchargesMagasins ?? [])]) })
    if (table === 'reassigns') return route.fulfill({ json: [...affectationsFictives, ...(options.affectationsEnPlus ?? [])] })
    if (table === 'cs_overrides') return route.fulfill({ json: filtrer(coachsFictifs) })
    if (table === 'visits') return route.fulfill({ json: filtrer(visitesFictives) })
    if (table === 'leaves') return route.fulfill({ json: filtrer(congesFictifs) })
    if (table === 'events') return route.fulfill({ json: filtrer(options.reunions?.evenements ?? evenementsFictifs) })
    if (table === 'store_finance') return route.fulfill({ json: filtrer(chiffresFictifs) })
    if (table === 'recruits') return route.fulfill({ json: filtrer(recruesFictives) })
    if (table === 'journal_perso') {
      if (options.journalPerso === null) return route.fulfill({ status: 404, json: { code: '42P01', message: 'relation "public.journal_perso" does not exist' } })
      return route.fulfill({ json: structuredClone(options.journalPerso ?? []).sort((a, b) => String(b.vu_le).localeCompare(String(a.vu_le))) })
    }
    if (table === 'entretiens' || table === 'demandes') {
      const l = table === 'entretiens' ? options.entretiens : options.demandes
      if (l === null) return route.fulfill({ status: 404, json: { code: '42P01', message: `relation "public.${table}" does not exist` } })
      return route.fulfill({ json: filtrer(structuredClone(l ?? [])) })
    }
    return route.fulfill({ json: [] })
  })
}

// Ce que la base renvoie à un franchisé : ses magasins seulement, au format des tables
function espaceSimule(franchise: string, magasins: string[], e: EspaceSimule, enPlus: (typeof magasinsFictifs)[number][] = []) {
  const dans = (n: unknown) => magasins.includes(String(n))
  const coachs = new Set(affectationsFictives.filter((a) => a && dans(a.store)).map((a) => a!.cs))
  return {
    franchise, magasins,
    app_config: [
      { key: 'store_adds', value: [...magasinsFictifs, ...enPlus].filter((m) => dans(m.n)) },
      { key: 'drs_data', value: { directeur: { name: configRRFictive.directeur.name, titre: configRRFictive.directeur.titre }, drs: configRRFictive.drs, dr_assigns: configRRFictive.dr_assigns.filter((a) => coachs.has(a.cs)) } },
      { key: 'params', value: { prepDuration: 2, postDuration: 4 } },
      { key: 'audits', value: Object.fromEntries(Object.entries(auditsFictifs).filter(([k]) => dans(k))) },
      { key: 'campagnes', value: e.campagnes ?? { liste: [], constats: {} } },
      { key: 'bonnes_pratiques', value: e.pratiques ?? [] },
      { key: 'actions', value: Object.fromEntries(Object.entries(e.actions ?? {}).filter(([k]) => dans(k))) },
      { key: 'mots_franchise', value: Object.fromEntries(Object.entries(e.mots ?? {}).filter(([k]) => dans(k))) },
    ],
    store_overrides: [],
    reassigns: affectationsFictives.filter((a) => a && dans(a.store)),
    cs_overrides: coachsFictifs.filter((c) => coachs.has(c.cs_name) && !c.tech).map((c) => ({ cs_name: c.cs_name, tel: c.tel, email: c.email })),
    visits: [...visitesFictives, ...(e.visites ?? [])].filter((v) => dans(v.store)), // appels et points compris depuis 0055
    store_finance: chiffresFictifs.filter((c) => dans(c.store_name)),
    reperes: e.reperes === undefined ? { mois: '2026-09', indicateurs: { evolution: { n: 40, mediane: -2, quartHaut: 3 }, pmCave: { n: 40, mediane: 38, quartHaut: 42 }, fluxBar: { n: 40, mediane: 2500, quartHaut: 3000 } } } : e.reperes,
  }
}

export async function seConnecter(page: Page, options: OptionsSimulation = {}) {
  await simulerSupabase(page, options)
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1, name: /^Accueil$|Bonjour|Bonsoir/ }).waitFor()
}

// Ouvre une rubrique à onglets : sur téléphone, au-delà de 4 rubriques, les dernières sont derrière « Plus »
// Un onglet regroupé (« Chiffres et santé ») s'ouvre aussi par son nom court (« Chiffres »)
// Refonte (Joseph, 09/11/2026, 3A) : fiche du magasin en 5 onglets ; les anciens noms d'onglets des tests y mènent encore
const ANCIENS_ONGLETS_FICHE: Record<string, [string, string?]> = {
  // Joseph (17/11/2026) : l'Activité devient l'Historique (dernier onglet) ; les tâches et campagnes ont leur onglet Tâches
  'Activité': ['Historique', 'Tout'],
  'Fiche': ['Vue d’ensemble'], 'Chiffres et santé': ['Nine box'], 'Bonnes pratiques': ['Historique', 'Tout'],
  // Vague 3 (23A) : l'activité est un seul fil, « À venir » en tête (tâches, campagnes) et filtres en puces
  'Tâches': ['Tâches'], 'Tâches et campagnes': ['Tâches'], 'Visites': ['Historique', 'Visites'], 'Journal': ['Historique', 'Notes et journal'], 'Campagnes': ['Tâches'],
}
export async function ouvrirOnglet(page: Page, nom: string, dans: Locator | Page = page) {
  const nomComplet = new RegExp(`^${nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( et .+)?$`)
  const onglet = dans.getByRole('tab', { name: nomComplet })
  const plus = dans.getByRole('tab', { name: /autres rubriques$/i })
  const ensemble = dans.getByRole('tab', { name: 'Vue d’ensemble' })
  // Les écrans se chargent à la demande : attendre que la rangée d'onglets soit là
  await expect(onglet.or(plus).or(ensemble).first()).toBeVisible()
  let ancien = ANCIENS_ONGLETS_FICHE[nom]
  // Fiche du franchisé (sans onglet Historique ni Tâches) : l'ancienne Activité regroupe toujours tâches, visites et journal
  if (ancien && ['Historique', 'Tâches'].includes(ancien[0]) && !(await dans.getByRole('tab', { name: ancien[0], exact: true }).count()))
    ancien = nom === 'Activité' ? undefined as unknown as [string] : ['Activité', ancien[0] === 'Tâches' ? 'Tout' : ancien[1]]
  if (ancien && (await ensemble.count()) > 0) {
    if (ancien[0] !== nom) await ouvrirOnglet(page, ancien[0], dans)
    // Santé et leviers : une puce de l'onglet Chiffres, absente quand le suivi financier ne se charge pas (la santé s'affiche alors seule)
    if (ancien[1] === 'Santé et leviers') {
      const puce = page.getByRole('tablist', { name: 'Parties des chiffres' }).getByRole('tab', { name: /^Santé et leviers/ })
      const panne = page.getByRole('button', { name: 'Réessayer' })
      await expect(puce.or(panne).first()).toBeVisible()
      if (await puce.isVisible()) await puce.click()
    } else if (ancien[1]) {
      // Fiche magasin : des puces ; fiche du franchisé : des sous-onglets ; fiches Coach et RR : ni l'un ni l'autre
      const filtres = page.getByRole('group', { name: 'Filtrer l’activité' })
      const sousOnglet = page.getByRole('tablist').filter({ hasNot: page.getByRole('tab', { name: /^(Activité|Historique)$/ }) }).getByRole('tab', { name: nom, exact: true })
      const coach = page.getByRole('heading', { name: 'Tâches en cours de ses magasins' })
      await expect(filtres.or(sousOnglet).or(coach).first()).toBeVisible()
      if (await filtres.count()) await filtres.getByRole('button', { name: ancien[1], exact: true }).click()
      else if (await sousOnglet.count()) await sousOnglet.click()
    }
    if (ancien[0] !== nom) return
  }
  if (await onglet.isVisible()) return onglet.click()
  // Fiche magasin sur téléphone (Joseph, 14/11/2026) : pas de « Plus », la Nine box s'ouvre par le menu « ⋯ »
  if (!(await plus.count())) {
    await page.getByRole('button', { name: 'Autres actions' }).click()
    return page.getByRole('menuitem', { name: nomComplet }).click()
  }
  await plus.click()
  await page.getByRole('dialog').getByRole('button', { name: nomComplet }).click()
}

// Infos réseau (seul endroit des communications et bonnes pratiques pour l'équipe, sprint 22 S1) ;
// sur téléphone, la partie voulue est un onglet
export async function ouvrirInfos(page: Page, partie: 'Communications' | 'Bonnes pratiques') {
  // Vague 5 (45A) : Actualités s'ouvre sur le Fil ; chaque partie a son onglet, sur PC comme sur téléphone
  await page.goto(`./#/infos?vue=${partie === 'Communications' ? 'communications' : 'pratiques'}`)
  await expect(page.getByRole('tab', { name: partie })).toHaveAttribute('aria-selected', 'true')
  return page.getByRole('region', { name: partie })
}

// Liste les textes visibles plus petits que min px
export async function textesTropPetits(page: Page, min = 12): Promise<string[]> {
  return page.evaluate((min) => {
    const fautifs: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const n = walker.currentNode
      const t = n.textContent?.trim()
      const el = n.parentElement
      if (!t || !el || el.closest('[role=img]')) continue // le logo est une image
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      if (r.width === 0 || r.height === 0 || s.visibility === 'hidden' || s.display === 'none') continue
      if (parseFloat(s.fontSize) < min) fautifs.push(`${t} (${s.fontSize})`)
    }
    return fautifs
  }, min)
}

// Choisit un mois dans un champ « mois » (les affectations se font au mois)
export async function choisirMois(page: Page, libelle: string, mois: string) {
  await page.getByLabel(libelle).click()
  await page.getByRole('option', { name: mois, exact: true }).click()
  await page.getByRole('listbox').waitFor({ state: 'hidden' })
}

// Fiche magasin : Planifier, Préparer et Modifier sont dans le menu « Autres actions »
export async function actionFiche(page: Page, nom: 'Planifier la visite' | 'Préparer la visite' | 'Modifier la fiche') {
  await page.getByRole('button', { name: 'Autres actions' }).click()
  await page.getByRole('menu').getByRole('menuitem', { name: nom }).click()
}

// Téléphone : « À traiter » ne montre que deux lignes ; on déplie la liste (et ses puces) avant de la vérifier
// Fil façon réseau social (209A, Joseph 15/11/2026) : sur téléphone, le point du jour (équipe) ou « Mon magasin »
// (franchisé) se replie en une bande au-dessus du fil ; on la déplie pour lire ce qu'elle contient
export async function deplierPoint(page: Page) {
  if (page.viewportSize()!.width >= 900) return
  // Choix 278 (17/11/2026) : l'équipe ouvre « Mon point du jour » par le picto de la barre du haut ; le franchisé déplie sa bande
  const picto = page.getByRole('banner').getByRole('button', { name: /^Mon point du jour/ })
  const bande = page.getByRole('button', { name: /^Mon magasin/ })
  const page278 = page.getByRole('dialog', { name: 'Mon point du jour' })
  await picto.or(bande).or(page278).first().waitFor()
  if (await page278.isVisible()) return
  if (await picto.count()) { await picto.click(); await page278.waitFor(); return }
  if ((await bande.getAttribute('aria-expanded')) === 'false') await bande.click()
}

// 435 (25/11/2026) : À traiter range ses lignes par famille, cinq par famille ; « Voir les N » déplie chaque famille
export async function deplierGroupes(page: Page) {
  const bloc = page.getByRole('region', { name: 'À traiter' }).first()
  const voir = bloc.getByRole('button', { name: /^Voir les \d+$/ })
  while (await voir.count()) await voir.first().click()
}

// Toute la liste À traiter, sur PC comme sur téléphone : le point ouvert, chaque famille dépliée
export async function toutATraiter(page: Page) {
  await deplierPoint(page)
  await page.getByRole('region', { name: 'À traiter' }).first().waitFor()
  await deplierGroupes(page)
}

export async function deplierATraiter(page: Page) {
  await toutATraiter(page)
}

// Refonte (Joseph, 09/11/2026, 9A) : sur téléphone, le « + » de l'en-tête ; sur PC, plus de bouton Créer, la recherche
// (Ctrl K) propose les mêmes créations
const ACTIONS_CREER = { 'Visite': 'Saisir une visite', 'Tâche': 'Ajouter une tâche', 'Message': 'Écrire un message', 'Bonne pratique': 'Partager une bonne pratique', 'Événement': 'Ajouter un événement' }
export async function creerDepuisMenu(page: Page, nom: keyof typeof ACTIONS_CREER) {
  if ((page.viewportSize()?.width ?? 1440) < 900) {
    // Vague 8 (110A) : le « + » flotte ; sur la fiche d'un magasin, c'est le « + » du magasin
    await page.locator('.MuiFab-root[aria-label="Ajouter"]').or(page.getByRole('main').getByRole('button', { name: 'Ajouter', exact: true })).first().click()
    await page.getByRole('menuitem', { name: nom === 'Visite' ? /^Visite/ : nom, exact: nom !== 'Visite' }).first().click()
    return
  }
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox', { name: 'Recherche globale' }).fill(ACTIONS_CREER[nom])
  await page.getByRole('option', { name: ACTIONS_CREER[nom], exact: true }).click()
}

// Vague 7 (79A, Joseph 10/11/2026) : une visite non prévue se saisit depuis le « + » de la fiche du magasin
export async function saisirVisiteNonPrevue(page: Page, magasin: string) {
  await page.goto(`./#/magasins/${encodeURIComponent(magasin)}`)
  await page.getByRole('main').getByRole('button', { name: 'Ajouter', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Visite non prévue' }).click()
  return page.getByRole('dialog', { name: 'Saisir une visite' })
}

// Vague 7 (87A) : dans la saisie, l'état d'une tâche en cours se choisit (Faite, En cours, Bloquée, Reportée)
export async function revoirTache(page: Page, dialogue: Locator, tache: string, etat: string) {
  await dialogue.getByRole('region', { name: 'Plan d’action et tâches' }).getByRole('listitem').filter({ hasText: tache }).getByRole('combobox').click()
  await page.getByRole('option', { name: etat, exact: true }).click()
}

// Données Géo de l'État simulées (Marché extérieur) : une commune fictive au centre des points demandés
export async function simulerGeo(page: Page) {
  const points: { lat: number; lon: number }[] = []
  await page.route(/^https:\/\/geo\.api\.gouv\.fr\//, (r) => {
    const u = new URL(r.request().url())
    if (u.pathname === '/communes' && !u.searchParams.get('lat')) return r.fallback()
    if (!/^\/(communes|departements\/\w+\/communes)$/.test(u.pathname)) return r.fallback()
    if (u.pathname === '/communes') {
      points.push({ lat: Number(u.searchParams.get('lat')), lon: Number(u.searchParams.get('lon')) })
      return r.fulfill({ json: [{ codeDepartement: '74' }] })
    }
    const lat = points.reduce((s, p) => s + p.lat, 0) / Math.max(1, points.length), lon = points.reduce((s, p) => s + p.lon, 0) / Math.max(1, points.length)
    return r.fulfill({ json: [{ codesPostaux: ['74000'], centre: { type: 'Point', coordinates: [lon, lat] } }, { codesPostaux: ['13001'], centre: { type: 'Point', coordinates: [5.37, 43.3] } }] })
  })
}

// Maquette 264 (17/11/2026) : équipe, coordonnées, carte et blocs repliés du magasin sont dans le panneau
// « Infos du magasin » de l'en-tête de la fiche
export async function ouvrirInfosMagasin(page: Page) {
  await page.getByRole('button', { name: 'Infos du magasin', exact: true }).click()
  const panneau = page.getByRole('dialog', { name: 'Infos du magasin' })
  await panneau.waitFor()
  return panneau
}
