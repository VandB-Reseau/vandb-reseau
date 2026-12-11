import type { ParametresReseau } from './types'

// Bilan d'un événement (Joseph, 29/11/2026) : une simulation gardée d'un événement (soirée, contrat extérieur, gros marché,
// dimanche ou jour férié) se compare, une fois l'événement passé, au réalisé saisi, et à l'édition précédente du même
// événement quand il revient chaque année. Fonctions pures, montants HT, testées dans tests/pilotage/moteur/bilanEvenement.spec.ts.
//
// Quatre chiffres, les mêmes pour tous les simulateurs d'événement :
//   CA HT, marge (CA − achats), coûts de l'événement (tout ce que le simulateur retire d'autre : personnel, location,
//   tireuse, livraisons, don net de la réduction d'impôt…), résultat = marge − redevance et publicité − coûts.
// Le prévu est relevé sur le simulateur au moment de « Garder » ; le réalisé se saisit en CA HT, taux de marge et coûts HT.

// Charges détaillées (Joseph, 11/12/2026) : les lignes du compte du simulateur (sécurité, location, heures de l'équipe,
// tireuse, livraisons…), en montants HT positifs ; leur somme fait les coûts. « heures » : heures payées, pour l'équipe.
export interface LigneCharge { cle: string; libelle: string; montant: number; heures?: number }
export interface ChiffresEvenement { ca: number; marge: number; couts: number; resultat: number; lignes?: LigneCharge[] }
// Réalisé saisi ; « prevu » seulement pour une simulation gardée avant le bilan (ses chiffres n'avaient pas été relevés).
// « lignes » : charges saisies ligne à ligne (alors « couts » en est la somme).
export interface RealiseSaisi { ca: number; tauxMarge: number; couts: number; note?: string; lignes?: LigneCharge[]; prevu?: { ca: number; tauxMarge: number; couts: number } }

type Redevances = Pick<ParametresReseau, 'tauxRedevance' | 'tauxPublicite'>
const fini = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const pos = (v: number) => (fini(v) && v > 0 ? v : 0)

// Prévu relevé sur un simulateur : la redevance qu'il a retirée est connue, les coûts s'en déduisent pour que
// marge − redevance − coûts retombe exactement sur son résultat
// ; ses charges ligne à ligne, complétées d'une ligne « Autres » si elles ne retombent pas sur les coûts à 1 € près
export function prevuDuSimulateur(x: { ca: number; marge: number; redevance: number; resultat: number }, lignes?: LigneCharge[]): ChiffresEvenement {
  const couts = x.marge - x.redevance - x.resultat
  const c: ChiffresEvenement = { ca: x.ca, marge: x.marge, couts, resultat: x.resultat }
  if (lignes) c.lignes = completerLignes(couts, lignes)
  return c
}
export function completerLignes(couts: number, lignes: LigneCharge[]): LigneCharge[] {
  const l = lignes.filter((x) => fini(x.montant) && Math.abs(x.montant) >= 0.005).map((x) => ({ ...x }))
  const reste = couts - somme(l.map((x) => x.montant))
  if (Math.abs(reste) >= 1) l.push({ cle: 'autres', libelle: reste > 0 ? 'Autres coûts' : 'Autres recettes', montant: reste })
  return l
}
const somme = (l: number[]) => l.reduce((a, b) => a + b, 0)
// Redevance et publicité : ce qui sépare la marge du résultat, une fois les coûts retirés
export const redevanceDe = (c: ChiffresEvenement) => c.marge - c.couts - c.resultat

// Prévu d'une simulation de soirée gardée avant le détail des charges : ses lignes se relisent dans ses saisies ;
// le reste des coûts, ce sont les heures de l'équipe en place
const LIBELLES_SOIREE: [string, string][] = [
  ['produits', 'Produits offerts (prix d’achat)'], ['securite', 'Sécurité'], ['deco', 'Décoration'], ['animation', 'Animation, intervenant'],
  ['communication', 'Communication (flyers, réseaux)'], ['location', 'Location (matériel, salle)'],
]
function lignesAnciennesSoiree(donnees: Record<string, unknown>, couts: number): LigneCharge[] | undefined {
  const brutes = donnees.lignes
  if (!brutes || typeof brutes !== 'object') return undefined
  const b = brutes as Record<string, unknown>
  const l: LigneCharge[] = LIBELLES_SOIREE.map(([cle, libelle]) => ({ cle, libelle, montant: fini(b[cle]) ? Math.max(0, b[cle] as number) : 0 }))
  l.push({ cle: 'divers', libelle: 'Divers', montant: fini(donnees.couts) ? Math.max(0, donnees.couts) : 0 })
  l.push({ cle: 'extras', libelle: 'Extras de personnel', montant: fini(donnees.extras) ? Math.max(0, donnees.extras) : 0 })
  const reste = couts - somme(l.map((x) => x.montant))
  if (reste >= 1) l.push({ cle: 'equipe', libelle: 'Heures de l’équipe en place', montant: reste })
  return completerLignes(couts, l)
}
const lireLignes = (v: unknown): LigneCharge[] | undefined => (Array.isArray(v)
  ? v.filter((x): x is LigneCharge => !!x && typeof x === 'object' && typeof x.cle === 'string' && typeof x.libelle === 'string' && fini(x.montant))
    .map((x) => ({ cle: x.cle, libelle: x.libelle, montant: x.montant, ...(fini(x.heures) ? { heures: x.heures } : {}) }))
  : undefined)

