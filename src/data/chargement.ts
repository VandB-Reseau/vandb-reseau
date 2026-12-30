import { couleurEvenement, dansCharte } from '../theme/theme'
import { normaliserProcess } from './process'
import { prendreTablesTouchees, relireToutLaProchaineFois, type Touche } from '../lib/tablesTouchees'
import { normaliserRituels, type Rituel } from './rituels'
import { normaliserTempsForts, type TempsFort } from './tempsForts'
import { normaliserEquipements, type Equipement } from './equipements'
import { normaliserExterieur, type PlanExterieur } from './marcheExterieur'
import { libellesResponsable, normaliserIntegration, normaliserParcours, type EtapeParcours, type ResponsableEtape, type SuiviIntegration } from './integration'
import { normaliserModele, ouvertureParDefaut, repriseParDefaut, type EtapeModele, type GenreParcours } from './ouvertures'
import { normaliserInterlocuteurs } from './demandes'
import { renommerAccesCoach } from './accesEquipe'
import { supabase } from '../lib/supabase'
import { construireReseau, type DonneesBrutes, type Parametres } from './construction'
import { avecPoint, definirGrille, delaisVisiteParDefaut, normaliserGrille, notesAu, sansPoint, thematiquesParDefaut, type GrilleNineBox, type Deploiements, type DatesEtape, type AdhesionChantier, type Ton, type Evaluation, type Evaluations, type IdCritere, type Note, type Thematique } from './sante'
import { regrouperChantiers } from './deploiements'
import type { ActionLibre, ActionPlan, Coach, ResponsableRegional, StatutTache, Evenement, Situation, Figure, NoteMagasin, PreparationVisite, Reseau, SuiviOuverture, Topographie, Visite } from './modele'
import { normaliserConcurrence, normaliserReperes, normaliserRelevesEnseignes, type AnalyseConcurrence, type ReleveEnseigne, type Reperes as ReperesConcurrence } from './concurrence'
import { normaliserObjectifs, type Objectif } from './objectifs'
import { normaliserPlans, type Priorite } from './planAction'
import { normaliserMots } from './motFranchise'
import { SEPARATEUR_VISITEURS, lireVisiteurs } from './modele'
import { colonnesChiffres, seuilsParDefaut, type Audits, type ChiffreMois, type ResultatAudit, type SeuilsAlerte } from './chiffres'
import { normaliserParties, normaliserPlan } from './compteRendu'
import { normaliserGrilles, type Grilles } from './grilles'
import { normaliserPratiques, type BonnePratique } from './bonnesPratiques'
import { normaliserCampagnes, type Campagne, type Campagnes } from './campagnes'
import { associesEnPlace, normaliserAssocies, type Associe, type Associes } from './associes'
import { normaliserActionsLibres } from './actions'
import { renommerAcces, supprimerComptesDe } from './espaceFranchise'
import { cleFiche, estParti, fichePersonne, ficheVide, franchises, libelleRole, type FichePersonnelle, type RefPersonne } from './personnes'
import { configDepuisSuivi, eclater, assembler, rubriques, type CleSuivie } from './suivi'
import { COLONNES_EXPLOITATION, colonnesExploitation, type Exploitation } from './exploitation'

function json<T>(valeur: unknown, defaut: T): T {
  if (valeur === null || valeur === undefined) return defaut
  if (typeof valeur !== 'string') return valeur as T
  try { return JSON.parse(valeur) as T } catch { return defaut }
}

export class ErreurChargement extends Error {}

type Ligne = Record<string, unknown>
// Tables lues, dans leur format Supabase (l'espace franchisé renvoie le même format, filtré par la base)
export interface Tables {
  config: { key: string; value: unknown }[]
  surcharges: Ligne[]; affectations: Ligne[]; coachs: Ligne[]; recrues: Ligne[]
  visites: Ligne[]; evenements: Ligne[]; finances: Ligne[]
  campagnesRegions?: Ligne[]
}

const absente = (message: string) => /does not exist|schema cache|Could not find the table/i.test(message)

// Une réponse Supabase compte au plus 1 000 lignes : les grandes tables se lisent par pages
type Requete = { range: (debut: number, fin: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null; count?: number | null }> }
const COMPTER = { count: 'exact' as const }
// Chiffres mensuels : ceux de la caisse d'abord (0039), sinon la table des chiffres saisis
async function lireChiffres() {
  const r = await toutLire((compter) => supabase.rpc('chiffres_mensuels', {}, compter ? COMPTER : undefined) as unknown as Requete)
  if (!r.error || !absente(r.error.message)) return r
  return toutLire((compter) => supabase.from('store_finance').select('*', compter ? COMPTER : undefined).order('month').order('store_name'))
}

// Lecture par pages de 1 000 lignes (limite de l'API). La première page demande aussi le nombre de lignes, les suivantes
// partent ensemble (Joseph, 24/11/2026 : chiffres de la caisse et visites lus page après page retardaient l'ouverture de
// l'app d'une seconde et plus) ; sans ce nombre, l'une après l'autre jusqu'à une page incomplète
const PAGE = 1000
async function toutLire(requete: (compter: boolean) => Requete): Promise<{ data: Ligne[]; error: { message: string } | null }> {
  const premiere = await requete(true).range(0, PAGE - 1)
  if (premiere.error) return { data: [], error: premiere.error }
  const data = (premiere.data ?? []) as Ligne[]
  if (data.length < PAGE) return { data, error: null }
  if (typeof premiere.count === 'number') {
    const suites = await Promise.all(Array.from({ length: Math.ceil(premiere.count / PAGE) - 1 }, (_, i) => requete(false).range((i + 1) * PAGE, (i + 2) * PAGE - 1)))
    const erreur = suites.find((r) => r.error)?.error
    if (erreur) return { data, error: erreur }
    return { data: data.concat(...suites.map((r) => (r.data ?? []) as Ligne[])), error: null }
  }
  for (let debut = PAGE; ; debut += PAGE) {
    const r = await requete(false).range(debut, debut + PAGE - 1)
    if (r.error) return { data, error: r.error }
    data.push(...((r.data ?? []) as Ligne[]))
    if ((r.data ?? []).length < PAGE) return { data, error: null }
  }
}

// Suivi rangé par magasin : table suivi_magasins une fois le script de cloisonnement passé, sinon app_config
let suiviEnTable: boolean | null = null
// Fiches des personnes : table fiches_personnes une fois 0015 passée, sinon clé d'app_config
let fichesEnTable: boolean | null = null

type Lu = { data: Ligne[] | null; error: { message: string } | null }
type Tout = { data: Ligne[]; error: { message: string } | null } // lu par pages (toutLire)
type LuConfig = { data: { key: string; value: unknown }[] | null; error: { message: string } | null }
interface Lectures { config: LuConfig; surcharges: Lu; affectations: Lu; coachs: Lu; recrues: Lu; visites: Tout; evenements: Lu; finances: Tout; suivi: Tout; regions: Lu; fiches: Tout; fermes: boolean }
type Partie = keyof Lectures

const CLES_CONFIG = ['store_adds', 'store_renames', 'drs_data', 'params', 'cs_deletes', 'sante_parc', 'deploiements', 'fiches_personnes', 'notes_magasins', 'audits', 'grilles_audit', 'bonnes_pratiques', 'campagnes', 'associes', 'actions', 'derniere_sauvegarde', 'grille_ninebox', 'preparations_visites', 'ouvertures_magasins', 'concurrents_magasins', 'mots_franchise', 'objectifs_magasins', 'plans_magasins', 'rituels', 'demandes_themes', 'temps_forts', 'parcours_integration', 'parcours_ouverture', 'parcours_reprise', 'integration_magasins', 'equipements_magasins', 'exterieur_magasins', 'concurrence_reperes', 'process']
const SUIVI = 'store_name,cle,valeur'
const lectures: { [P in Partie]: () => Promise<Lectures[P]> } = {
  config: async () => await supabase.from('app_config').select('key,value').in('key', CLES_CONFIG) as LuConfig,
  surcharges: async () => await supabase.from('store_overrides').select('*') as Lu,
  affectations: async () => await supabase.from('reassigns').select('id,store,cs,date,note,type,created_at').order('date').order('id') as Lu,
  coachs: async () => await supabase.from('cs_overrides').select('*') as Lu,
  recrues: async () => await supabase.from('recruits').select('*') as Lu,
  visites: () => toutLire((compter) => supabase.from('visits').select('*', compter ? COMPTER : undefined).order('visit_date', { ascending: false }).order('id')),
  evenements: async () => await supabase.from('events').select('*').order('start_date') as Lu,
  finances: () => lireChiffres(),
  suivi: () => toutLire((compter) => supabase.from('suivi_magasins').select(SUIVI, compter ? COMPTER : undefined).order('store_name').order('cle')),
  regions: async () => await supabase.from('campagnes_regions').select('id,rr,valeur').order('id') as Lu,
  fiches: () => toutLire((compter) => supabase.from('fiches_personnes').select('cle,fiche', compter ? COMPTER : undefined).order('cle')),
  // 0041 : saisie à la main des chiffres fermée (fonction absente : encore ouverte)
  fermes: () => Promise.resolve(supabase.rpc('saisie_chiffres_fermee')).then((r) => r.data === true, () => false),
}
// Table écrite → partie du réseau à relire
const partieDe: Record<string, Partie> = {
  app_config: 'config', store_overrides: 'surcharges', reassigns: 'affectations', cs_overrides: 'coachs', recruits: 'recrues',
  visits: 'visites', events: 'evenements', store_finance: 'finances', chiffres: 'finances', suivi_magasins: 'suivi',
  campagnes_regions: 'regions', fiches_personnes: 'fiches',
}

// Dernières tables lues (370) : gardées le temps de la session du compte, relues en entier au-delà de 5 minutes
// pour voir aussi ce que les autres ont changé
const FRAICHEUR = 5 * 60 * 1000
let derniere: { compte: string; le: number; lu: Lectures } | null = null

async function toutRelire(): Promise<Lectures> {
  const parties = Object.keys(lectures) as Partie[]
  const valeurs = await Promise.all(parties.map((p) => lectures[p]()))
  return Object.fromEntries(parties.map((p, i) => [p, valeurs[i]])) as unknown as Lectures
}

// Ne relit que les tables écrites depuis la dernière lecture ; pour le suivi, seulement les rubriques touchées
async function relireTouchees(avant: Lectures, touchees: Map<string, Touche>): Promise<Lectures | null> {
  const parties = new Set<Partie>()
  let rubriques = new Set<string>() as Set<string> | 'tout'
  for (const [table, detail] of touchees) {
    const p = partieDe[table]
    if (!p) continue // table que le réseau ne charge pas (messages, préférences…)
    if (p === 'suivi') rubriques = detail === 'tout' || rubriques === 'tout' ? 'tout' : new Set([...rubriques, ...detail])
    else parties.add(p)
  }
  if (rubriques === 'tout') parties.add('suivi')
  if (avant.suivi.error || avant.fiches.error) return null // ancien format (app_config) : tout relire
  const nouveau: Lectures = { ...avant }
  const relues = [...parties]
  const valeurs = await Promise.all(relues.map((p) => lectures[p]()))
  relues.forEach((p, i) => { (nouveau as unknown as Record<Partie, unknown>)[p] = valeurs[i] })
  if (rubriques !== 'tout' && rubriques.size) {
    const liste = [...rubriques]
    const r = await toutLire((compter) => supabase.from('suivi_magasins').select(SUIVI, compter ? COMPTER : undefined).in('cle', liste).order('store_name').order('cle'))
    if (r.error) return null
    const garde = avant.suivi.data.filter((l) => !rubriques.has(String(l.cle)))
    const suivi = [...garde, ...r.data].sort((a, b) => String(a.store_name).localeCompare(String(b.store_name)) || String(a.cle).localeCompare(String(b.cle)))
    nouveau.suivi = { data: suivi, error: null }
  }
  return nouveau
}

async function lireTables(): Promise<Lectures> {
  const touchees = prendreTablesTouchees()
  const compte = (await supabase.auth.getSession()).data.session?.user.id ?? ''
  try {
    const d = derniere
    const partiel = d && d.compte === compte && Date.now() - d.le < FRAICHEUR && touchees !== 'tout' && touchees.size > 0 ? await relireTouchees(d.lu, touchees) : null
    const lu = partiel ?? await toutRelire()
    derniere = { compte, le: partiel ? d!.le : Date.now(), lu }
    return lu
  } catch (e) {
    derniere = null
    relireToutLaProchaineFois()
    throw e
  }
}

