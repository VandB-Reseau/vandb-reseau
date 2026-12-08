// Suivi des déploiements du réseau (Joseph, 07/12/2026) : concept 2.0, corners, équipements… Chaque chantier (une
// thématique de déploiement) a ses magasins concernés, ses étapes datées par magasin (prévue, faite) et un porteur par
// magasin. Tout est calculé ici à partir des données déjà chargées ; les écrans ne font qu'afficher.
import type { Magasin, Reseau } from './modele'
import { coachA } from './charge'
import { caDe, decalerMois } from './chiffres'
import { concerne, depuisDeploiement, tonDe, type Adhesion, type AdhesionChantier, type DatesEtape, type EtapeChantier, type Thematique } from './sante'

export type EtatMagasin = 'termine' | 'retard' | 'encours' | 'afaire'
export const libelleEtatMagasin: Record<EtatMagasin, string> = { termine: 'Fait', retard: 'En retard', encours: 'En cours', afaire: 'À venir' }
export const tonEtatMagasin = { termine: 'vert', retard: 'rouge', encours: 'gris', afaire: 'gris' } as const

// Magasins suivis par un chantier : concernés, hors magasins à venir sauf s'ils sont nommés dans le chantier
export const magasinsDuChantier = (reseau: Reseau, t: Thematique): Magasin[] =>
  reseau.magasins.filter((m) => concerne(t, m.nom) && (m.statut !== 'avenir' || !!t.magasins?.includes(m.nom)))

export const datesEtapes = (reseau: Reseau, magasin: string, t: Thematique): Record<string, DatesEtape> => reseau.deploiements.etapes?.[magasin]?.[t.id] ?? {}

// Adhésion du magasin au chantier (Joseph, 08/12/2026), équipe seule
export const libelleAdhesion: Record<Adhesion, string> = { partant: 'Partant', attente: 'En attente', reticent: 'Réticent' }
export const tonAdhesion = { partant: 'vert', attente: 'orange', reticent: 'rouge' } as const
// Raisons proposées quand le magasin attend ou hésite ; « Autre » laisse écrire la sienne
export const raisonsAttente = ['Financement', 'Travaux ou accord du bailleur', 'Autorisation (mairie, copropriété)', 'Planning du franchisé', 'Fournisseur ou livraison', 'Décision du réseau', 'Pas convaincu de l’intérêt']
export const adhesionDe = (reseau: Reseau, magasin: string, t: Thematique): AdhesionChantier => reseau.deploiements.adhesions?.[magasin]?.[t.id] ?? {}

// Porteur du chantier dans le magasin : celui choisi, sinon son Coach, sinon son Responsable Régional
export function porteurChantier(reseau: Reseau, m: Magasin, t: Thematique): string {
  return reseau.deploiements.porteurs?.[m.nom]?.[t.id] || coachA(m, reseau.jour) || m.rr?.nom || ''
}

export interface SuiviMagasin {
  m: Magasin; etat: EtatMagasin; porteur: string
  faites: number; total: number
  courante: EtapeChantier | null; prevue: string // étape à faire et sa date prévue
  retards: { e: EtapeChantier; prevu: string }[]
  fin: string // date de mise en place (dernière étape faite, ou état « fait » daté)
  cible: string // date cible du magasin, sinon celle du chantier
  adhesion: AdhesionChantier
}

export function suiviMagasin(reseau: Reseau, m: Magasin, t: Thematique): SuiviMagasin {
  const jour = reseau.jour
  const etapes = t.etapes ?? []
  const dates = datesEtapes(reseau, m.nom, t)
  const porteur = porteurChantier(reseau, m, t)
  const ton = tonDe(t, reseau.deploiements.valeurs[m.nom]?.[t.id])
  const adhesion = adhesionDe(reseau, m.nom, t)
  const cible = adhesion.cible || t.cible || ''
  if (!etapes.length) {
    // Chantier sans étapes : l'état saisi, en retard si la date visée est passée
    const fin = ton === 'positif' ? depuisDeploiement(reseau.deploiements, m.nom, t.id) : ''
    const etat: EtatMagasin = ton === 'positif' ? 'termine' : cible && cible < jour ? 'retard' : ton === 'partiel' ? 'encours' : 'afaire'
    return { m, etat, porteur, faites: ton === 'positif' ? 1 : 0, total: 1, courante: null, prevue: ton === 'positif' ? '' : cible, retards: [], fin, cible, adhesion }
  }
  const faites = etapes.filter((e) => dates[e.id]?.fait).length
  const courante = etapes.find((e) => !dates[e.id]?.fait) ?? null
  const retards = etapes.filter((e) => !dates[e.id]?.fait && !!dates[e.id]?.prevu && dates[e.id]!.prevu! < jour).map((e) => ({ e, prevu: dates[e.id]!.prevu! }))
  const fin = !courante ? etapes.map((e) => dates[e.id]?.fait ?? '').sort().at(-1) ?? '' : ''
  const etat: EtatMagasin = !courante ? 'termine' : retards.length || (cible && cible < jour) ? 'retard' : faites > 0 || etapes.some((e) => dates[e.id]?.prevu) ? 'encours' : 'afaire'
  return { m, etat, porteur, faites, total: etapes.length, courante, prevue: courante ? dates[courante.id]?.prevu ?? '' : '', retards, fin, cible, adhesion }
}

