// Suivi des déploiements du réseau (Joseph, 07/12/2026) : concept 2.0, corners, équipements… Chaque chantier (une
// thématique de déploiement) a ses magasins concernés, ses étapes datées par magasin (prévue, faite) et un porteur par
// magasin. Tout est calculé ici à partir des données déjà chargées ; les écrans ne font qu'afficher.
import type { Magasin, Reseau } from './modele'
import { coachA } from './charge'
import { caDe, decalerMois } from './chiffres'
import { concerne, depuisDeploiement, tonDe, type Adhesion, type AdhesionChantier, type Deploiements, type DatesEtape, type EtapeChantier, type Thematique } from './sante'

export type EtatMagasin = 'termine' | 'retard' | 'encours' | 'afaire'
export const libelleEtatMagasin: Record<EtatMagasin, string> = { termine: 'Fait', retard: 'En retard', encours: 'En cours', afaire: 'À venir' }
export const tonEtatMagasin = { termine: 'vert', retard: 'rouge', encours: 'gris', afaire: 'gris' } as const

export const datesEtapes = (reseau: Reseau, magasin: string, t: Thematique): Record<string, DatesEtape> => reseau.deploiements.etapes?.[magasin]?.[t.id] ?? {}
// Étapes qui comptent dans un magasin : celles d'un volet non concerné (sans objet) sont écartées
export const etapesApplicables = (t: Thematique, dates: Record<string, DatesEtape>): EtapeChantier[] => (t.etapes ?? []).filter((e) => !dates[e.id]?.na)

// Magasins suivis par un chantier : concernés, hors magasins à venir sauf s'ils sont nommés dans le chantier, et hors
// magasins où toutes les étapes sont sans objet
export const magasinsDuChantier = (reseau: Reseau, t: Thematique): Magasin[] =>
  reseau.magasins.filter((m) => concerne(t, m.nom) && (m.statut !== 'avenir' || !!t.magasins?.includes(m.nom))
    && (!t.etapes?.length || etapesApplicables(t, datesEtapes(reseau, m.nom, t)).length > 0))

// ── Volets d'un chantier (Joseph, 11/12/2026) : un seul chantier, ses étapes rangées par volet ──
export const voletsDe = (t: Thematique): string[] => [...new Set((t.etapes ?? []).map((e) => e.volet?.trim() ?? '').filter(Boolean))]
// Le chantier réduit aux étapes d'un volet : mêmes magasins, adhésions et porteurs, pour filtrer et compter par volet
export const chantierDuVolet = (t: Thematique, volet: string): Thematique => ({ ...t, etapes: (t.etapes ?? []).filter((e) => (e.volet?.trim() ?? '') === volet) })
// Étapes rangées volet par volet, dans l'ordre d'apparition des volets (les étapes sans volet d'abord)
export function rangerParVolet(etapes: EtapeChantier[]): EtapeChantier[] {
  const ordre = ['', ...new Set(etapes.map((e) => e.volet?.trim() ?? '').filter(Boolean))]
  return [...etapes].sort((a, b) => ordre.indexOf(a.volet?.trim() ?? '') - ordre.indexOf(b.volet?.trim() ?? ''))
}
// Étapes groupées par volet (les étapes sans volet d'abord)
export function groupesVolets(etapes: EtapeChantier[]): { volet: string; etapes: EtapeChantier[] }[] {
  const g = new Map<string, EtapeChantier[]>()
  for (const e of rangerParVolet(etapes)) { const v = e.volet?.trim() ?? ''; g.set(v, [...(g.get(v) ?? []), e]) }
  return [...g].map(([volet, l]) => ({ volet, etapes: l }))
}
// Libellé d'une étape avec son volet : « Apéro des voisins · Devis »
export const libelleEtape = (e: EtapeChantier) => (e.volet ? `${e.volet} · ${e.libelle}` : e.libelle)

// Adhésion du magasin au chantier (Joseph, 08/12/2026), équipe seule
export const libelleAdhesion: Record<Adhesion, string> = { partant: 'Partant', attente: 'En attente', reticent: 'Réticent' }
export const tonAdhesion = { partant: 'vert', attente: 'orange', reticent: 'rouge' } as const
// Raisons proposées quand le magasin attend ou hésite ; « Autre » laisse écrire la sienne
export const raisonsAttente = ['Financement', 'Travaux ou accord du bailleur', 'Autorisation (mairie, copropriété)', 'Planning du franchisé', 'Fournisseur ou livraison', 'Décision du réseau', 'Pas convaincu de l’intérêt']
export const adhesionDe = (reseau: Reseau, magasin: string, t: Thematique): AdhesionChantier => reseau.deploiements.adhesions?.[magasin]?.[t.id] ?? {}

