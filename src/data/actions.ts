// Actions suivies sur un magasin : celles des plans de visite et celles ajoutées hors visite.
// Elles s'accumulent de visite en visite, jusqu'à être faites.
import { libelleResponsable, type ActionLibre, type TacheBudget, type ActionPlan, type Reseau, type Visite } from './modele'
import type { Profil } from '../auth/roles'
import { normaliserPieces } from '../lib/pieces'
import { associesEnPlace } from './associes'
import { coachA } from './charge'
import { champsSuivi } from './compteRendu'
import { magasinsConcernes, type Constat } from './campagnes'
import { etapesAFaire, libelleEtape } from './deploiements'
import { etapesEnTache, type GenreParcours } from './ouvertures'

// campagne : tâche née d'un point d'une campagne (Joseph, 18/11/2026) ; son état est le constat du point dans le magasin
export interface TacheCampagne { id: string; point: string; nom: string; debut: string; fin: string; constat?: Constat }
// deploiement : prochaine étape d'un chantier de déploiement dans le magasin (Joseph, 07/12/2026), lue dans le chantier
export interface TacheDeploiement { id: string; etape: string; nom: string }
// ouverture : étape d'une ouverture ou d'une reprise du magasin (Joseph, 09/12/2026), lue dans son suivi
export interface TacheOuverture { genre: GenreParcours; etape: string }
export interface ActionSuivie { visite: Visite | null; libre: ActionLibre | null; magasin: string; date: string; index: number; a: ActionPlan; cle: string; campagne?: TacheCampagne; deploiement?: TacheDeploiement; ouverture?: TacheOuverture }
// Tâche lue ailleurs (campagne, déploiement, étape d'ouverture) : ni statut, ni revue en visite, ni ordre du jour
export const tacheLue = (x: ActionSuivie) => !!x.campagne || !!x.deploiement || !!x.ouverture

export const cleAction = (visiteId: number | null, index: number) => `${visiteId ?? 'x'}:${index}`
export const cleLibre = (id: string) => `l:${id}`
export const cleCampagne = (campagne: string, point: string) => `c:${campagne}:${point}`
export const cleDeploiement = (chantier: string, etape: string) => `d:${chantier}:${etape}`
export const cleOuverture = (genre: GenreParcours, etape: string) => `o:${genre}:${etape}`

// Tâches des étapes d'ouverture et de reprise (Joseph, 09/12/2026), lues dans le suivi du magasin (voir etapesEnTache)
export function tachesOuvertures(reseau: Reseau, magasins: Set<string> | null): ActionSuivie[] {
  return etapesEnTache(reseau, magasins).map((x) => ({
    visite: null, libre: null, magasin: x.m.nom, date: '', index: -1,
    a: { action: x.e.libelle, porteur: x.porteur, echeance: x.e.prevu, ...(x.e.fait ? { faite: x.e.fait } : {}) },
    cle: cleOuverture(x.genre, x.e.id), ouverture: { genre: x.genre, etape: x.e.id },
  }))
}

// Tâches des déploiements (Joseph, 07/12/2026) : la prochaine étape de chaque chantier en cours devient une tâche du
// magasin, portée par le porteur du chantier, pour sa date prévue. « Fait » date l'étape ; la suivante prend sa place.
// Rien n'est recopié ; jamais pour le franchisé (il lit son chantier, il ne le tient pas).
export function tachesDeploiements(reseau: Reseau, magasins: Set<string> | null): ActionSuivie[] {
  if (reseau.espace) return []
  return etapesAFaire(reseau, magasins).map((x) => ({
    visite: null, libre: null, magasin: x.m.nom, date: x.t.debut || '', index: -1,
    a: { action: `${x.t.libelle} : ${libelleEtape(x.e)}`, porteur: x.porteur, echeance: x.prevu },
    cle: cleDeploiement(x.t.id, x.e.id), deploiement: { id: x.t.id, etape: x.e.id, nom: x.t.libelle },
  }))
}