// Chiffres d'une saisie (réalisé, ou prévu repris à la main) : marge = CA × taux, redevance et publicité sur le CA
// Avec des charges ligne à ligne, les coûts en sont la somme
export function chiffresSaisis(s: { ca: number; tauxMarge: number; couts: number; lignes?: LigneCharge[] }, p: Redevances): ChiffresEvenement {
  const lignes = s.lignes?.map((x) => ({ ...x, montant: pos(x.montant) }))
  const ca = pos(s.ca), marge = ca * (fini(s.tauxMarge) ? s.tauxMarge : 0), couts = lignes ? somme(lignes.map((x) => x.montant)) : pos(s.couts)
  const c: ChiffresEvenement = { ca, marge, couts, resultat: marge - ca * (p.tauxRedevance + p.tauxPublicite) - couts }
  if (lignes) c.lignes = lignes
  return c
}

// Prévu d'une simulation gardée : relevé au moment de garder, sinon repris à la main avec le réalisé, sinon inconnu
export function lirePrevu(donnees: Record<string, unknown>, realise: RealiseSaisi | null, p: Redevances): ChiffresEvenement | null {
  const v = donnees._prevu as Partial<ChiffresEvenement> | undefined
  if (v && fini(v.ca) && fini(v.marge) && fini(v.couts) && fini(v.resultat)) {
    const lignes = lireLignes(v.lignes) ?? lignesAnciennesSoiree(donnees, v.couts)
    return { ca: v.ca, marge: v.marge, couts: v.couts, resultat: v.resultat, ...(lignes ? { lignes } : {}) }
  }
  return realise?.prevu ? chiffresSaisis(realise.prevu, p) : null
}
export function lireRealise(v: unknown): RealiseSaisi | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Partial<RealiseSaisi>
  if (!fini(r.ca) || !fini(r.tauxMarge) || !fini(r.couts)) return null
  const pr = r.prevu
  return {
    ca: r.ca, tauxMarge: r.tauxMarge, couts: r.couts, note: typeof r.note === 'string' ? r.note : undefined, lignes: lireLignes(r.lignes),
    prevu: pr && fini(pr.ca) && fini(pr.tauxMarge) && fini(pr.couts) ? { ca: pr.ca, tauxMarge: pr.tauxMarge, couts: pr.couts } : undefined,
  }
}

// Lignes du bilan : prévu, réalisé, écart (réalisé − prévu, en euros et en part du prévu), et l'édition précédente
// avec l'écart du réalisé à elle. Taux de marge en part du CA ; écart du taux en points. Un coût qui monte est défavorable.
export type CleBilan = 'ca' | 'marge' | 'taux' | 'redevance' | 'couts' | 'resultat'
export interface LigneBilan {
  cle: CleBilan; prevu: number | null; reel: number | null; ecart: number | null; ecartPart: number | null
  precedent: number | null; ecartPrecedent: number | null; favorable: boolean | null
}
const tauxDe = (c: ChiffresEvenement | null) => (c && c.ca > 0 ? c.marge / c.ca : null)
export function bilanEvenement(prevu: ChiffresEvenement | null, reel: ChiffresEvenement | null, precedent: ChiffresEvenement | null = null): LigneBilan[] {
  const valeur = (c: ChiffresEvenement | null, k: CleBilan) => (!c ? null : k === 'taux' ? tauxDe(c) : k === 'redevance' ? redevanceDe(c) : c[k])
  return (['ca', 'marge', 'taux', 'redevance', 'couts', 'resultat'] as CleBilan[]).map((cle) => {
    const pv = valeur(prevu, cle), rl = valeur(reel, cle), pr = valeur(precedent, cle)
    const ecart = pv !== null && rl !== null ? rl - pv : null
    const ecartPart = ecart !== null && cle !== 'taux' && pv !== null && Math.abs(pv) >= 0.005 ? ecart / Math.abs(pv) : null
    // Écart à l'édition précédente : du réalisé, ou du prévu tant que rien n'est saisi
    const base = rl ?? pv
    const ecartPrecedent = base !== null && pr !== null ? base - pr : null
    const reference = ecart ?? ecartPrecedent
    const favorable = reference === null || Math.abs(reference) < 0.005 ? null : cle === 'couts' || cle === 'redevance' ? reference < 0 : reference > 0
    return { cle, prevu: pv, reel: rl, ecart, ecartPart, precedent: pr, ecartPrecedent, favorable }
  })
}