// Porteur du chantier dans le magasin : celui choisi, sinon son Coach, sinon son Responsable Régional
export function porteurChantier(reseau: Reseau, m: Magasin, t: Thematique): string {
  // Porteur par défaut réglé dans les process (0060) : le Coach du magasin, sinon son RR ; ou l'inverse
  const coach = coachA(m, reseau.jour), rr = m.rr?.nom
  return reseau.deploiements.porteurs?.[m.nom]?.[t.id] || (reseau.process?.deploiements.porteur === 'rr' ? rr || coach : coach || rr) || ''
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
  const dates = datesEtapes(reseau, m.nom, t)
  const etapes = etapesApplicables(t, dates)
  const porteur = porteurChantier(reseau, m, t)
  const ton = tonDe(t, reseau.deploiements.valeurs[m.nom]?.[t.id])
  const adhesion = adhesionDe(reseau, m.nom, t)
  const cible = adhesion.cible || t.cible || ''
  if (!t.etapes?.length) {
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

// ── Regrouper des chantiers en un seul (Joseph, 11/12/2026) ──
// Chaque chantier regroupé devient un volet du premier (son nom, sans la partie commune). Ses étapes gardent leurs dates
// (un chantier sans étapes devient une étape « Mise en place », faite à la date de son état « fait »). Un magasin qui
// n'était pas concerné par un chantier y voit ses étapes sans objet. Porteur : le premier renseigné. Adhésion : la plus
// récente, avec la date cible la plus tardive et les commentaires mis bout à bout. Les autres chantiers sont supprimés.
const sansAccents = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function nomCommun(libelles: string[]): string {
  if (libelles.length < 2) return ''
  const mots = libelles.map((l) => l.trim().split(/\s+/))
  const communs: string[] = []
  for (let i = 0; mots.every((m) => i < m.length - 1 && sansAccents(m[i]) === sansAccents(mots[0][i])); i++) communs.push(mots[0][i])
  return communs.join(' ').replace(/[\s\-–—:·,]+$/, '')
}
export const nomDuVolet = (libelle: string, commun: string) => (commun && libelle.startsWith(commun) ? libelle.slice(commun.length).replace(/^[\s\-–—:·,(]+/, '').replace(/\)$/, '').trim() : '') || libelle

export function regrouperChantiers(d: Deploiements, ids: string[], libelle: string, tousMagasins: string[]): string {
  const sources = ids.map((id) => d.thematiques.find((t) => t.id === id)).filter((t): t is Thematique => !!t)
  if (sources.length < 2) return sources[0]?.id ?? ''
  const id = sources[0].id
  const commun = nomCommun(sources.map((t) => t.libelle))
  const etapes: EtapeChantier[] = []
  const correspondance = new Map<string, Map<string, string>>() // chantier → étape d'origine → nouvelle étape
  for (const t of sources) {
    const volet = nomDuVolet(t.libelle, commun)
    const c = new Map<string, string>()
    const liste = t.etapes?.length ? t.etapes : [{ id: 'fait', libelle: 'Mise en place' }]
    for (const e of liste) {
      // Les étapes déjà en volet (chantier déjà regroupé) gardent le leur
      const nouvelle = { id: `${t.id}-${e.id}`, libelle: e.libelle, volet: e.volet || volet }
      etapes.push(nouvelle); c.set(e.id, nouvelle.id)
    }
    correspondance.set(t.id, c)
  }
  const toutes = sources.some((t) => !Array.isArray(t.magasins))
  const dates = (l: (string | undefined)[]) => l.filter((x): x is string => !!x).sort()
  const description = sources.map((t) => t.description?.trim() ? `${nomDuVolet(t.libelle, commun)} : ${t.description.trim()}` : '').filter(Boolean).join('\n')
  const cible: Thematique = {
    id, libelle: libelle.trim() || commun || sources[0].libelle, options: sources[0].options, etapes,
    ...(toutes ? {} : { magasins: [...new Set(sources.flatMap((t) => t.magasins ?? []))] }),
    ...(dates(sources.map((t) => t.debut))[0] ? { debut: dates(sources.map((t) => t.debut))[0] } : {}),
    ...(dates(sources.map((t) => t.cible)).at(-1) ? { cible: dates(sources.map((t) => t.cible)).at(-1) } : {}),
    ...(description ? { description } : {}),
    ...(sources.some((t) => t.franchise) ? { franchise: true } : {}),
  }
  const magasins = new Set([...Object.keys(d.etapes ?? {}), ...Object.keys(d.porteurs ?? {}), ...Object.keys(d.adhesions ?? {}), ...Object.keys(d.valeurs), ...sources.flatMap((t) => t.magasins ?? []), ...(toutes && sources.some((t) => Array.isArray(t.magasins)) ? tousMagasins : [])])
  for (const m of magasins) {
    // Étapes : dates reprises, sans objet là où le chantier ne concernait pas le magasin
    const nouvelles: Record<string, DatesEtape> = {}
    for (const t of sources) {
      const c = correspondance.get(t.id)!
      const avant = d.etapes?.[m]?.[t.id] ?? {}
      if (!concerne(t, m)) { for (const n of c.values()) nouvelles[n] = { na: true }; continue }
      if (t.etapes?.length) { for (const [e, n] of c) if (avant[e] && Object.keys(avant[e]).length) nouvelles[n] = { ...avant[e] } }
      else if (tonDe(t, d.valeurs[m]?.[t.id]) === 'positif') nouvelles[c.get('fait')!] = { fait: depuisDeploiement(d, m, t.id) || d.journal?.[m]?.filter((x) => x.thematique === t.id).at(-1)?.date || '' }
    }
    for (const n of Object.keys(nouvelles)) if (nouvelles[n].fait === '') delete nouvelles[n].fait
    const porteur = sources.map((t) => d.porteurs?.[m]?.[t.id]).find(Boolean)
    const adhesionsM = sources.map((t) => d.adhesions?.[m]?.[t.id]).filter((a): a is AdhesionChantier => !!a && !!Object.keys(a).length)
    // Ce qui appartenait aux chantiers regroupés disparaît, puis le chantier unique est écrit
    for (const t of sources) {
      delete d.etapes?.[m]?.[t.id]; delete d.porteurs?.[m]?.[t.id]; delete d.adhesions?.[m]?.[t.id]
      if (d.valeurs[m]) delete d.valeurs[m][t.id]
      if (d.journal?.[m]) d.journal[m] = d.journal[m].filter((x) => x.thematique !== t.id)
    }
    if (Object.keys(nouvelles).length) ((d.etapes ??= {})[m] ??= {})[id] = nouvelles
    if (porteur) ((d.porteurs ??= {})[m] ??= {})[id] = porteur
    if (adhesionsM.length) {
      const recente = [...adhesionsM].sort((a, b) => (a.le ?? '').localeCompare(b.le ?? '')).at(-1)!
      const commentaires = [...new Set(adhesionsM.map((a) => a.commentaire?.trim()).filter(Boolean))].join('\n')
      const cibleM = dates(adhesionsM.map((a) => a.cible)).at(-1)
      ;((d.adhesions ??= {})[m] ??= {})[id] = Object.fromEntries(Object.entries({ ...recente, cible: cibleM, commentaire: commentaires }).filter(([, v]) => v)) as AdhesionChantier
    }
    // État du chantier unique : suit ses étapes, daté du dernier jour fait
    const applicables = etapes.filter((e) => !nouvelles[e.id]?.na)
    const faites = applicables.filter((e) => nouvelles[e.id]?.fait)
    const ton = applicables.length && faites.length === applicables.length ? 'positif' : faites.length ? 'partiel' : null
    const etat = ton ? cible.options.find((o) => o.ton === ton)?.libelle : undefined
    if (etat) {
      const date = faites.map((e) => nouvelles[e.id].fait!).sort().at(-1)!
      ;(d.valeurs[m] ??= {})[id] = etat
      ;(d.journal ??= {})[m] = [...(d.journal[m] ?? []), { date, thematique: id, etat }].sort((a, b) => a.date.localeCompare(b.date))
    }
    for (const parM of [d.etapes ?? {}, d.porteurs ?? {}, d.adhesions ?? {}, d.valeurs] as Record<string, Record<string, unknown>>[]) if (parM[m] && !Object.keys(parM[m]).length) delete parM[m]
    if (d.journal?.[m] && !d.journal[m].length) delete d.journal[m]
  }
  const autres = new Set(sources.slice(1).map((t) => t.id))
  d.thematiques = d.thematiques.filter((t) => !autres.has(t.id)).map((t) => (t.id === id ? cible : t))
  return id
}

// Garde-fou à la création : un chantier qui porte déjà un mot marquant du nom saisi (5 lettres ou plus)
export function chantierProche(libelle: string, chantiers: Thematique[]): Thematique | undefined {
  const mots = (x: string) => new Set(sansAccents(x).split(/[^a-z0-9]+/).filter((m) => m.length >= 5))
  const saisis = mots(libelle)
  if (!saisis.size) return undefined
  return chantiers.find((t) => [...mots(t.libelle)].some((m) => saisis.has(m)))
}