export interface ResumeChantier { total: number; termines: number; retard: number; encours: number; afaire: number; pct: number; prochaine: string }
export function resumeChantier(reseau: Reseau, t: Thematique, suivis = magasinsDuChantier(reseau, t).map((m) => suiviMagasin(reseau, m, t))): ResumeChantier {
  const n = (e: EtatMagasin) => suivis.filter((s) => s.etat === e).length
  const total = suivis.length
  const prochaine = suivis.map((s) => s.prevue).filter((d) => d && d >= reseau.jour).sort()[0] ?? ''
  return { total, termines: n('termine'), retard: n('retard'), encours: n('encours'), afaire: n('afaire'), pct: total ? Math.round((n('termine') / total) * 100) : 0, prochaine }
}

// Chantier en cours : commencé (ou sans date de début) et pas fini partout
export const chantierActif = (reseau: Reseau, t: Thematique) => !t.debut || t.debut <= reseau.jour

// Étapes à faire, une par magasin et par chantier (la prochaine), pour les tâches, la cloche et le point du jour
export interface EtapeAFaire { t: Thematique; m: Magasin; e: EtapeChantier; prevu: string; porteur: string }
export function etapesAFaire(reseau: Reseau, magasins: Set<string> | null): EtapeAFaire[] {
  const l: EtapeAFaire[] = []
  for (const t of reseau.deploiements.thematiques) {
    if (!t.etapes?.length || !chantierActif(reseau, t)) continue
    for (const m of magasinsDuChantier(reseau, t)) {
      if (magasins && !magasins.has(m.nom)) continue
      const s = suiviMagasin(reseau, m, t)
      if (s.courante) l.push({ t, m, e: s.courante, prevu: s.prevue || s.cible, porteur: s.porteur })
    }
  }
  return l
}

// ── Impact sur le chiffre, avant et après la mise en place ──
// Pour chaque magasin où le chantier est fait (date connue) : évolution du CA face à l'an dernier sur les 3 mois avant
// la mise en place, puis sur les 3 mois après (le mois de la mise en place est écarté). Témoins : les magasins ouverts
// où le chantier n'est pas fait, sur les mêmes mois. Gain = (après − avant) des déployés − (après − avant) des témoins.
export const IMPACT_MOIS = 3
export const IMPACT_MINIMUM = 3
export interface ImpactMagasin { m: Magasin; fin: string; avant: number; apres: number }
export interface ImpactChantier { magasins: ImpactMagasin[]; avant: number | null; apres: number | null; temoinsAvant: number | null; temoinsApres: number | null; temoins: number; gain: number | null; attente: number }

const evolution = (reseau: Reseau, nom: string, mois: string[]): number | null => {
  let n = 0, a = 0
  for (const x of mois) {
    const c = caDe(reseau.chiffres[nom]?.find((k) => k.mois === x)), p = caDe(reseau.chiffres[nom]?.find((k) => k.mois === decalerMois(x, -12)))
    if (c === null || p === null || p <= 0) return null
    n += c; a += p
  }
  return (n / a - 1) * 100
}
const moyenne = (l: number[]) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : null)

export function impactChantier(reseau: Reseau, t: Thematique): ImpactChantier {
  const moisCourant = reseau.jour.slice(0, 7)
  const suivis = magasinsDuChantier(reseau, t).map((m) => suiviMagasin(reseau, m, t))
  const temoins = reseau.magasins.filter((m) => m.statut === 'ouvert' && !suivis.some((s) => s.m.nom === m.nom && s.etat === 'termine'))
  const magasins: ImpactMagasin[] = [], tAvant: number[] = [], tApres: number[] = []
  let attente = 0
  const vus = new Set<string>()
  for (const s of suivis) {
    if (s.etat !== 'termine' || !s.fin) continue
    const mFin = s.fin.slice(0, 7)
    const avantMois = Array.from({ length: IMPACT_MOIS }, (_, i) => decalerMois(mFin, i - IMPACT_MOIS))
    const apresMois = Array.from({ length: IMPACT_MOIS }, (_, i) => decalerMois(mFin, i + 1))
    if (apresMois[IMPACT_MOIS - 1] >= moisCourant) { attente++; continue }
    const avant = evolution(reseau, s.m.nom, avantMois), apres = evolution(reseau, s.m.nom, apresMois)
    if (avant === null || apres === null) continue
    magasins.push({ m: s.m, fin: s.fin, avant, apres })
    const ta: number[] = [], tp: number[] = []
    for (const m of temoins) {
      const a = evolution(reseau, m.nom, avantMois), p = evolution(reseau, m.nom, apresMois)
      if (a !== null && p !== null) { ta.push(a); tp.push(p); vus.add(m.nom) }
    }
    const ma = moyenne(ta), mp = moyenne(tp)
    if (ma !== null && mp !== null) { tAvant.push(ma); tApres.push(mp) }
  }
  const avant = moyenne(magasins.map((x) => x.avant)), apres = moyenne(magasins.map((x) => x.apres))
  const temoinsAvant = moyenne(tAvant), temoinsApres = moyenne(tApres)
  const gain = magasins.length >= IMPACT_MINIMUM && avant !== null && apres !== null && temoinsAvant !== null && temoinsApres !== null ? (apres - avant) - (temoinsApres - temoinsAvant) : null
  return { magasins: magasins.sort((a, b) => (b.apres - b.avant) - (a.apres - a.avant)), avant, apres, temoinsAvant, temoinsApres, temoins: vus.size, gain, attente }
}

// Identifiant d'un nouvel élément (chantier, étape)
export const nouvelId = (prefixe: string) => `${prefixe}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

// Étapes proposées pour un nouveau chantier, modifiables
export const etapesParDefaut = (): EtapeChantier[] => ['Validation du projet', 'Devis et commande', 'Travaux ou installation', 'Formation de l’équipe', 'Mise en place terminée']
  .map((libelle, i) => ({ id: `e${i + 1}`, libelle }))