// Lit les tables Supabase partagées avec l'ancienne app (lecture seule)
export async function chargerReseau(jour = new Date().toISOString().slice(0, 10)): Promise<Reseau> {
  const { config, surcharges, affectations, coachs, recrues, visites, evenements, finances, suivi, regions, fiches, fermes } = await lireTables()
  const erreur = config.error ?? surcharges.error ?? affectations.error ?? coachs.error ?? (suivi.error && !absente(suivi.error.message) ? suivi.error : null)
  if (erreur) { derniere = null; throw new ErreurChargement(erreur.message) }
  suiviEnTable = !suivi.error
  if (fiches.error && !absente(fiches.error.message)) { derniere = null; throw new ErreurChargement(fiches.error.message) }
  fichesEnTable = !fiches.error
  // Tables facultatives : absentes ou vides, l'app fonctionne quand même
  const facultative = (r: { error: unknown; data: unknown }) => (r.error ? [] : (r.data as Ligne[] | null) ?? [])
  const lignesConfig = fichesEnTable
    ? [...(config.data ?? []).filter((l) => l.key !== 'fiches_personnes'), { key: 'fiches_personnes', value: JSON.stringify(Object.fromEntries(fiches.data.map((l) => [String(l.cle), l.fiche]))) }]
    : config.data ?? []
  const reseau = assemblerReseau({
    config: suiviEnTable ? configDepuisSuivi(lignesConfig, suivi.data as { store_name: string; cle: string; valeur: unknown }[]) : lignesConfig,
    surcharges: surcharges.data ?? [], affectations: affectations.data ?? [], coachs: coachs.data ?? [],
    recrues: facultative(recrues), visites: facultative(visites), evenements: facultative(evenements), finances: facultative(finances),
    campagnesRegions: facultative(regions),
  }, jour)
  if (fermes) reseau.chiffresFermes = true
  return reseau
}

// Construit le réseau à partir des tables lues
export function assemblerReseau(tables: Tables, jour = new Date().toISOString().slice(0, 10)): Reseau {
  const { config: lignesConfig, surcharges, affectations, coachs, recrues, visites, evenements, finances } = tables
  const cle = (k: string) => lignesConfig.find((r) => r.key === k)?.value
  const params = json<Partial<Parametres>>(cle('params'), {})
  const brutes: DonneesBrutes = {
    magasins: json(cle('store_adds'), []),
    renommages: json(cle('store_renames'), {}),
    surcharges: surcharges as unknown as DonneesBrutes['surcharges'],
    affectations: affectations as unknown as DonneesBrutes['affectations'],
    configRR: json(cle('drs_data'), {}),
    coachs: coachs as unknown as DonneesBrutes['coachs'],
    coachsSupprimes: json<string[]>(cle('cs_deletes'), []),
    recrues: recrues as unknown as DonneesBrutes['recrues'],
    parametres: {
      prepDuration: Number(params.prepDuration) || 2, postDuration: Number(params.postDuration) || 4,
      maxUnits: Number(params.maxUnits) || 8, alertThreshold: Number(params.alertThreshold) || 7,
      poidsOuvert: params.poidsOuvert === undefined ? 1 : Number(params.poidsOuvert),
      poidsRenforce: params.poidsRenforce === undefined ? 2 : Number(params.poidsRenforce),
      maxCoachsRR: Number(params.maxCoachsRR) || 8,
      maxTourneeHeures: Number(params.maxTourneeHeures) || 12,
    },
  }
  const reseau = construireReseau(brutes, jour)
  // Santé du parc et déploiements : stockés dans app_config (aucune table à créer)
  // La grille de la nine box est fixée avant tout calcul de case
  reseau.grilleNineBox = normaliserGrille(json<unknown>(cle('grille_ninebox'), null))
  definirGrille(reseau.grilleNineBox)
  reseau.evaluations = json<Evaluations>(cle('sante_parc'), {})
  reseau.notesMagasins = json<Record<string, NoteMagasin[]>>(cle('notes_magasins'), {})
  reseau.preparations = json<Record<string, PreparationVisite>>(cle('preparations_visites'), {})
  reseau.ouvertures = normaliserOuvertures(json<unknown>(cle('ouvertures_magasins'), {}))
  reseau.concurrence = normaliserConcurrence(json<unknown>(cle('concurrents_magasins'), {}))
  reseau.reperesConcurrence = normaliserReperes(json<unknown>(cle('concurrence_reperes'), null))
  reseau.objectifs = normaliserObjectifs(json<unknown>(cle('objectifs_magasins'), {}))
  reseau.plans = normaliserPlans(json<unknown>(cle('plans_magasins'), {}))
  reseau.rituels = normaliserRituels(json<unknown>(cle('rituels'), null))
  reseau.tempsForts = normaliserTempsForts(json<unknown>(cle('temps_forts'), []))
  reseau.parcoursIntegration = normaliserParcours(json<unknown>(cle('parcours_integration'), null))
  reseau.process = normaliserProcess(json<unknown>(cle('process'), null))
  reseau.parcoursOuverture = normaliserModele(json<unknown>(cle('parcours_ouverture'), null), ouvertureParDefaut)
  reseau.parcoursReprise = normaliserModele(json<unknown>(cle('parcours_reprise'), null), repriseParDefaut)
  reseau.integration = normaliserIntegration(json<unknown>(cle('integration_magasins'), {}))
  reseau.equipements = normaliserEquipements(json<unknown>(cle('equipements_magasins'), {}))
  reseau.exterieur = normaliserExterieur(json<unknown>(cle('exterieur_magasins'), {}))
  reseau.interlocuteursDemandes = normaliserInterlocuteurs(json<unknown>(cle('demandes_themes'), {}))
  reseau.motsFranchise = normaliserMots(json<unknown>(cle('mots_franchise'), {}))
  reseau.audits = json<Audits>(cle('audits'), {})
  reseau.grilles = normaliserGrilles(json<unknown>(cle('grilles_audit'), {}))
  reseau.pratiques = normaliserPratiques(json<unknown>(cle('bonnes_pratiques'), []))
  reseau.campagnes = normaliserCampagnes(json<unknown>(cle('campagnes'), {}), tables.campagnesRegions)
  reseau.associes = normaliserAssocies(json<unknown>(cle('associes'), {}))
  reseau.actionsLibres = normaliserActionsLibres(json<unknown>(cle('actions'), {}))
  reseau.derniereSauvegarde = json<{ date?: string }>(cle('derniere_sauvegarde'), {}).date ?? ''
  const seuil = (k: keyof SeuilsAlerte) => (params[k as keyof typeof params] === undefined || isNaN(Number(params[k as keyof typeof params])) ? seuilsParDefaut[k] : Number(params[k as keyof typeof params]))
  reseau.seuils = { seuilDecroche: seuil('seuilDecroche'), seuilSurveiller: seuil('seuilSurveiller'), moisReference: seuil('moisReference') === 1 ? 1 : 12, delaiAppel: seuil('delaiAppel') }
  const brut = params as Record<string, unknown>
  reseau.delaisVisite = Object.fromEntries(Object.entries(delaisVisiteParDefaut).map(([k, d]) => [k, Number(brut[`alerteVisite_${k}`]) > 0 ? Number(brut[`alerteVisite_${k}`]) : d]))
  const dep = json<Partial<Deploiements>>(cle('deploiements'), {})
  reseau.deploiements = { thematiques: dep.thematiques?.length ? dep.thematiques : thematiquesParDefaut, valeurs: dep.valeurs ?? {}, journal: dep.journal ?? {}, etapes: dep.etapes ?? {}, porteurs: dep.porteurs ?? {}, adhesions: dep.adhesions ?? {} }
  type L = Ligne
  const t = (v: unknown) => (v === null || v === undefined ? '' : String(v))
  reseau.visites = (visites as L[]).map((v) => ({
    id: Number(v.id) || null, groupe: t(v.group_id), magasin: t(v.store), date: t(v.visit_date).slice(0, 10), type: t(v.type) || 'terrain',
    visiteurs: lireVisiteurs(t(v.visitor)), signatureRequise: !!v.signed_required, lienSigne: t(v.signed_url), dateSignature: t(v.signed_date).slice(0, 10),
    documents: Array.isArray(v.docs) ? (v.docs as { label?: string; url?: string; chemin?: string }[]).filter((d) => !d.chemin).map((d) => ({ label: t(d.label), url: t(d.url) })) : [], notes: t(v.notes),
    photos: Array.isArray(v.docs) ? (v.docs as { chemin?: string; taille?: number }[]).filter((d) => d.chemin).map((d) => ({ chemin: t(d.chemin), taille: Number(d.taille) || 0 })) : [],
    parties: normaliserParties(v.sections), plan: normaliserPlan(v.action_plan), creeLe: t(v.created_at),
    // Avant 0017 : une visite à venir, ou du jour sans compte rendu, est une visite planifiée
    prevue: v.prevue === undefined ? t(v.visit_date).slice(0, 10) > jour || (t(v.visit_date).slice(0, 10) === jour && !t(v.notes) && !v.sections) : v.prevue === true,
  }))
  // Chiffres mensuels : table facultative, absente = aucun chiffre
  const nb = (v: unknown) => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Number(v))
  reseau.chiffres = {}
  for (const f of finances as L[]) {
    const c = { magasin: t(f.store_name), mois: t(f.month).slice(0, 7), ...Object.fromEntries(Object.entries(colonnesChiffres).map(([id, col]) => [id, nb(f[col])])), ...(f.source === 'caisse' ? { source: 'caisse' } : {}) } as ChiffreMois
    if (!c.magasin || !/^\d{4}-\d{2}$/.test(c.mois)) continue
    ;(reseau.chiffres[c.magasin] ??= []).push(c)
  }
  for (const l of Object.values(reseau.chiffres)) l.sort((a, b) => a.mois.localeCompare(b.mois))
  reseau.evenements = (evenements as L[]).map((e) => ({
    id: Number(e.id) || null, titre: t(e.title), type: t(e.type) || 'event', debut: t(e.start_date).slice(0, 10), fin: t(e.end_date).slice(0, 10) || t(e.start_date).slice(0, 10), notes: t(e.notes), couleur: dansCharte(t(e.color), couleurEvenement[t(e.type) as keyof typeof couleurEvenement] ?? couleurEvenement.event),
    ...(Array.isArray(e.invites) && e.invites.length ? { invites: (e.invites as unknown[]).map(String) } : {}),
    ...(t(e.heure) ? { heure: t(e.heure) } : {}), ...(t(e.html) ? { html: t(e.html) } : {}),
  }))
  // Anniversaires : naissance (fiches Coach et RR) et arrivée (recrues)
  const ann: Reseau['anniversaires'] = []
  for (const c of coachs as L[]) if (c.birth && !c.tech) ann.push({ nom: t(c.cs_name), role: 'Coach', date: t(c.birth).slice(0, 10), nature: 'naissance' })
  const cfgRR = json<{ drs?: { name: string; birth?: string; entry?: string }[] }>(cle('drs_data'), {})
  for (const r of cfgRR.drs ?? []) {
    if (r.birth) ann.push({ nom: r.name, role: 'Responsable Régional', date: r.birth.slice(0, 10), nature: 'naissance' })
    if (r.entry) ann.push({ nom: r.name, role: 'Responsable Régional', date: r.entry.slice(0, 10), nature: 'arrivee' })
  }
  for (const r of recrues as L[]) if (r.start && !reseau.equipe.find((c) => c.nom === r.name)?.fictif) ann.push({ nom: t(r.name), role: 'Coach', date: t(r.start).slice(0, 10), nature: 'arrivee' })
  // Fiches personnelles : elles complètent ou remplacent les dates connues de l'ancienne app
  reseau.personnes = json<Reseau['personnes']>(cle('fiches_personnes'), {})
  // Partis (date de départ passée) : hors de l'équipe, des listes et des anniversaires ; leur fiche reste lisible
  const coachParti = (c: Coach) => estParti(reseau, { type: 'coach', cle: c.nom }, reseau.jour)
  const rrParti = (r: ResponsableRegional) => estParti(reseau, { type: 'rr', cle: r.id }, reseau.jour)
  reseau.anciens = { coachs: reseau.equipe.filter(coachParti), rrs: reseau.rrs.filter(rrParti) }
  reseau.equipe = reseau.equipe.filter((c) => !coachParti(c))
  reseau.rrs = reseau.rrs.filter((r) => !rrParti(r))
  const nomsPartis = new Set([...reseau.anciens.coachs.map((c) => c.nom), ...reseau.anciens.rrs.map((r) => r.nom)])
  const parCle = new Map(ann.map((a) => [`${a.nom}|${a.nature}`, a]))
  const ajouter = (nom: string, role: string, f: Partial<FichePersonnelle> | undefined) => {
    if (!nom || !f) return
    if (f.naissance) parCle.set(`${nom}|naissance`, { nom, role, date: f.naissance, nature: 'naissance' })
    if (f.arrivee) parCle.set(`${nom}|arrivee`, { nom, role, date: f.arrivee, nature: 'arrivee' })
  }
  const p = reseau.personnes
  if (reseau.directeur.nom !== 'Direction du réseau') ajouter(reseau.directeur.nom, libelleRole('directeur'), { naissance: reseau.directeur.naissance, arrivee: reseau.directeur.arrivee, ...p.directeur })
  for (const c of reseau.equipe) ajouter(c.nom, 'Coach', p[cleFiche({ type: 'coach', cle: c.nom })])
  for (const r of reseau.rrs) ajouter(r.nom, libelleRole('rr'), p[cleFiche({ type: 'rr', cle: r.id })])
  for (const f of franchises(reseau)) ajouter(f.nom, libelleRole('franchise', f.integresSeulement), p[cleFiche({ type: 'franchise', cle: f.nom })])
  reseau.anniversaires = [...parCle.values()].filter((a) => /^\d{4}-\d{2}-\d{2}$/.test(a.date) && !nomsPartis.has(a.nom))
  return reseau
}