// Une campagne donne ses tâches de son premier jour jusqu'à 30 jours après sa fin (le temps de constater)
export const JOURS_APRES_CAMPAGNE = 30
const plusJours = (jour: string, n: number) => { const d = new Date(`${jour}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }

// Tâches des campagnes (Joseph, 18/11/2026) : chaque point d'une campagne devient une tâche de chaque magasin concerné,
// portée par son franchisé, pour la fin de la campagne ; faite quand le point est constaté fait (visite, onglet Campagnes
// ou bouton « Fait »). Rien n'est recopié : la tâche se lit dans la campagne, son état reste celui du constat.
export function tachesCampagnes(reseau: Reseau, magasins: Set<string> | null): ActionSuivie[] {
  const l: ActionSuivie[] = []
  const porteurs = new Map<string, string>()
  const porteurDe = (nom: string) => {
    let p = porteurs.get(nom)
    if (p === undefined) {
      const m = reseau.magasins.find((x) => x.nom === nom)
      p = m ? joindrePorteurs(porteursDu(reseau, nom).filter((x) => x.role === libelleResponsable(m)).map((x) => x.nom)) : ''
      porteurs.set(nom, p)
    }
    return p
  }
  for (const c of reseau.campagnes?.liste ?? []) {
    if (!c.points.length || (c.debut && reseau.jour < c.debut) || (c.fin && plusJours(c.fin, JOURS_APRES_CAMPAGNE) < reseau.jour)) continue
    for (const m of magasinsConcernes(reseau, c)) {
      if (magasins && !magasins.has(m.nom)) continue
      const k = reseau.campagnes.constats[c.id]?.[m.nom] ?? {}
      for (const p of c.points) {
        const constat = k[p.id]
        const a: ActionPlan = { action: p.libelle, porteur: porteurDe(m.nom), echeance: c.fin, ...(constat?.fait ? { faite: constat.date || reseau.jour, ...(constat.par ? { faitePar: constat.par } : {}) } : {}) }
        l.push({ visite: null, libre: null, magasin: m.nom, date: c.debut, index: -1, a, cle: cleCampagne(c.id, p.id), campagne: { id: c.id, point: p.id, nom: c.nom, debut: c.debut, fin: c.fin, ...(constat ? { constat } : {}) } })
      }
    }
  }
  return l
}
export const echeanceDate = (a: ActionPlan) => (/^\d{4}-\d{2}-\d{2}$/.test(a.echeance) ? a.echeance : '')
export const enRetard = (a: ActionPlan, jour: string) => !a.faite && !!echeanceDate(a) && echeanceDate(a) < jour

// Porteurs d'une tâche : un ou plusieurs noms, rangés dans « porteur » séparés par des virgules
// (comme les participants d'une visite), pour que les tâches déjà enregistrées restent lisibles
export const porteursDe = (a: Pick<ActionPlan, 'porteur'>) => [...new Set(String(a.porteur ?? '').split(',').map((n) => n.trim()).filter(Boolean))]
export const joindrePorteurs = (noms: string[]) => [...new Set(noms.map((n) => n.trim()).filter(Boolean))].join(', ')
export const portePar = (a: Pick<ActionPlan, 'porteur'>, nom: string) => !!nom && porteursDe(a).includes(nom)

// Mesure d'une tâche née d'une alerte du budget, relue sans rien inventer
export function tacheBudget(v: unknown): TacheBudget | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const b = v as Record<string, unknown>
  if (typeof b.type !== 'string' || !b.type) return null
  const d = b.depart && typeof b.depart === 'object' ? b.depart as Record<string, unknown> : null
  const depart = d && Number.isFinite(Number(d.valeur)) && d.valeur !== null ? { valeur: Number(d.valeur), mois: Number(d.mois) >= 1 && Number(d.mois) <= 12 ? Number(d.mois) : null } : null
  return { type: b.type, annee: Number(b.annee) || 0, responsable: String(b.responsable ?? ''), depart, ...(b.abandonnee ? { abandonnee: true } : {}), ...(Number(b.origine) > 0 ? { origine: Number(b.origine) } : {}), ...(typeof b.role === 'string' && b.role ? { role: b.role } : {}) }
}

// Relit les actions hors visite enregistrées (une liste par magasin)
// Tâche du plan « Marché extérieur » : la cible du plan et son nom
const tacheExterieur = (v: unknown) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  return typeof o.cible === 'string' && o.cible ? { cible: o.cible.slice(0, 40), nom: String(o.nom ?? '').slice(0, 160) } : null
}
export function normaliserActionsLibres(v: unknown): Record<string, ActionLibre[]> {
  const r: Record<string, ActionLibre[]> = {}
  if (!v || typeof v !== 'object' || Array.isArray(v)) return r
  for (const [magasin, l] of Object.entries(v as Record<string, unknown>)) {
    if (!Array.isArray(l)) continue
    const liste = l.filter((a) => a && typeof a === 'object' && (a as ActionLibre).id && String((a as ActionLibre).action ?? '').trim()).map((x) => {
      const a = x as Record<string, unknown>
      return { id: String(a.id), action: String(a.action), porteur: String(a.porteur ?? ''), echeance: String(a.echeance ?? ''), creeLe: String(a.creeLe ?? ''),
        ...(a.faite ? { faite: String(a.faite) } : {}), ...(a.faite && a.faitePar ? { faitePar: String(a.faitePar) } : {}), ...(Array.isArray(a.pieces) && a.pieces.length ? { pieces: normaliserPieces(a.pieces) } : {}), ...(a.auteur ? { auteur: String(a.auteur) } : {}), ...(a.fil === 'equipe' ? { fil: 'equipe' as const } : {}), ...(Number(a.message) > 0 ? { message: Number(a.message) } : {}), ...(tacheBudget(a.budget) ? { budget: tacheBudget(a.budget)! } : {}), ...(tacheExterieur(a.exterieur) ? { exterieur: tacheExterieur(a.exterieur)! } : {}), ...champsSuivi(a) }
    })
    if (liste.length) r[magasin] = liste
  }
  return r
}

// Toutes les actions d'un ensemble de magasins ; en cours d'abord, échéance la plus proche en tête
export function actionsDes(reseau: Reseau, magasins: Set<string> | null): ActionSuivie[] {
  const l: ActionSuivie[] = []
  for (const v of reseau.visites) {
    if (magasins && !magasins.has(v.magasin)) continue
    v.plan.forEach((a, index) => l.push({ visite: v, libre: null, magasin: v.magasin, date: v.date, index, a, cle: cleAction(v.id, index) }))
  }
  for (const [magasin, liste] of Object.entries(reseau.actionsLibres ?? {})) {
    if (magasins && !magasins.has(magasin)) continue
    for (const a of liste) l.push({ visite: null, libre: a, magasin, date: a.creeLe, index: -1, a, cle: cleLibre(a.id) })
  }
  l.push(...tachesCampagnes(reseau, magasins), ...tachesDeploiements(reseau, magasins), ...tachesOuvertures(reseau, magasins))
  const fin = '9999-12-31'
  return l.sort((x, y) => Number(!!x.a.faite) - Number(!!y.a.faite)
    || (x.a.faite ? (y.a.faite ?? '').localeCompare(x.a.faite) : (echeanceDate(x.a) || fin).localeCompare(echeanceDate(y.a) || fin))
    || x.date.localeCompare(y.date))
}

export const actionsDuMagasin = (reseau: Reseau, magasin: string) => actionsDes(reseau, new Set([magasin]))
export const actionsEnCours = (reseau: Reseau, magasins: Set<string> | null) => actionsDes(reseau, magasins).filter((x) => !x.a.faite)

// Porteurs possibles d'une action sur un magasin : son franchisé (ou responsable), son Coach,
// son Responsable Régional (et celui des intégrés), le Directeur de réseau
export interface Porteur { nom: string; role: string }
export function porteursDu(reseau: Reseau, magasin: string): Porteur[] {
  const m = reseau.magasins.find((x) => x.nom === magasin)
  const l: Porteur[] = []
  if (m) {
    for (const a of associesEnPlace(reseau, m)) l.push({ nom: a.nom, role: libelleResponsable(m) })
    if (m.responsable && !/recrutement/i.test(m.responsable.nom)) l.push({ nom: m.responsable.nom, role: libelleResponsable(m) })
    const coach = coachA(m, reseau.jour)
    if (coach) l.push({ nom: coach, role: 'Coach' })
    if (m.rr) l.push({ nom: m.rr.nom, role: 'Responsable Régional' })
    if (!m.franchise) for (const r of reseau.rrs.filter((x) => x.integres)) l.push({ nom: r.nom, role: 'Responsable des magasins intégrés' })
  }
  if (reseau.directeur.nom) l.push({ nom: reseau.directeur.nom, role: 'Directeur de réseau' })
  return l.filter((p, i) => p.nom && l.findIndex((x) => x.nom === p.nom) === i)
}

// Clés des porteurs choisis (directeur, rr:<id>, coach:<nom>, franchise:<nom>), pour leur envoyer la notification
export function clesDesPorteurs(reseau: Reseau, magasin: string, noms: string[]): string[] {
  const liste = porteursDu(reseau, magasin)
  const cles = noms.flatMap((nom) => {
    const p = liste.find((x) => x.nom === nom)
    if (!p) return []
    if (p.role === 'Coach') return [`coach:${nom}`]
    if (p.role === 'Directeur de réseau') return ['directeur']
    if (/^Responsable (Régional|des magasins intégrés)$/.test(p.role)) return reseau.rrs.filter((r) => r.nom === nom).map((r) => `rr:${r.id}`)
    return [`franchise:${nom}`]
  })
  return [...new Set(cles)]
}

// Nom de la personne connectée, tel qu'il apparaît comme porteur
export function monNomPorteur(reseau: Reseau, profil: Profil | null): string {
  if (!profil) return ''
  if (reseau.espace) return profil.role === 'franchise' ? reseau.espace.franchise : ''
  if (profil.role === 'coach') return profil.perimetre.coachs?.[0] ?? ''
  if (profil.role === 'rr') return reseau.rrs.find((r) => r.id === profil.perimetre.rr?.[0])?.nom ?? ''
  if (profil.role === 'directeur') return reseau.directeur.nom
  if (profil.role === 'direction') return profil.nom
  return ''
}