// Charges ligne à ligne (Joseph, 11/12/2026) : les lignes du prévu d'abord, puis celles ajoutées au réalisé ou à
// l'édition précédente ; même lecture que le bilan (un coût qui monte est défavorable). Vide si personne n'a de détail.
export interface LigneBilanCharge extends Omit<LigneBilan, 'cle'> { cle: string; libelle: string; heuresPrevues: number | null; heuresReelles: number | null }
export function bilanCharges(prevu: ChiffresEvenement | null, reel: ChiffresEvenement | null, precedent: ChiffresEvenement | null = null): LigneBilanCharge[] {
  const sources = [prevu, reel, precedent].map((c) => c?.lignes ?? null)
  if (!sources.some((l) => l?.length)) return []
  const ordre: { cle: string; libelle: string }[] = []
  for (const l of sources) for (const x of l ?? []) if (!ordre.some((o) => o.cle === x.cle)) ordre.push({ cle: x.cle, libelle: x.libelle })
  const de = (l: LigneCharge[] | null, cle: string) => (l ? l.find((x) => x.cle === cle) ?? { montant: 0 } as Partial<LigneCharge> : null)
  return ordre.map(({ cle, libelle }) => {
    const [a, b, c] = sources.map((l) => de(l, cle))
    const pv = a ? a.montant ?? 0 : null, rl = b ? b.montant ?? 0 : null, pr = c ? c.montant ?? 0 : null
    const ecart = pv !== null && rl !== null ? rl - pv : null
    const ecartPart = ecart !== null && pv !== null && Math.abs(pv) >= 0.005 ? ecart / Math.abs(pv) : null
    const base = rl ?? pv
    const ecartPrecedent = base !== null && pr !== null ? base - pr : null
    const reference = ecart ?? ecartPrecedent
    const favorable = reference === null || Math.abs(reference) < 0.005 ? null : reference < 0
    return { cle, libelle, prevu: pv, reel: rl, ecart, ecartPart, precedent: pr, ecartPrecedent, favorable,
      heuresPrevues: fini(a?.heures) ? a!.heures! : null, heuresReelles: fini(b?.heures) ? b!.heures! : null }
  })
}
// La charge qui a le plus dépassé son prévu (1 € au moins), pour la ligne courte sous la simulation gardée
export function plusGrosDepassement(prevu: ChiffresEvenement | null, reel: ChiffresEvenement | null): { libelle: string; ecart: number } | null {
  if (!prevu?.lignes || !reel?.lignes) return null
  const pire = bilanCharges(prevu, reel).filter((l) => l.ecart !== null && l.ecart >= 1).sort((x, y) => y.ecart! - x.ecart!)[0]
  return pire ? { libelle: pire.libelle, ecart: pire.ecart! } : null
}

// ── Éditions d'un même événement d'une année à l'autre
// Même événement : même nom, sans tenir compte des majuscules, accents, espaces ni d'une année écrite dans le nom
// (« Fête de la bière 2026 » et « fete de la biere » sont le même événement)
export function cleEvenement(nom: string): string {
  return nom.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\b(19|20)\d{2}\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()
}
// Année de l'édition proposée : celle du jour où la simulation a été gardée, l'année suivante si le mois de l'événement
// est déjà passé ce jour-là (une soirée de juin gardée en novembre est pour l'an prochain)
export function editionParDefaut(creeLe: string, mois?: number | null): number {
  const d = new Date(creeLe)
  const annee = Number.isFinite(d.getTime()) ? d.getFullYear() : new Date().getFullYear()
  return fini(mois) && mois >= 1 && mois <= 12 && mois < d.getMonth() + 1 ? annee + 1 : annee
}
// Édition précédente : même événement, l'année la plus proche avant celle-ci ; à année égale, la plus récente gardée
export interface Edition { id: number; evenement: string; edition: number; creeLe: string }
export function editionPrecedente<T extends Edition>(liste: T[], courante: Pick<Edition, 'id' | 'evenement' | 'edition'>): T | null {
  const cle = cleEvenement(courante.evenement)
  if (!cle) return null
  const avant = liste.filter((x) => x.id !== courante.id && x.edition < courante.edition && cleEvenement(x.evenement) === cle)
  avant.sort((a, b) => b.edition - a.edition || b.creeLe.localeCompare(a.creeLe))
  return avant[0] ?? null
}