// ── Écritures (partagées avec l'ancienne app) ──

export class ErreurEnregistrement extends Error {}

// Les affectations (Coach du magasin, RR du Coach) changent au mois : à partir du 1er du mois choisi
const premierDuMois = (iso: string) => `${iso.slice(0, 7)}-01`
function moisSuivant(iso: string) {
  const [a, m] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10)
}

// Réaffecte un magasin à un Coach à partir du 1er du mois (même format que l'ancienne app)
// Un seul changement par mois : celui du même mois est remplacé
export async function reaffecter(magasin: string, coach: string, mois: string, note: string): Promise<void> {
  const date = premierDuMois(mois)
  const ancien = await supabase.from('reassigns').delete().eq('store', magasin).gte('date', date).lt('date', moisSuivant(date))
  if (ancien.error) throw new ErreurEnregistrement(ancien.error.message)
  const { error } = await supabase.from('reassigns').insert({ store: magasin, cs: coach, date, note, type: 'manual' })
  if (error) throw new ErreurEnregistrement(error.message)
}

// Met à jour quelques paramètres en conservant tous les autres réglages de l'ancienne app
// Changement de Coach d'un mois retiré de l'historique du magasin
export async function supprimerAffectation(magasin: string, mois: string) {
  const date = premierDuMois(mois)
  verifier(await supabase.from('reassigns').delete().eq('store', magasin).gte('date', date).lt('date', moisSuivant(date)))
}

export async function enregistrerParametres(changements: Record<string, number>): Promise<void> {
  const lu = await supabase.from('app_config').select('value').eq('key', 'params')
  if (lu.error) throw new ErreurEnregistrement(lu.error.message)
  const actuels = json<Record<string, unknown>>(lu.data?.[0]?.value, {})
  const value = JSON.stringify({ ...actuels, ...changements })
  const res = lu.data?.length
    ? await supabase.from('app_config').update({ value }).eq('key', 'params')
    : await supabase.from('app_config').insert({ key: 'params', value })
  if (res.error) throw new ErreurEnregistrement(res.error.message)
}

// Rituels d'animation et interlocuteurs des demandes (vague 4, 33A et 37A) : réglages du Directeur
export async function enregistrerRituels(rituels: Rituel[]) {
  const { existe } = await lireCle<unknown>('rituels', null)
  await ecrireCle('rituels', rituels, existe)
}
// Refonte vague 5 (48A, 50A) : temps forts de l'année et étapes du parcours d'intégration, réglés par le Directeur
export async function enregistrerTempsForts(liste: TempsFort[]) {
  const { existe } = await lireCle<unknown>('temps_forts', null)
  await ecrireCle('temps_forts', liste, existe)
}
export async function enregistrerParcours(etapes: EtapeParcours[]) {
  const { existe } = await lireCle<unknown>('parcours_integration', null)
  await ecrireCle('parcours_integration', etapes, existe)
}
// Étapes d'une ouverture ou d'une reprise (08/12/2026), réglées par le Directeur
export async function enregistrerModeleEtapes(genre: GenreParcours, etapes: EtapeModele[]) {
  const cle = genre === 'ouverture' ? 'parcours_ouverture' : 'parcours_reprise'
  const { existe } = await lireCle<unknown>(cle, null)
  await ecrireCle(cle, etapes, existe)
}
// Étape du parcours d'un magasin faite (faite : date) ou à refaire (null)
export function enregistrerEtapeIntegration(magasin: string, etape: string, faite: { faite: string; par: string } | null) {
  return enFile(async () => {
    const lu = await lireSuivi<Record<string, SuiviIntegration>>('integration_magasins', {})
    const { valeur } = lu
    const etapes = { ...(valeur[magasin]?.etapes ?? {}) }
    if (faite) etapes[etape] = faite
    else delete etapes[etape]
    if (Object.keys(etapes).length) valeur[magasin] = { etapes }
    else delete valeur[magasin]
    await ecrireSuivi('integration_magasins', valeur, lu)
  })
}

// Équipements d'un magasin (Joseph, 14/11/2026, 0046) : la liste entière du magasin est réécrite
export function enregistrerEquipements(magasin: string, liste: Equipement[]) {
  return enFile(async () => {
    const lu = await lireSuivi<Record<string, Equipement[]>>('equipements_magasins', {})
    const { valeur } = lu
    if (liste.length) valeur[magasin] = liste
    else delete valeur[magasin]
    await ecrireSuivi('equipements_magasins', valeur, lu)
  })
}
// Le franchisé tient les équipements de ses magasins par la fonction ecrire_equipements (0046, Joseph 14/11/2026)
export async function enregistrerEquipementsFranchise(magasin: string, liste: Equipement[]) {
  const { error } = await supabase.rpc('ecrire_equipements', { p_store: magasin, p_liste: liste })
  if (error) throw new ErreurEnregistrement(error.message)
}

// Plan d'action « Marché extérieur » d'un magasin (0048) : le plan entier du magasin est réécrit
export function enregistrerExterieur(magasin: string, plan: PlanExterieur) {
  return enFile(async () => {
    const lu = await lireSuivi<Record<string, PlanExterieur>>('exterieur_magasins', {})
    lu.valeur[magasin] = plan
    await ecrireSuivi('exterieur_magasins', lu.valeur, lu)
  })
}
// Le franchisé tient le plan de ses magasins par la fonction ecrire_exterieur (0048)
export async function enregistrerExterieurFranchise(magasin: string, plan: PlanExterieur) {
  const { error } = await supabase.rpc('ecrire_exterieur', { p_store: magasin, p_plan: plan })
  if (error) throw new ErreurEnregistrement(error.message)
}

export async function enregistrerInterlocuteurs(v: Record<string, string>) {
  const { existe } = await lireCle<unknown>('demandes_themes', null)
  await ecrireCle('demandes_themes', v, existe)
}

// ── Équipe : Directeur, Responsables Régionaux, Coachs ──

async function lireCle<T>(cle: string, defaut: T): Promise<{ valeur: T; existe: boolean }> {
  const lu = await supabase.from('app_config').select('value').eq('key', cle)
  if (lu.error) throw new ErreurEnregistrement(lu.error.message)
  return { valeur: json<T>(lu.data?.[0]?.value, defaut), existe: !!lu.data?.length }
}

async function ecrireCle(cle: string, valeur: unknown, existe: boolean) {
  const value = JSON.stringify(valeur)
  const res = existe
    ? await supabase.from('app_config').update({ value }).eq('key', cle)
    : await supabase.from('app_config').insert({ key: cle, value })
  if (res.error) throw new ErreurEnregistrement(res.error.message)
}

// Clé suivie (rangée par magasin) : même format qu'app_config, mais seules les lignes des magasins
// modifiés sont réécrites, et un Coach ou un RR ne lit que les siennes
interface LuSuivi<T> { valeur: T; existe: boolean; commun: string; lignes: Map<string, string> }
async function lireSuivi<T>(cle: CleSuivie, defaut: T): Promise<LuSuivi<T>> {
  if (suiviEnTable === null) {
    const essai = await supabase.from('suivi_magasins').select('store_name').limit(1)
    if (essai.error && !absente(essai.error.message)) throw new ErreurEnregistrement(essai.error.message)
    suiviEnTable = !essai.error
  }
  if (!suiviEnTable) return { ...(await lireCle<T>(cle, defaut)), commun: '', lignes: new Map() }
  const avecCommun = cle === 'deploiements' || cle === 'campagnes'
  const [commun, lu] = await Promise.all([
    avecCommun ? lireCle<unknown>(cle, {}) : Promise.resolve({ valeur: undefined, existe: false }),
    toutLire((compter) => supabase.from('suivi_magasins').select('store_name,valeur', compter ? COMPTER : undefined).eq('cle', rubriques[cle]).order('store_name')),
  ])
  if (lu.error) throw new ErreurEnregistrement(lu.error.message)
  const parMagasin = Object.fromEntries(lu.data.map((l) => [String(l.store_name), l.valeur]))
  const valeur = lu.data.length || avecCommun ? assembler(cle, commun.valeur, parMagasin) as T : defaut
  return { valeur, existe: commun.existe, commun: JSON.stringify(eclater(cle, commun.valeur).commun), lignes: new Map(lu.data.map((l) => [String(l.store_name), JSON.stringify(l.valeur)])) }
}

async function ecrireSuivi<T>(cle: CleSuivie, valeur: T, lu: LuSuivi<T>) {
  if (!suiviEnTable) return ecrireCle(cle, valeur, lu.existe)
  const { commun, parMagasin } = eclater(cle, valeur)
  if (commun !== undefined && JSON.stringify(commun) !== lu.commun) await ecrireCle(cle, commun, lu.existe)
  const rubrique = rubriques[cle]
  const changes = Object.entries(parMagasin).filter(([m, v]) => lu.lignes.get(m) !== JSON.stringify(v))
    .map(([m, v]) => ({ store_name: m, cle: rubrique, valeur: v, maj_le: new Date().toISOString() }))
  const retires = [...lu.lignes.keys()].filter((m) => !(m in parMagasin))
  for (let i = 0; i < changes.length; i += 500) verifier(await supabase.from('suivi_magasins').upsert(changes.slice(i, i + 500), { onConflict: 'store_name,cle' }))
  for (let i = 0; i < retires.length; i += 100) verifier(await supabase.from('suivi_magasins').delete().eq('cle', rubrique).in('store_name', retires.slice(i, i + 100)))
}

// Relit drs_data, applique la modification et réécrit tout (les champs inconnus de la nouvelle app sont conservés)
async function modifierConfigRR(changer: (c: ConfigRRComplete) => void) {
  const { valeur, existe } = await lireCle<ConfigRRComplete>('drs_data', {})
  changer(valeur)
  await ecrireCle('drs_data', valeur, existe)
}

type RRComplet = { id: string; name: string; tel?: string; email?: string; color?: string; role?: string; [k: string]: unknown }
type ConfigRRComplete = { drs?: RRComplet[]; cs_dr?: Record<string, string>; dr_assigns?: { cs: string; dr: string; date: string; saisi?: string }[]; directeur?: Record<string, unknown>; [k: string]: unknown }

export interface FicheDirecteur { nom: string; titre: string; telephone: string; email: string; naissance: string; arrivee: string }
export async function enregistrerDirecteur(d: FicheDirecteur) {
  await modifierConfigRR((c) => { c.directeur = { ...(c.directeur ?? {}), name: d.nom, titre: d.titre, tel: d.telephone, email: d.email, birth: d.naissance || null, entry: d.arrivee || null } })
}

export interface FicheRR { id?: string; nom: string; telephone: string; email: string; couleur: string; integres: boolean; naissance: string; arrivee: string }
export async function enregistrerRR(r: FicheRR): Promise<string> {
  const id = r.id ?? `dr_${Date.now()}`
  await modifierConfigRR((c) => {
    c.drs = c.drs ?? []
    const champs = { name: r.nom, tel: r.telephone, email: r.email, color: r.couleur, role: r.integres ? 'integres' : 'rr', birth: r.naissance || null, entry: r.arrivee || null }
    const ex = c.drs.find((x) => x.id === id)
    if (ex) Object.assign(ex, champs)
    else c.drs.push({ id, lon: null, lat: null, ...champs })
  })
  return id
}

export async function supprimerRR(id: string) {
  await modifierConfigRR((c) => {
    c.drs = (c.drs ?? []).filter((x) => x.id !== id)
    for (const cs of Object.keys(c.cs_dr ?? {})) if (c.cs_dr![cs] === id) delete c.cs_dr![cs]
  })
  await supprimerFichePersonne({ type: 'rr', cle: id })
}

// Rattache un Coach à un RR à partir du 1er du mois (historique conservé, comme dans l'ancienne app)
export async function rattacherCoach(coach: string, rrId: string, mois: string) {
  const date = premierDuMois(mois)
  await modifierConfigRR((c) => {
    // Historique conservé ; un seul changement par mois : celui du même mois est remplacé
    c.dr_assigns = [...(c.dr_assigns ?? []).filter((a) => !(a.cs === coach && a.date?.slice(0, 7) === date.slice(0, 7))), { cs: coach, dr: rrId, date, saisi: new Date().toISOString() }]
    // Rattachement « actuel » lu par l'ancienne app : seulement si le changement a déjà pris effet
    if (date <= new Date().toISOString().slice(0, 10)) c.cs_dr = { ...(c.cs_dr ?? {}), [coach]: rrId }
  })
}

export async function supprimerRattachement(coach: string, mois: string) {
  await modifierConfigRR((c) => { c.dr_assigns = (c.dr_assigns ?? []).filter((a) => !(a.cs === coach && a.date?.slice(0, 7) === mois.slice(0, 7))) })
}

export interface FicheCoach { nom: string; telephone: string; email: string; ville: string; fictif: boolean; arrivee: string }
export async function enregistrerCoach(f: FicheCoach) {
  const ligne = { cs_name: f.nom, tel: f.telephone, email: f.email, ville: f.ville, fictif: f.fictif }
  // Ville changée : l'ancienne position n'est plus valable, la carte se replace sur la nouvelle ville
  const autreVille = (v: unknown) => (typeof v === 'string' ? v : '').trim() !== f.ville.trim()
  const sansPosition = { lat: null, lon: null }
  const ex = await supabase.from('cs_overrides').select('cs_name,ville').eq('cs_name', f.nom)
  if (ex.error) throw new ErreurEnregistrement(ex.error.message)
  const res = ex.data?.length
    ? await supabase.from('cs_overrides').update(autreVille(ex.data[0].ville) ? { ...ligne, ...sansPosition } : ligne).eq('cs_name', f.nom)
    : await supabase.from('cs_overrides').insert(ligne)
  if (res.error) throw new ErreurEnregistrement(res.error.message)
  // Date d'arrivée : table des recrues de l'ancienne app
  const rec = await supabase.from('recruits').select('id,ville').eq('name', f.nom)
  if (rec.error) throw new ErreurEnregistrement(rec.error.message)
  if (rec.data?.length) {
    const r = await supabase.from('recruits').update({ start: f.arrivee || null, ville: f.ville, ...(autreVille(rec.data[0].ville) ? sansPosition : {}) }).eq('name', f.nom)
    if (r.error) throw new ErreurEnregistrement(r.error.message)
  } else if (f.arrivee) {
    const r = await supabase.from('recruits').insert({ name: f.nom, start: f.arrivee, ville: f.ville, color: '#4caf50' })
    if (r.error) throw new ErreurEnregistrement(r.error.message)
  }
  // Un Coach recréé ne doit plus être masqué
  const del = await lireCle<string[]>('cs_deletes', [])
  if (del.valeur.includes(f.nom)) await ecrireCle('cs_deletes', del.valeur.filter((n) => n !== f.nom), del.existe)
}

// Supprime la fiche du Coach ; l'historique des magasins est conservé
export async function supprimerCoach(nom: string) {
  for (const table of ['cs_overrides', 'recruits'] as const) {
    const colonne = table === 'cs_overrides' ? 'cs_name' : 'name'
    const r = await supabase.from(table).delete().eq(colonne, nom)
    if (r.error) throw new ErreurEnregistrement(r.error.message)
  }
  const del = await lireCle<string[]>('cs_deletes', [])
  if (!del.valeur.includes(nom)) await ecrireCle('cs_deletes', [...del.valeur, nom], del.existe)
  await supprimerFichePersonne({ type: 'coach', cle: nom })
}

// ── Renommages : le nom sert de lien entre les tables, on le change partout ──

async function renommerColonne(table: string, colonne: string, ancien: string, nouveau: string) {
  const r = await supabase.from(table).update({ [colonne]: nouveau }).eq(colonne, ancien)
  // Une table absente (fonction pas encore utilisée) n'empêche pas le renommage
  if (r.error && !/does not exist|schema cache/i.test(r.error.message)) throw new ErreurEnregistrement(r.error.message)
}

export async function renommerCoach(ancien: string, nouveau: string) {
  await renommerColonne('reassigns', 'cs', ancien, nouveau)
  await renommerColonne('cs_overrides', 'cs_name', ancien, nouveau)
  await renommerColonne('recruits', 'name', ancien, nouveau)
  await renommerColonne('leaves', 'person', ancien, nouveau)
  await renommerVisiteur(ancien, nouveau)
  await modifierConfigRR((c) => {
    c.dr_assigns?.forEach((a) => { if (a.cs === ancien) a.cs = nouveau })
    if (c.cs_dr?.[ancien]) { c.cs_dr[nouveau] = c.cs_dr[ancien]; delete c.cs_dr[ancien] }
  })
  // L'ancien nom peut exister dans le fichier de base de l'ancienne app : on le masque
  const del = await lireCle<string[]>('cs_deletes', [])
  await ecrireCle('cs_deletes', [...del.valeur.filter((n) => n !== nouveau && n !== ancien), ancien], del.existe)
  await deplacerFichePersonne({ type: 'coach', cle: ancien }, { type: 'coach', cle: nouveau })
  await renommerAccesCoach(ancien, nouveau).catch(() => undefined)
}

// Une visite peut avoir plusieurs participants : le nom est remplacé dans chaque liste
export async function renommerVisiteur(ancien: string, nouveau: string) {
  await renommerColonne('visits', 'visitor', ancien, nouveau)
  const lu = await supabase.from('visits').select('id,visitor').like('visitor', `%${ancien}%`)
  if (lu.error) return
  for (const v of (lu.data ?? []) as { id: number; visitor: string | null }[]) {
    const noms = lireVisiteurs(v.visitor ?? '')
    if (noms.length < 2 || !noms.includes(ancien)) continue
    const visitor = noms.map((n) => (n === ancien ? nouveau : n)).filter((n, i, t) => t.indexOf(n) === i).join(SEPARATEUR_VISITEURS)
    verifier(await supabase.from('visits').update({ visitor }).eq('id', v.id))
  }
}

// ── Départ d'un collaborateur et reprise par un remplaçant (Joseph, 18/11/2026) ──
// Le départ est daté dans la fiche ; magasins (au mois), Coachs du Responsable Régional (au mois), visites prévues
// et tâches en cours passent au remplaçant. Ce qui est passé (visites faites, historique des affectations) ne bouge pas.
export interface Reprise {
  personne: RefPersonne; nom: string; depart: string
  remplacant: string // nom du Coach ou du Responsable Régional qui reprend ; vide : personne pour l'instant
  mois: string // mois de reprise des magasins et des Coachs
  magasins: string[] // magasins à confier au remplaçant (Coach : suivis ; RR : suivis en direct)
  coachs: string[] // Coachs à rattacher au remplaçant (Responsable Régional)
  rrRemplacant?: string // identifiant du Responsable Régional qui reprend
  visites: { id: number; visiteurs: string[] }[] // visites prévues où il figure
  taches: ({ libre: string; magasin: string } | { visite: number; plan: ActionPlan[] })[] // tâches en cours qu'il porte
}
const remplacerNom = (noms: string[], ancien: string, nouveau: string) => noms.map((n) => (n === ancien ? nouveau : n)).filter((n, i, t) => !!n && t.indexOf(n) === i)
export const remplacerPorteur = (porteur: string, ancien: string, nouveau: string) => remplacerNom(String(porteur ?? '').split(',').map((n) => n.trim()), ancien, nouveau).join(', ')

export async function organiserDepart(reseau: Reseau, r: Reprise) {
  await enregistrerFichePersonne(r.personne, { ...fichePersonne(reseau, r.personne), depart: r.depart })
  if (!r.remplacant) return
  for (const m of r.magasins) {
    if (r.personne.type === 'coach') await reaffecter(m, r.remplacant, r.mois, `Reprise après le départ de ${r.nom}`)
    else if (r.rrRemplacant) verifier(await supabase.from('store_overrides').update({ rr: r.rrRemplacant }).eq('store_name', m))
  }
  if (r.rrRemplacant) for (const c of r.coachs) await rattacherCoach(c, r.rrRemplacant, r.mois)
  for (const v of r.visites) verifier(await supabase.from('visits').update({ visitor: remplacerNom(v.visiteurs, r.nom, r.remplacant).join(SEPARATEUR_VISITEURS) || null }).eq('id', v.id))
  const libres = r.taches.flatMap((t) => ('libre' in t ? [t] : []))
  if (libres.length) await modifierActionsLibres((t) => {
    for (const x of libres) for (const a of t[x.magasin] ?? []) if (a.id === x.libre) a.porteur = remplacerPorteur(a.porteur, r.nom, r.remplacant)
  })
  for (const t of r.taches) if ('visite' in t) await modifierPlanVisite(t.visite, t.plan.map((a) => (a.faite ? a : { ...a, porteur: remplacerPorteur(a.porteur, r.nom, r.remplacant) })))
}

// ── Fiches personnelles (Directeur, Responsables Régionaux, Coachs, franchisés) ──

// Seules les fiches modifiées sont réécrites dans la table ; sans la table (0015 pas encore passée), toute la clé d'app_config
function modifierFiches(changer: (f: Record<string, Partial<FichePersonnelle>>) => void) {
  return enFile(async () => {
    if (fichesEnTable === null) {
      const essai = await supabase.from('fiches_personnes').select('cle').limit(1)
      if (essai.error && !absente(essai.error.message)) throw new ErreurEnregistrement(essai.error.message)
      fichesEnTable = !essai.error
    }
    if (!fichesEnTable) {
      const { valeur, existe } = await lireCle<Record<string, Partial<FichePersonnelle>>>('fiches_personnes', {})
      changer(valeur)
      return ecrireCle('fiches_personnes', valeur, existe)
    }
    const lu = await toutLire((compter) => supabase.from('fiches_personnes').select('cle,fiche', compter ? COMPTER : undefined).order('cle'))
    if (lu.error) throw new ErreurEnregistrement(lu.error.message)
    const avant = new Map(lu.data.map((l) => [String(l.cle), JSON.stringify(l.fiche)]))
    const valeur = Object.fromEntries(lu.data.map((l) => [String(l.cle), l.fiche as Partial<FichePersonnelle>]))
    changer(valeur)
    const changes = Object.entries(valeur).filter(([k, f]) => avant.get(k) !== JSON.stringify(f)).map(([cle, fiche]) => ({ cle, fiche, maj_le: new Date().toISOString() }))
    const retirees = [...avant.keys()].filter((k) => !(k in valeur))
    if (changes.length) verifier(await supabase.from('fiches_personnes').upsert(changes, { onConflict: 'cle' }))
    if (retirees.length) verifier(await supabase.from('fiches_personnes').delete().in('cle', retirees))
  })
}

export function enregistrerFichePersonne(r: RefPersonne, f: FichePersonnelle) {
  const propre = Object.fromEntries(Object.keys(ficheVide()).map((k) => [k, String(f[k as keyof FichePersonnelle] ?? '').trim()])) as unknown as FichePersonnelle
  return modifierFiches((v) => { v[cleFiche(r)] = propre })
}
export function supprimerFichePersonne(r: RefPersonne) {
  return modifierFiches((v) => { delete v[cleFiche(r)] })
}
function deplacerFichePersonne(de: RefPersonne, vers: RefPersonne) {
  return modifierFiches((v) => {
    const a = cleFiche(de), b = cleFiche(vers)
    if (a !== b && v[a]) { v[b] = v[a]; delete v[a] }
  })
}

// Franchisé : son nom est inscrit sur chacun de ses magasins (colonne resp, partagée avec l'ancienne app)
async function surchargerMagasin(magasin: string, champs: Record<string, unknown>) {
  const ex = await supabase.from('store_overrides').select('store_name').eq('store_name', magasin)
  if (ex.error) throw new ErreurEnregistrement(ex.error.message)
  const l = { ...champs, updated_at: new Date().toISOString() }
  verifier(ex.data?.length
    ? await supabase.from('store_overrides').update(l).eq('store_name', magasin)
    : await supabase.from('store_overrides').insert({ store_name: magasin, ...l }))
}

// Situations datées du magasin (Directeur seul, règles de store_overrides) : la liste entière est réécrite.
// Base sans la colonne (0033 pas passée) : « base » pour un message qui le dit sans erreur technique
export async function enregistrerSituations(magasin: string, situations: Situation[]): Promise<'ok' | 'base' | 'echec'> {
  try {
    await surchargerMagasin(magasin, { situations })
    return 'ok'
  } catch (e) {
    return e instanceof ErreurEnregistrement && /situations|column/i.test(e.message) ? 'base' : 'echec'
  }
}

// Actions hors visite : relues puis réécrites (une liste par magasin)
function modifierActionsLibres(changer: (t: Record<string, ActionLibre[]>) => void) {
  return enFile(async () => {
    const lu = await lireSuivi<unknown>('actions', {})
    const { valeur } = lu
    const t = normaliserActionsLibres(valeur)
    changer(t)
    for (const k of Object.keys(t)) if (!t[k].length) delete t[k]
    await ecrireSuivi('actions', t, lu)
  })
}
// Tâches hors visite de tous les magasins lisibles par le compte (budget : tâches nées d'une alerte)
export async function lireActionsLibres(): Promise<Record<string, ActionLibre[]>> {
  return normaliserActionsLibres((await lireSuivi<unknown>('actions', {})).valeur)
}
// Renvoie l'identifiant de la tâche (créé pour une nouvelle)
export async function enregistrerActionLibre(magasin: string, a: Omit<ActionLibre, 'id'> & { id?: string }): Promise<string> {
  const id = a.id || `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
  await modifierActionsLibres((t) => {
    const l = t[magasin] ?? (t[magasin] = [])
    const i = a.id ? l.findIndex((x) => x.id === a.id) : -1
    const propre: ActionLibre = { ...a, id }
    if (!propre.faite) { delete propre.faite; delete propre.faitePar }
    if (i >= 0) l[i] = propre
    else l.push(propre)
  })
  return id
}
export function supprimerActionLibre(magasin: string, id: string) {
  return modifierActionsLibres((t) => { t[magasin] = (t[magasin] ?? []).filter((x) => x.id !== id) })
}

// Associés d'un magasin : la liste est réécrite ; le premier associé en place d'un franchisé est inscrit sur le magasin
function modifierAssocies(changer: (a: Associes) => void) {
  return enFile(async () => {
    const lu = await lireSuivi<unknown>('associes', {})
    const { valeur } = lu
    const a = normaliserAssocies(valeur)
    changer(a)
    for (const k of Object.keys(a)) if (!a[k].length) delete a[k]
    await ecrireSuivi('associes', a, lu)
  })
}

// Liste relue au moment d'écrire (un import peut enchaîner plusieurs changements sur le même magasin)
export async function modifierAssociesMagasin(reseau: Reseau, magasin: string, changer: (l: Associe[]) => Associe[]) {
  const m = reseau.magasins.find((x) => x.nom === magasin)
  let liste: Associe[] = []
  await modifierAssocies((a) => {
    const base = a[magasin] ?? []
    const implicite = m?.franchise && m.responsable && !/recrutement/i.test(m.responsable.nom) && !base.some((x) => x.nom === m.responsable!.nom)
      ? [{ id: 'resp', nom: m.responsable.nom, entree: '', sortie: '', mandats: [] }] : []
    liste = changer([...implicite, ...base]).map((x, i) => ({ ...x, id: x.id === 'resp' || !x.id ? `as_${Date.now().toString(36)}_${i}${Math.random().toString(36).slice(2, 5)}` : x.id }))
    a[magasin] = liste
  })
  if (!m?.franchise) return
  const principal = liste.find((x) => !x.sortie || x.sortie > reseau.jour)?.nom ?? ''
  if (principal === (m.responsable?.nom ?? '') || (!principal && m.responsableARecruter)) return
  const fiche = principal ? reseau.personnes[cleFiche({ type: 'franchise', cle: principal })] ?? {} : {}
  await surchargerMagasin(magasin, { resp: principal, tel_resp: String(fiche.telephone ?? ''), email_resp: String(fiche.email ?? '') })
}
export const enregistrerAssocies = (reseau: Reseau, magasin: string, liste: Associe[]) => modifierAssociesMagasin(reseau, magasin, () => liste)

// Franchisé : inscrit sur un magasin sans franchisé, ou ajouté à ses associés ; sur un intégré, il devient le responsable
export async function enregistrerFranchise(nom: string, ancien: string | null, magasins: string[], anciensMagasins: string[], f: FichePersonnelle, reseau: Reseau) {
  const parNom = new Map(reseau.magasins.map((m) => [m.nom, m]))
  const coord = { tel_resp: f.telephone.trim(), email_resp: f.email.trim() }
  const assoc = normaliserAssocies((await lireSuivi<unknown>('associes', {})).valeur)
  for (const n of anciensMagasins.filter((x) => !magasins.includes(x))) {
    const m = parNom.get(n)
    const autres = (m ? associesEnPlace({ ...reseau, associes: assoc }, m) : []).filter((a) => a.nom !== ancien)
    // Une chaîne vide (et non null) efface bien la valeur venue du fichier de base de l'ancienne app
    if (!m || m.responsable?.nom === ancien) await surchargerMagasin(n, { resp: autres[0]?.nom ?? '', tel_resp: '', email_resp: '' })
  }
  for (const n of magasins) {
    const m = parNom.get(n)
    const resp = m?.responsable?.nom ?? ''
    const ajoute = m?.franchise && resp && resp !== ancien && resp !== nom
    if (!ajoute) await surchargerMagasin(n, { resp: nom, ...coord })
  }
  await modifierAssocies((a) => {
    for (const n of anciensMagasins.filter((x) => !magasins.includes(x))) a[n] = (a[n] ?? []).filter((x) => x.nom !== ancien)
    for (const l of Object.values(a)) for (const x of l) if (ancien && x.nom === ancien) x.nom = nom
    for (const n of magasins) {
      const m = parNom.get(n)
      const resp = m?.responsable?.nom ?? ''
      if (!m?.franchise || !resp || resp === ancien || resp === nom) continue
      const l = (a[n] ??= [])
      if (!l.some((x) => x.nom === resp)) l.unshift({ id: `as_${Date.now().toString(36)}_r`, nom: resp, entree: '', sortie: '', mandats: [] })
      if (!l.some((x) => x.nom === nom)) l.push({ id: `as_${Date.now().toString(36)}_${l.length}`, nom, entree: '', sortie: '', mandats: [] })
    }
  })
  if (ancien && ancien !== nom) await deplacerFichePersonne({ type: 'franchise', cle: ancien }, { type: 'franchise', cle: nom })
  await enregistrerFichePersonne({ type: 'franchise', cle: nom }, f)
  if (ancien && ancien !== nom) await renommerAcces(ancien, nom, magasins).catch(() => undefined)
}

export async function supprimerFranchise(nom: string, magasins: string[], reseau: Reseau) {
  for (const n of magasins) {
    const m = reseau.magasins.find((x) => x.nom === n)
    if (m && m.responsable?.nom !== nom) continue
    const suivant = m ? associesEnPlace(reseau, m).find((a) => a.nom !== nom)?.nom ?? '' : ''
    await surchargerMagasin(n, { resp: suivant, tel_resp: '', email_resp: '' })
  }
  await modifierAssocies((a) => { for (const k of Object.keys(a)) a[k] = a[k].filter((x) => x.nom !== nom) })
  await supprimerFichePersonne({ type: 'franchise', cle: nom })
  await supprimerComptesDe(nom).catch(() => undefined)
}

// ── Magasins ──

export interface FicheMagasin {
  nom: string; code: string; departement: string; ouverture: string; franchise: boolean
  telephone: string; email: string; adresse: string; codePostal: string; ville: string; pays: string
  responsable: string; telResponsable: string; emailResponsable: string // coordonnées reprises de la fiche du franchisé
  rrDirect: string
  topographie: Topographie | ''
  figure: Figure | ''
  exploitation?: Exploitation // absente : les valeurs en base restent intactes
}

function ligneSurcharge(f: FicheMagasin) {
  const v = (x: string) => x.trim() || null
  return {
    store_name: f.nom, open_date: v(f.ouverture), dept: v(f.departement), tel: v(f.telephone), email_mag: v(f.email),
    // Adjoint et plateforme logistique ne sont plus affichés : leurs valeurs en base restent intactes
    resp: f.responsable.trim(), tel_resp: f.telResponsable.trim(), email_resp: f.emailResponsable.trim(),
    addr: v(f.adresse), code: v(f.code), updated_at: new Date().toISOString(),
    cp: v(f.codePostal), ville: v(f.ville), franchise: f.franchise, rr: v(f.rrDirect), pays: v(f.pays),
    topographie: f.topographie || null, figure: f.figure || null,
    ...(f.exploitation ? colonnesExploitation(f.exploitation) : {}),
  }
}

type MagasinStocke = Record<string, unknown> & { n: string }

export async function enregistrerMagasin(f: FicheMagasin, ancienNom: string | null) {
  const adds = await lireCle<MagasinStocke[]>('store_adds', [])
  if (ancienNom === null) {
    // Création : le magasin rejoint la liste partagée avec l'ancienne app, avec le code suivant s'il n'en a pas
    if (!f.code.trim()) f = { ...f, code: prochainCode(adds.valeur.map((x) => String(x.code ?? ''))) }
    adds.valeur.push({ n: f.nom, open: f.ouverture || '2027-01-01', dept: f.departement, franchise: f.franchise, ville: f.ville, cp: f.codePostal, addr: f.adresse, code: f.code })
    await ecrireCle('store_adds', adds.valeur, adds.existe)
  } else if (ancienNom !== f.nom) {
    const m = adds.valeur.find((x) => x.n === ancienNom)
    if (m) { m.n = f.nom; await ecrireCle('store_adds', adds.valeur, adds.existe) }
    await renommerColonne('store_overrides', 'store_name', ancienNom, f.nom)
    await renommerColonne('reassigns', 'store', ancienNom, f.nom)
    await renommerColonne('visits', 'store', ancienNom, f.nom)
    // Fil de messages (fonction absente : messagerie pas encore activée)
    await supabase.rpc('renommer_magasin_messages', { p_ancien: ancienNom, p_nouveau: f.nom }).then(() => undefined, () => undefined)
    await renommerColonne('store_finance', 'store_name', ancienNom, f.nom)
    const bp = await lireCle<BonnePratique[]>('bonnes_pratiques', [])
    if (bp.valeur.some((p) => p.magasin === ancienNom || p.reprises?.includes(ancienNom))) {
      await ecrireCle('bonnes_pratiques', bp.valeur.map((p) => ({ ...p, magasin: p.magasin === ancienNom ? f.nom : p.magasin, reprises: (p.reprises ?? []).map((r) => (r === ancienNom ? f.nom : r)) })), bp.existe)
    }
    const cp = await lireSuivi<Campagnes>('campagnes', { liste: [], constats: {} })
    const constats = Object.values(cp.valeur.constats ?? {})
    if (constats.some((k) => ancienNom in k) || (cp.valeur.liste ?? []).some((c) => c.magasins?.includes(ancienNom))) {
      for (const k of constats) if (ancienNom in k) { k[f.nom] = k[ancienNom]; delete k[ancienNom] }
      for (const c of cp.valeur.liste ?? []) c.magasins = (c.magasins ?? []).map((n) => (n === ancienNom ? f.nom : n))
      await ecrireSuivi('campagnes', cp.valeur, cp)
    }
    const regions = await supabase.from('campagnes_regions').select('id,valeur')
    for (const l of regions.error ? [] : regions.data ?? []) {
      const v = l.valeur as Campagne | null
      if (v?.magasins?.includes(ancienNom)) verifier(await supabase.from('campagnes_regions').update({ valeur: { ...v, magasins: v.magasins.map((n) => (n === ancienNom ? f.nom : n)) } }).eq('id', l.id))
    }
    for (const cleConfig of ['sante_parc', 'deploiements', 'notes_magasins', 'audits', 'associes', 'actions', 'preparations_visites', 'ouvertures_magasins', 'concurrents_magasins', 'mots_franchise', 'objectifs_magasins', 'plans_magasins', 'integration_magasins', 'equipements_magasins', 'operations_magasins', 'exterieur_magasins'] as const) {
      const lu = await lireSuivi<Record<string, unknown>>(cleConfig, {})
      const cibles = (cleConfig === 'deploiements' ? [lu.valeur.valeurs, lu.valeur.journal] : [lu.valeur]) as (Record<string, unknown> | undefined)[]
      let change = false
      for (const cible of cibles) if (cible && ancienNom in cible) { cible[f.nom] = cible[ancienNom]; delete cible[ancienNom]; change = true }
      if (change) await ecrireSuivi(cleConfig, lu.valeur, lu)
    }
  }
  const ligne = ligneSurcharge(f)
  const ex = await supabase.from('store_overrides').select('store_name').eq('store_name', f.nom)
  if (ex.error) throw new ErreurEnregistrement(ex.error.message)
  const ecrire = (l: Record<string, unknown>) => ex.data?.length
    ? supabase.from('store_overrides').update(l).eq('store_name', f.nom)
    : supabase.from('store_overrides').insert(l)
  let res = await ecrire(ligne)
  if (res.error && f.exploitation) {
    // Base sans les colonnes d'exploitation (migration 0037 pas encore passée) : le reste de la fiche est enregistré
    const sansExploitation = { ...ligne } as Record<string, unknown>
    for (const c of COLONNES_EXPLOITATION) delete sansExploitation[c]
    res = await ecrire(sansExploitation as typeof ligne)
  }
  if (res.error) {
    // Base sans la figure du blason (migration 0032 pas encore passée) : la forme et le reste de la fiche sont enregistrés
    const { figure: _fg, ...sansFigure } = ligne
    res = await ecrire(sansFigure)
  }
  if (res.error) {
    // Base sans la colonne du blason (migration 0031 pas encore passée) : le reste de la fiche est enregistré
    const { topographie: _t, figure: _fg, ...sansBlason } = ligne
    res = await ecrire(sansBlason)
  }
  if (res.error) {
    // Base plus ancienne sans les colonnes d'adresse détaillée : on enregistre l'essentiel, comme l'ancienne app
    const { cp: _cp, ville: _v, franchise: _f, rr: _r, pays: _p, topographie: _t2, figure: _fg2, ...essentiel } = ligne
    res = await ecrire(essentiel)
  }
  if (res.error) throw new ErreurEnregistrement(res.error.message)
}

// Code magasin sur 3 chiffres (Joseph, 24/10/2026) : clé des imports et exports à la place du nom.
// Jamais réutilisé : le suivant prend le plus grand code numérique connu + 1
export const formatCode = (n: number) => String(n).padStart(3, '0')
export function prochainCode(codes: string[]) {
  const max = Math.max(0, ...codes.filter((c) => /^\d+$/.test(c)).map(Number))
  return formatCode(max + 1)
}

// Magasins sans code (noms à jour, dans l'ordre d'attribution voulu) : codes suivants, écrits dans la liste des magasins.
// Relue juste avant l'écriture : un code posé entre-temps par un autre appareil est gardé. Renvoie le nombre de codes posés
export async function attribuerCodes(manquants: string[], codesPris: string[]): Promise<number> {
  if (!manquants.length) return 0
  return enFile(async () => {
    const adds = await lireCle<MagasinStocke[]>('store_adds', [])
    const renommages = (await lireCle<Record<string, string>>('store_renames', {})).valeur
    const nomActuel = (n: string) => renommages[n] || n
    const codes = [...codesPris, ...adds.valeur.map((x) => String(x.code ?? ''))]
    let n = 0
    for (const nom of manquants) {
      const m = adds.valeur.find((x) => nomActuel(x.n) === nom || x.n === nom)
      if (!m || String(m.code ?? '').trim()) continue
      m.code = prochainCode(codes)
      codes.push(String(m.code))
      n++
    }
    if (n) await ecrireCle('store_adds', adds.valeur, adds.existe)
    return n
  })
}

export async function supprimerMagasin(nom: string) {
  const adds = await lireCle<MagasinStocke[]>('store_adds', [])
  if (adds.valeur.some((x) => x.n === nom)) await ecrireCle('store_adds', adds.valeur.filter((x) => x.n !== nom), adds.existe)
  const del = await lireCle<string[]>('store_deletes', [])
  if (!del.valeur.includes(nom)) await ecrireCle('store_deletes', [...del.valeur, nom], del.existe)
  for (const [table, colonne] of [['store_overrides', 'store_name'], ['reassigns', 'store']] as const) {
    const r = await supabase.from(table).delete().eq(colonne, nom)
    if (r.error) throw new ErreurEnregistrement(r.error.message)
  }
}

// ── Visites, événements ──

function verifier(r: { error: { message: string } | null }) { if (r.error) throw new ErreurEnregistrement(r.error.message) }

// Renvoie les identifiants des visites enregistrées
export async function enregistrerVisites(base: Omit<Visite, 'magasin' | 'id'>, magasins: string[], id: number | null): Promise<number[]> {
  const ligne = (magasin: string) => ({
    group_id: base.groupe || null, store: magasin, visit_date: base.date, type: base.type, visitor: base.visiteurs.join(SEPARATEUR_VISITEURS) || null,
    signed_required: base.signatureRequise, signed_url: base.lienSigne || null, signed_date: base.dateSignature || null,
    docs: [...base.documents.filter((d) => d.url.trim()), ...(base.photos ?? []).map((p) => ({ label: 'Photo', url: '', chemin: p.chemin, taille: p.taille }))], notes: base.notes || null,
    sections: base.parties.some((x) => x.trim()) ? base.parties.map((x) => x.trim()) : null, action_plan: base.plan.filter((a) => a.action.trim()).map((a, i) => ({ ...a, id: a.id || `a_${Date.now().toString(36)}_${i}` })),
    prevue: !!base.prevue,
  })
  return avecPrevue(async (sans) => {
    const l = (m: string) => { const x: Record<string, unknown> = ligne(m); if (sans) delete x.prevue; return x }
    if (id !== null) { const r = await supabase.from('visits').update(l(magasins[0])).eq('id', id); return { error: r.error, ids: [id] } }
    const r = await supabase.from('visits').insert(magasins.map(l)).select('id')
    return { error: r.error, ids: ((r.data ?? []) as { id: unknown }[]).map((x) => Number(x.id)).filter(Boolean) }
  })
}
// Base pas encore passée en 0017 : la colonne prevue manque, la visite s'enregistre sans elle
async function avecPrevue(f: (sans: boolean) => Promise<{ error: { message: string } | null; ids: number[] }>): Promise<number[]> {
  let r = await f(false)
  if (r.error && /prevue/.test(r.error.message)) r = await f(true)
  verifier(r)
  return r.ids
}
// Visite planifiée confirmée faite, sans compte rendu
export async function marquerVisiteFaite(id: number) { verifier(await supabase.from('visits').update({ prevue: false }).eq('id', id)) }
// Import d'un classeur de suivi : visites terrain par paquets, puis notes d'audit rangées à la date choisie
export async function importerVisites(visites: { magasin: string; date: string; visiteurs: string[]; notes: string; type?: string }[], audits: { magasin: string; type: string; score: number; date?: string }[], dateAudits: string) {
  const lignes = visites.map((v) => ({
    group_id: null, store: v.magasin, visit_date: v.date, type: v.type ?? 'terrain', visitor: v.visiteurs.join(SEPARATEUR_VISITEURS) || null,
    signed_required: false, signed_url: null, signed_date: null, docs: [], notes: v.notes || null, sections: null, action_plan: [],
  }))
  for (let i = 0; i < lignes.length; i += 200) verifier(await supabase.from('visits').insert(lignes.slice(i, i + 200)))
  if (!audits.length) return
  await enFile(async () => {
    const lu = await lireSuivi<Audits>('audits', {})
    const { valeur } = lu
    for (const a of audits) {
      const date = a.date ?? dateAudits
      const liste = (valeur[a.magasin] ?? []).filter((x) => !(x.date === date && x.type === a.type))
      valeur[a.magasin] = [...liste, { date, type: a.type, conforme: null, score: a.score }].sort((x, y) => x.date.localeCompare(y.date))
    }
    await ecrireSuivi('audits', valeur, lu)
  })
}
// Actions marquées faites (date) ou remises en cours ('') : celles d'un plan sont relues puis réécrites visite par visite,
// celles ajoutées hors visite (libre = id) dans la clé actions
// par : nom de la personne qui coche l'action faite
export async function marquerActions(lot: ({ visite: number; index: number; faite: string } | { libre: string; magasin: string; faite: string })[], par = '') {
  const marquer = (a: ActionPlan, faite: string) => {
    if (faite) { a.faite = faite; if (par) a.faitePar = par; else delete a.faitePar }
    else { delete a.faite; delete a.faitePar }
  }
  const libres = lot.filter((l) => 'libre' in l)
  if (libres.length) {
    await modifierActionsLibres((t) => {
      for (const l of libres) {
        const a = t[l.magasin]?.find((x) => x.id === l.libre)
        if (a) marquer(a, l.faite)
      }
    })
  }
  const plans = lot.filter((l) => 'visite' in l)
  for (const id of [...new Set(plans.map((l) => l.visite))]) {
    const lu = await supabase.from('visits').select('id,action_plan').eq('id', id)
    if (lu.error) throw new ErreurEnregistrement(lu.error.message)
    const plan = normaliserPlan(lu.data?.[0]?.action_plan)
    for (const l of plans.filter((x) => x.visite === id)) {
      const a = plan[l.index]
      if (a) marquer(a, l.faite)
    }
    verifier(await supabase.from('visits').update({ action_plan: plan }).eq('id', id))
  }
}
// Statut d'une tâche (vague 4, 32A) : '' = à faire, en cours, ou bloquée avec sa raison ; « faite » reste à part
export type CibleTache = { visite: number; index: number } | { libre: string; magasin: string }
export async function changerStatutTache(cible: CibleTache, statut: '' | StatutTache, raison = '') {
  const poser = (a: ActionPlan) => {
    if (statut) a.statut = statut; else delete a.statut
    if (statut === 'bloquee' && raison.trim()) a.raison = raison.trim().slice(0, 300); else delete a.raison
  }
  if ('libre' in cible) {
    await modifierActionsLibres((t) => { const a = t[cible.magasin]?.find((x) => x.id === cible.libre); if (a) poser(a) })
    return
  }
  const lu = await supabase.from('visits').select('id,action_plan').eq('id', cible.visite)
  if (lu.error) throw new ErreurEnregistrement(lu.error.message)
  const plan = normaliserPlan(lu.data?.[0]?.action_plan)
  if (plan[cible.index]) poser(plan[cible.index])
  verifier(await supabase.from('visits').update({ action_plan: plan }).eq('id', cible.visite))
}
// Revue des tâches pendant une visite (vague 7, 87A) : faite, en cours, bloquée (raison), à faire, ou reportée (nouvelle échéance)
export type RevueTache = { statut: 'faite' | 'en_cours' | 'bloquee' | 'a_faire' | 'reportee'; raison?: string; echeance?: string }
export async function revoirTaches(lot: { cible: CibleTache; revue: RevueTache }[], jour: string, par = '') {
  const poser = (a: ActionPlan, r: RevueTache) => {
    if (r.statut === 'faite') { a.faite = jour; if (par) a.faitePar = par; else delete a.faitePar; return }
    delete a.faite; delete a.faitePar
    if (r.statut === 'en_cours' || r.statut === 'bloquee') a.statut = r.statut; else delete a.statut
    if (r.statut === 'bloquee' && r.raison?.trim()) a.raison = r.raison.trim().slice(0, 300); else delete a.raison
    if (r.statut === 'reportee' && r.echeance && /^\d{4}-\d{2}-\d{2}$/.test(r.echeance)) a.echeance = r.echeance
  }
  const libres = lot.filter((l): l is { cible: { libre: string; magasin: string }; revue: RevueTache } => 'libre' in l.cible)
  if (libres.length) await modifierActionsLibres((t) => { for (const l of libres) { const a = t[l.cible.magasin]?.find((x) => x.id === l.cible.libre); if (a) poser(a, l.revue) } })
  const plans = lot.filter((l): l is { cible: { visite: number; index: number }; revue: RevueTache } => 'visite' in l.cible)
  for (const id of [...new Set(plans.map((l) => l.cible.visite))]) {
    const lu = await supabase.from('visits').select('id,action_plan').eq('id', id)
    if (lu.error) throw new ErreurEnregistrement(lu.error.message)
    const plan = normaliserPlan(lu.data?.[0]?.action_plan)
    for (const l of plans.filter((x) => x.cible.visite === id)) if (plan[l.cible.index]) poser(plan[l.cible.index], l.revue)
    verifier(await supabase.from('visits').update({ action_plan: plan }).eq('id', id))
  }
}
// Rattache des tâches à une priorité du plan d'action (vague 4, 31A) ; priorite vide = détache
export async function rattacherTaches(lot: CibleTache[], priorite: string) {
  const poser = (a: ActionPlan) => { if (priorite) a.priorite = priorite; else delete a.priorite }
  const libres = lot.filter((l): l is { libre: string; magasin: string } => 'libre' in l)
  if (libres.length) await modifierActionsLibres((t) => { for (const l of libres) { const a = t[l.magasin]?.find((x) => x.id === l.libre); if (a) poser(a) } })
  const plans = lot.filter((l): l is { visite: number; index: number } => 'visite' in l)
  for (const id of [...new Set(plans.map((l) => l.visite))]) {
    const lu = await supabase.from('visits').select('id,action_plan').eq('id', id)
    if (lu.error) throw new ErreurEnregistrement(lu.error.message)
    const plan = normaliserPlan(lu.data?.[0]?.action_plan)
    for (const l of plans.filter((x) => x.visite === id)) if (plan[l.index]) poser(plan[l.index])
    verifier(await supabase.from('visits').update({ action_plan: plan }).eq('id', id))
  }
}
// Plan d'action d'une visite réécrit en entier (import Excel des tâches)
export async function modifierPlanVisite(id: number, plan: ActionPlan[]) { verifier(await supabase.from('visits').update({ action_plan: plan }).eq('id', id)) }
export async function supprimerVisite(id: number) { verifier(await supabase.from('visits').delete().eq('id', id)) }

// Renvoie le numéro de l'événement (null si la base ne le donne pas)
export async function enregistrerEvenement(e: Evenement): Promise<number | null> {
  // invites, heure et contenu seulement s'ils sont donnés : un événement simple s'enregistre aussi sur une base d'avant 0025 ou 0030
  const l = {
    title: e.titre, type: e.type, start_date: e.debut, end_date: e.fin || null, notes: e.notes || null, color: e.couleur,
    ...(e.invites ? { invites: e.invites.length ? e.invites : null } : {}),
    ...(e.heure !== undefined ? { heure: e.heure || null } : {}), ...(e.html !== undefined ? { html: e.html || null } : {}),
  }
  if (e.id !== null) { verifier(await supabase.from('events').update(l).eq('id', e.id)); return e.id }
  const r = await supabase.from('events').insert(l).select('id')
  verifier(r)
  return Number((r.data as { id?: unknown }[] | null)?.[0]?.id) || null
}
export async function supprimerEvenement(id: number) { verifier(await supabase.from('events').delete().eq('id', id)) }
// Visite prévue glissée à une autre date dans l'agenda : seule la date change
export async function deplacerVisite(id: number, date: string) { verifier(await supabase.from('visits').update({ visit_date: date }).eq('id', id)) }

// ── Santé du parc et déploiements (relus puis réécrits pour ne rien écraser) ──

// Les écritures sur app_config passent une par une : deux saisies rapides ne s'écrasent plus
let file: Promise<unknown> = Promise.resolve()
function enFile<T>(f: () => Promise<T>): Promise<T> {
  const p = file.then(f, f)
  file = p.catch(() => undefined)
  return p
}

export function enregistrerEvaluations(lot: { magasin: string; e: Evaluation }[]) {
  return enFile(async () => {
    const lu = await lireSuivi<Evaluations>('sante_parc', {})
    const { valeur } = lu
    for (const { magasin, e } of lot) valeur[magasin] = avecPoint(valeur[magasin], e)
    await ecrireSuivi('sante_parc', valeur, lu)
  })
}
// Supprime la note nine box d'un magasin à une date (comme une visite) ; sans autre saisie, le magasin redevient non classé
export function supprimerEvaluation(magasin: string, date: string) {
  return enFile(async () => {
    const lu = await lireSuivi<Evaluations>('sante_parc', {})
    const { valeur } = lu
    const e = sansPoint(valeur[magasin], date)
    if (e) valeur[magasin] = e
    else delete valeur[magasin]
    await ecrireSuivi('sante_parc', valeur, lu)
  })
}
// Efface toutes les notes nine box (une copie est gardée sous une autre clé, que l'app ne lit pas)
export function effacerToutesEvaluations() {
  return enFile(async () => {
    const lu = await lireSuivi<Evaluations>('sante_parc', {})
    const { valeur } = lu
    const copie = await lireSuivi<Evaluations>('sante_parc_sauvegarde', {})
    await ecrireSuivi('sante_parc_sauvegarde', valeur, copie)
    await ecrireSuivi('sante_parc', {}, lu)
  })
}
// Import d'un historique : plusieurs lignes datées par magasin, une seule par jour
export function importerHistorique(points: { magasin: string; date: string; notes: Partial<Record<IdCritere, Note>> }[], par: string) {
  return enFile(async () => {
    const lu = await lireSuivi<Evaluations>('sante_parc', {})
    const { valeur } = lu
    for (const p of [...points].sort((a, b) => a.date.localeCompare(b.date))) {
      // Les critères absents de la ligne reprennent leur valeur en vigueur à cette date
      const e: Evaluation = { notes: { ...notesAu(valeur[p.magasin], p.date), ...p.notes }, date: p.date, par }
      valeur[p.magasin] = avecPoint(valeur[p.magasin], e)
    }
    await ecrireSuivi('sante_parc', valeur, lu)
  })
}

// Grille de la nine box (critères, poids, seuils) : la case de chaque magasin est recalculée au chargement
export function enregistrerGrille(g: GrilleNineBox, jour: string) {
  return enFile(async () => {
    const { existe } = await lireCle<unknown>('grille_ninebox', null)
    await ecrireCle('grille_ninebox', { ...g, modifieLe: jour }, existe)
  })
}

export const enregistrerEvaluation = (magasin: string, e: Evaluation) => enregistrerEvaluations([{ magasin, e }])

function modifierDeploiements(changer: (d: Deploiements) => void) {
  return enFile(async () => {
    const lu = await lireSuivi<Partial<Deploiements>>('deploiements', {})
    const { valeur } = lu
    const d: Deploiements = { thematiques: valeur.thematiques?.length ? valeur.thematiques : thematiquesParDefaut, valeurs: valeur.valeurs ?? {}, journal: valeur.journal ?? {}, etapes: valeur.etapes ?? {}, porteurs: valeur.porteurs ?? {}, adhesions: valeur.adhesions ?? {} }
    changer(d)
    await ecrireSuivi('deploiements', d, lu)
  })
}

// Chaque changement est daté ; à date égale le dernier remplace le précédent ; l'état actuel est le plus récent
export function enregistrerDeploiements(lot: { magasin: string; thematique: string; etat: string; date?: string }[], date: string) {
  return modifierDeploiements((d) => {
    for (const { magasin, thematique, etat, date: dateLigne } of lot) {
      const quand = dateLigne || date
      const avant = (d.journal![magasin] ?? []).filter((c) => c.thematique === thematique && c.date < quand).at(-1)
      const apres = (d.journal![magasin] ?? []).some((c) => c.thematique === thematique && c.date > quand)
      if (avant?.etat === etat && !apres && (d.valeurs[magasin]?.[thematique] ?? '') === etat) continue // rien ne change
      const j = [...(d.journal![magasin] ?? []).filter((c) => !(c.date === quand && c.thematique === thematique)), { date: quand, thematique, etat }]
        .sort((a, b) => a.date.localeCompare(b.date))
      d.journal![magasin] = j
      if (j.filter((c) => c.thematique === thematique).at(-1)?.date !== quand) continue // un changement plus récent existe déjà
      d.valeurs[magasin] = { ...(d.valeurs[magasin] ?? {}) }
      if (etat) d.valeurs[magasin][thematique] = etat
      else delete d.valeurs[magasin][thematique]
    }
  })
}
export const enregistrerDeploiement = (magasin: string, thematique: string, etat: string, date: string) => enregistrerDeploiements([{ magasin, thematique, etat }], date)

export async function enregistrerThematiques(thematiques: Thematique[]) {
  await modifierDeploiements((d) => {
    d.thematiques = thematiques
    const ids = new Set(thematiques.map((t) => t.id))
    for (const m of Object.keys(d.valeurs)) for (const k of Object.keys(d.valeurs[m])) if (!ids.has(k)) delete d.valeurs[m][k]
    for (const m of Object.keys(d.journal ?? {})) d.journal![m] = d.journal![m].filter((c) => ids.has(c.thematique))
    for (const parM of [d.etapes ?? {}, d.porteurs ?? {}, d.adhesions ?? {}] as Record<string, Record<string, unknown>>[]) for (const m of Object.keys(parM)) for (const k of Object.keys(parM[m])) if (!ids.has(k)) delete parM[m][k]
  })
}

// ── Chantiers de déploiement (Joseph, 07/12/2026) ──
// Un chantier ajouté, modifié ou supprimé (Directeur seul : partie commune d'app_config) ; les autres ne changent pas
export function enregistrerChantier(id: string, chantier: Thematique | null) {
  return modifierDeploiements((d) => {
    const i = d.thematiques.findIndex((t) => t.id === id)
    if (!chantier) {
      d.thematiques = d.thematiques.filter((t) => t.id !== id)
      for (const m of Object.keys(d.valeurs)) delete d.valeurs[m][id]
      for (const m of Object.keys(d.journal ?? {})) d.journal![m] = d.journal![m].filter((c) => c.thematique !== id)
      for (const parM of [d.etapes ?? {}, d.porteurs ?? {}, d.adhesions ?? {}] as Record<string, Record<string, unknown>>[]) for (const m of Object.keys(parM)) delete parM[m][id]
      return
    }
    if (i >= 0) d.thematiques[i] = chantier
    else d.thematiques.push(chantier)
  })
}

// Plusieurs chantiers regroupés en un seul, avec volets (Joseph, 11/12/2026). Renvoie l'état d'avant, pour « Annuler ».
export async function enregistrerRegroupement(ids: string[], libelle: string, tousMagasins: string[]): Promise<Deploiements> {
  let avant: Deploiements | null = null
  await modifierDeploiements((d) => { avant = structuredClone(d); regrouperChantiers(d, ids, libelle, tousMagasins) })
  return avant!
}
// Remet les déploiements tels qu'ils étaient avant un regroupement
export function restaurerDeploiements(avant: Deploiements) {
  return modifierDeploiements((d) => { Object.assign(d, structuredClone(avant)) })
}

// Étapes datées et porteur d'un chantier dans un magasin (équipe du magasin). Quand le chantier a des étapes, son état
// suit : toutes faites = premier état « fait » ; au moins une faite = premier état « en partie », s'il y en a un.
export function enregistrerAvancement(lot: { magasin: string; chantier: string; etapes?: Record<string, DatesEtape>; porteur?: string; adhesion?: AdhesionChantier }[], jour: string) {
  return modifierDeploiements((d) => {
    const etats: { magasin: string; thematique: string; etat: string; date: string }[] = []
    for (const l of lot) {
      const t = d.thematiques.find((x) => x.id === l.chantier)
      if (!t) continue
      if (l.etapes) {
        const propres = Object.fromEntries(Object.entries(l.etapes).map(([k, v]) => [k, v.na ? { na: true } : { ...(v.prevu ? { prevu: v.prevu } : {}), ...(v.fait ? { fait: v.fait } : {}) }]).filter(([, v]) => Object.keys(v).length))
        const parM = ((d.etapes ??= {})[l.magasin] ??= {})
        if (Object.keys(propres).length) parM[l.chantier] = propres
        else delete parM[l.chantier]
        if (!Object.keys(parM).length) delete d.etapes[l.magasin]
        // Étapes sans objet dans ce magasin (volet non concerné) écartées
        const liste = (t.etapes ?? []).filter((e) => !propres[e.id]?.na)
        if (liste.length) {
          const faites = liste.filter((e) => propres[e.id]?.fait).length
          const ton: Ton | null = faites === liste.length ? 'positif' : faites > 0 ? 'partiel' : null
          const etat = ton ? t.options.find((o) => o.ton === ton)?.libelle : undefined
          // Daté du dernier jour fait : c'est la date de mise en place, lue par l'impact sur le chiffre
          const date = liste.map((e) => propres[e.id]?.fait ?? '').filter((x) => x && x <= jour).sort().at(-1) || jour
          if (etat && d.valeurs[l.magasin]?.[l.chantier] !== etat) etats.push({ magasin: l.magasin, thematique: l.chantier, etat, date })
        }
      }
      if (l.porteur !== undefined) {
        const parM = ((d.porteurs ??= {})[l.magasin] ??= {})
        if (l.porteur.trim()) parM[l.chantier] = l.porteur.trim()
        else delete parM[l.chantier]
        if (!Object.keys(parM).length) delete d.porteurs[l.magasin]
      }
      if (l.adhesion !== undefined) {
        // Adhésion, raison, date cible et commentaire : champs vides retirés, datés du jour de la saisie
        const a = l.adhesion
        const propre: AdhesionChantier = Object.fromEntries(Object.entries({ adhesion: a.adhesion, raison: a.adhesion === 'partant' ? '' : a.raison?.trim(), cible: a.cible, commentaire: a.commentaire?.trim() }).filter(([, v]) => v)) as AdhesionChantier
        const parM = ((d.adhesions ??= {})[l.magasin] ??= {})
        const avant = parM[l.chantier]
        const memes = JSON.stringify({ ...avant, le: undefined }) === JSON.stringify({ ...propre, le: undefined })
        if (Object.keys(propre).length) parM[l.chantier] = memes && avant ? avant : { ...propre, le: jour }
        else delete parM[l.chantier]
        if (!Object.keys(parM).length) delete d.adhesions[l.magasin]
      }
    }
    // Même règle que la saisie de l'état : un changement daté par jour
    for (const e of etats) {
      d.journal![e.magasin] = [...(d.journal![e.magasin] ?? []).filter((c) => !(c.date === e.date && c.thematique === e.thematique)), { date: e.date, thematique: e.thematique, etat: e.etat }].sort((a, b) => a.date.localeCompare(b.date))
      d.valeurs[e.magasin] = { ...(d.valeurs[e.magasin] ?? {}), [e.thematique]: e.etat }
    }
  })
}

// ── Notes libres datées du journal d'un magasin ──
export function enregistrerNoteMagasin(magasin: string, note: NoteMagasin) {
  return enFile(async () => {
    const lu = await lireSuivi<Record<string, NoteMagasin[]>>('notes_magasins', {})
    const { valeur } = lu
    const liste = (valeur[magasin] ?? []).filter((n) => n.id !== note.id)
    valeur[magasin] = [...liste, note].sort((a, b) => a.date.localeCompare(b.date))
    await ecrireSuivi('notes_magasins', valeur, lu)
  })
}
// Modifie une note relue juste avant (une réponse arrivée entre-temps n'est pas écrasée) ; null : la note n'existe plus
export function modifierNoteMagasin(magasin: string, id: string, changer: (n: NoteMagasin) => NoteMagasin) {
  return enFile(async () => {
    const lu = await lireSuivi<Record<string, NoteMagasin[]>>('notes_magasins', {})
    const { valeur } = lu
    const n = (valeur[magasin] ?? []).find((x) => x.id === id)
    if (!n) throw new ErreurEnregistrement('note introuvable')
    valeur[magasin] = (valeur[magasin] ?? []).map((x) => (x.id === id ? changer(x) : x))
    await ecrireSuivi('notes_magasins', valeur, lu)
  })
}
export function supprimerNoteMagasin(magasin: string, id: string) {
  return enFile(async () => {
    const lu = await lireSuivi<Record<string, NoteMagasin[]>>('notes_magasins', {})
    const { valeur } = lu
    valeur[magasin] = (valeur[magasin] ?? []).filter((n) => n.id !== id)
    if (!valeur[magasin].length) delete valeur[magasin]
    await ecrireSuivi('notes_magasins', valeur, lu)
  })
}

// ── Préparation de la prochaine visite d'un magasin (notes et heure), retirée si tout est vide ──
export function enregistrerPreparation(magasin: string, preparation: PreparationVisite | null) {
  return enFile(async () => {
    const lu = await lireSuivi<Record<string, PreparationVisite>>('preparations_visites', {})
    const { valeur } = lu
    const libres = (preparation?.libres ?? []).map((t) => t.trim().slice(0, 200)).filter(Boolean)
    const sujets = [...new Set(preparation?.sujets ?? [])].slice(0, 40)
    if (preparation && (preparation.notes.trim() || preparation.heure || sujets.length || libres.length)) {
      const { sujets: _s, libres: _l, ...reste } = preparation
      void _s; void _l
      valeur[magasin] = { ...reste, notes: preparation.notes.trim(), ...(sujets.length ? { sujets } : {}), ...(libres.length ? { libres } : {}) }
    }
    else delete valeur[magasin]
    await ecrireSuivi('preparations_visites', valeur, lu)
  })
}

// ── Étapes d'une ouverture à venir (sprint 25, F3), retirées quand rien n'est saisi ──
export function normaliserOuvertures(v: unknown): Record<string, SuiviOuverture> {
  const r: Record<string, SuiviOuverture> = {}
  if (!v || typeof v !== 'object' || Array.isArray(v)) return r
  const date = (x: unknown) => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '')
  const roles = Object.keys(libellesResponsable)
  const lireEtapes = (brut: unknown) => {
    const e = (brut && typeof brut === 'object' && !Array.isArray(brut) ? brut : {}) as Record<string, Record<string, unknown> | undefined>
    const etapes: SuiviOuverture['etapes'] = {}
    for (const [id, x] of Object.entries(e)) {
      if (!x || typeof x !== 'object' || id.length > 60) continue
      const qui = roles.includes(String(x.qui)) ? x.qui as ResponsableEtape : undefined
      const note = typeof x.note === 'string' ? x.note.trim().slice(0, 300) : ''
      if (date(x.prevu) || date(x.fait) || qui || note) etapes[id] = { prevu: date(x.prevu), fait: date(x.fait), ...(qui ? { qui } : {}), ...(note ? { note } : {}) }
    }
    return etapes
  }
  for (const [m, brut] of Object.entries(v as Record<string, unknown>)) {
    const o = (brut && typeof brut === 'object' ? brut : {}) as Record<string, unknown>
    const etapes = lireEtapes(o.etapes)
    const rp = o.reprise && typeof o.reprise === 'object' ? o.reprise as Record<string, unknown> : null
    const reprise = rp && date(rp.date) ? { date: date(rp.date), repreneur: typeof rp.repreneur === 'string' ? rp.repreneur.trim().slice(0, 120) : '', etapes: lireEtapes(rp.etapes) } : undefined
    if (Object.keys(etapes).length || reprise) r[m] = { etapes, ...(reprise ? { reprise } : {}), par: String(o.par ?? ''), maj: String(o.maj ?? '') }
  }
  return r
}

export function enregistrerOuverture(magasin: string, suivi: SuiviOuverture | null) {
  return enFile(async () => {
    const lu = await lireSuivi<Record<string, SuiviOuverture>>('ouvertures_magasins', {})
    const { valeur } = lu
    if (suivi && (Object.keys(suivi.etapes).length || suivi.reprise)) valeur[magasin] = suivi
    else delete valeur[magasin]
    await ecrireSuivi('ouvertures_magasins', valeur, lu)
  })
}

// Analyse de la concurrence d'un magasin (08/12/2026), rubrique « concurrence » (0038) : objet entier réécrit
export function enregistrerConcurrence(magasin: string, analyse: AnalyseConcurrence) {
  return enFile(async () => {
    const lu = await lireSuivi<Record<string, unknown>>('concurrents_magasins', {})
    const { valeur } = lu
    if (analyse.concurrents.length) valeur[magasin] = analyse
    else delete valeur[magasin]
    await ecrireSuivi('concurrents_magasins', valeur, lu)
  })
}
// Le franchisé tient l'analyse de ses magasins par la fonction ecrire_concurrence (0070)
export async function enregistrerConcurrenceFranchise(magasin: string, analyse: AnalyseConcurrence) {
  const { error } = await supabase.rpc('ecrire_concurrence', { p_store: magasin, p_analyse: analyse })
  if (error) throw new ErreurEnregistrement(error.message)
}
// Relevés de prix des enseignes connues dans tout le réseau, sans magasin (0070) ; base d'avant 0070 : aucun, sans erreur
export async function chargerRelevesEnseignes(): Promise<ReleveEnseigne[]> {
  const { data, error } = await supabase.rpc('releves_enseignes')
  return error ? [] : normaliserRelevesEnseignes(data)
}
// Repères de la concurrence (CA par salarié, enseignes et leur CA moyen par boutique), réglés par le Directeur
export async function enregistrerReperesConcurrence(r: ReperesConcurrence) {
  const { existe } = await lireCle<unknown>('concurrence_reperes', null)
  await ecrireCle('concurrence_reperes', r, existe)
}

// Objectifs chiffrés d'un magasin (refonte vague 3, 26A, 0042) : la liste entière du magasin est réécrite
export function enregistrerObjectifs(magasin: string, liste: Objectif[]) {
  return enFile(async () => {
    const lu = await lireSuivi<Record<string, Objectif[]>>('objectifs_magasins', {})
    const { valeur } = lu
    if (liste.length) valeur[magasin] = liste
    else delete valeur[magasin]
    await ecrireSuivi('objectifs_magasins', valeur, lu)
  })
}

// Plan d'action d'un magasin (refonte vague 4, 31A, 0043) : la liste entière du magasin est réécrite
export function enregistrerPlan(magasin: string, liste: Priorite[]) {
  return enFile(async () => {
    const lu = await lireSuivi<Record<string, Priorite[]>>('plans_magasins', {})
    const { valeur } = lu
    if (liste.length) valeur[magasin] = liste
    else delete valeur[magasin]
    await ecrireSuivi('plans_magasins', valeur, lu)
  })
}

// ── Chiffres mensuels (store_finance) : une ligne par magasin et par mois ──
// Seules les colonnes fournies sont écrites : un import sans marge ne l'efface pas
export async function enregistrerChiffres(lignes: (Partial<ChiffreMois> & { magasin: string; mois: string })[]) {
  const groupes = new Map<string, Record<string, unknown>[]>()
  for (const l of lignes) {
    const ligne: Record<string, unknown> = { store_name: l.magasin, month: `${l.mois}-01`, updated_at: new Date().toISOString() }
    for (const [id, col] of Object.entries(colonnesChiffres) as [keyof typeof colonnesChiffres, string][]) if (l[id] !== undefined) ligne[col] = l[id]
    const cle = Object.keys(ligne).join(',')
    groupes.set(cle, [...(groupes.get(cle) ?? []), ligne])
  }
  for (const g of groupes.values()) {
    for (let i = 0; i < g.length; i += 500) verifier(await supabase.from('store_finance').upsert(g.slice(i, i + 500), { onConflict: 'store_name,month' }))
  }
}

export async function supprimerChiffres(magasin: string, mois: string) {
  verifier(await supabase.from('store_finance').delete().eq('store_name', magasin).eq('month', `${mois}-01`))
}

// Résultat d'un audit, rattaché au magasin, à la date et au type de la visite
export function enregistrerAudit(magasin: string, ancien: { date: string; type: string } | null, audit: ResultatAudit | null) {
  return enFile(async () => {
    const lu = await lireSuivi<Audits>('audits', {})
    const { valeur } = lu
    const garde = (a: ResultatAudit) => !(ancien && a.date === ancien.date && a.type === ancien.type) && !(audit && a.date === audit.date && a.type === audit.type)
    const liste = [...(valeur[magasin] ?? []).filter(garde), ...(audit ? [audit] : [])].sort((a, b) => a.date.localeCompare(b.date))
    if (liste.length) valeur[magasin] = liste
    else delete valeur[magasin]
    await ecrireSuivi('audits', valeur, lu)
  })
}

// Grilles d'audit construites dans Paramètres
export function enregistrerGrilles(grilles: Grilles) {
  return enFile(async () => {
    const { existe } = await lireCle<Grilles>('grilles_audit', {})
    await ecrireCle('grilles_audit', grilles, existe)
  })
}

// Bonne pratique ajoutée, modifiée (même id) ou supprimée (null)
export function enregistrerPratique(id: string, pratique: BonnePratique | null) {
  return enFile(async () => {
    const { valeur, existe } = await lireCle<BonnePratique[]>('bonnes_pratiques', [])
    const liste = valeur.filter((p) => p.id !== id)
    // Les réactions ne passent pas par la fenêtre de modification : on garde celles déjà enregistrées
    const jaime = valeur.find((p) => p.id === id)?.jaime ?? []
    await ecrireCle('bonnes_pratiques', pratique ? [{ ...pratique, jaime }, ...liste] : liste, existe)
  })
}

// « J'aime » d'une personne de l'équipe sur une bonne pratique : ajouté ou retiré
export function basculerJaime(id: string, nom: string) {
  return enFile(async () => {
    const { valeur, existe } = await lireCle<BonnePratique[]>('bonnes_pratiques', [])
    await ecrireCle('bonnes_pratiques', valeur.map((p) => {
      if (p.id !== id) return p
      const jaime = p.jaime ?? []
      return { ...p, jaime: jaime.includes(nom) ? jaime.filter((n) => n !== nom) : [...jaime, nom] }
    }), existe)
  })
}

// ── Campagnes : liste et constats par magasin (app_config, clé campagnes) ──
function modifierCampagnes(changer: (c: Campagnes) => void) {
  return enFile(async () => {
    const lu = await lireSuivi<unknown>('campagnes', {})
    const { valeur } = lu
    const c = normaliserCampagnes(valeur)
    changer(c)
    await ecrireSuivi('campagnes', c, lu)
  })
}

// Campagne ajoutée ou modifiée (même id) ; null la supprime avec ses constats.
// Une campagne régionale est rangée à part (table campagnes_regions), écrite par son Responsable Régional.
export async function enregistrerCampagne(id: string, campagne: Campagne | null, regionale = false) {
  if (regionale) {
    verifier(campagne
      ? await supabase.from('campagnes_regions').upsert({ id, rr: campagne.rr, valeur: campagne, maj_le: new Date().toISOString() })
      : await supabase.from('campagnes_regions').delete().eq('id', id))
  }
  return modifierCampagnes((c) => {
    if (!campagne) { c.liste = c.liste.filter((x) => x.id !== id); delete c.constats[id]; return }
    if (!regionale) {
      const i = c.liste.findIndex((x) => x.id === id)
      if (i >= 0) c.liste[i] = campagne
      else c.liste.push(campagne)
    }
    // Points retirés : leurs constats disparaissent
    const ids = new Set(campagne.points.map((p) => p.id))
    for (const k of Object.values(c.constats[id] ?? {})) for (const p of Object.keys(k)) if (!ids.has(p)) delete k[p]
  })
}

// fait null : le point redevient à constater
export function enregistrerConstats(lot: { campagne: string; magasin: string; point: string; fait: boolean | null; date: string; par: string }[]) {
  return modifierCampagnes((c) => {
    for (const l of lot) {
      const parMagasin = (c.constats[l.campagne] ??= {})
      const k = (parMagasin[l.magasin] ??= {})
      if (l.fait === null) delete k[l.point]
      else k[l.point] = { fait: l.fait, date: l.date, par: l.par }
      if (!Object.keys(k).length) delete parMagasin[l.magasin]
    }
  })
}

// ── Sauvegarde complète : toutes les tables lues telles quelles ──
export const tablesSauvegardees = ['app_config', 'suivi_magasins', 'fiches_personnes', 'store_overrides', 'reassigns', 'cs_overrides', 'recruits', 'visits', 'leaves', 'events', 'store_finance', 'campagnes_regions'] as const

// Budgets (schéma pilotage, fusion du 03/11/2026) : rangés dans la même sauvegarde sous « pilotage.<table> »
export const tablesPilotageSauvegardees = ['annees', 'budgets', 'versions_budget', 'versions_nommees', 'parametres_reseau', 'journal_parametres', 'cibles_reseau', 'cibles_groupe',
  'groupes', 'groupe_magasins', 'equipe', 'frais', 'frais_archives', 'emprunts', 'ouvertures', 'stocks', 'quadrimestres', 'parts_realisees', 'reel_mensuel', 'reel_tickets',
  'codes_caisse', 'correspondances_fec', 'echanges_budget', 'actions', 'controle_gestion', 'gammes', 'gamme_referentiel', 'journal_migrations'] as const

async function lireTable(lire: (de: number, a: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<unknown[] | null> {
  const lignes: unknown[] = []
  // Lecture par pages de 1 000 lignes (limite d'une réponse Supabase)
  for (let debut = 0; ; debut += 1000) {
    const r = await lire(debut, debut + 999)
    if (r.error) {
      if (/does not exist|schema cache|Invalid schema/i.test(r.error.message)) return null // table jamais créée : rien à sauvegarder
      throw new ErreurEnregistrement(r.error.message)
    }
    lignes.push(...(r.data ?? []))
    if ((r.data ?? []).length < 1000) return lignes
  }
}

export async function lireSauvegarde(): Promise<Record<string, unknown[]>> {
  const tables: Record<string, unknown[]> = {}
  for (const t of tablesSauvegardees) tables[t] = (await lireTable((de, a) => supabase.from(t).select('*').range(de, a))) ?? []
  for (const t of tablesPilotageSauvegardees) {
    const l = await lireTable((de, a) => supabase.schema('pilotage').from(t).select('*').range(de, a))
    if (l) tables[`pilotage.${t}`] = l
  }
  return tables
}

export function noterSauvegarde(date: string, par: string) {
  return enFile(async () => {
    const { existe } = await lireCle<unknown>('derniere_sauvegarde', {})
    await ecrireCle('derniere_sauvegarde', { date, par }, existe)
  })
}
