import type { ParametresReseau } from './types'

// Bilan d'un événement (Joseph, 29/11/2026) : une simulation gardée d'un événement (soirée, contrat extérieur, gros marché,
// dimanche ou jour férié) se compare, une fois l'événement passé, au réalisé saisi, et à l'édition précédente du même
// événement quand il revient chaque année. Fonctions pures, montants HT, testées dans tests/pilotage/moteur/bilanEvenement.spec.ts.
//
// Quatre chiffres, les mêmes pour tous les simulateurs d'événement :
//   CA HT, marge (CA − achats), coûts de l'événement (tout ce que le simulateur retire d'autre : personnel, location,
//   tireuse, livraisons, don net de la réduction d'impôt…), résultat = marge − redevance et publicité − coûts.
// Le prévu est relevé sur le simulateur au moment de « Garder » ; le réalisé se saisit en CA HT, taux de marge et coûts HT.

export interface ChiffresEvenement { ca: number; marge: number; couts: number; resultat: number }
// Réalisé saisi ; « prevu » seulement pour une simulation gardée avant le bilan (ses chiffres n'avaient pas été relevés)
export interface RealiseSaisi { ca: number; tauxMarge: number; couts: number; note?: string; prevu?: { ca: number; tauxMarge: number; couts: number } }

type Redevances = Pick<ParametresReseau, 'tauxRedevance' | 'tauxPublicite'>
const fini = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const pos = (v: number) => (fini(v) && v > 0 ? v : 0)

// Prévu relevé sur un simulateur : la redevance qu'il a retirée est connue, les coûts s'en déduisent pour que
// marge − redevance − coûts retombe exactement sur son résultat
export function prevuDuSimulateur(x: { ca: number; marge: number; redevance: number; resultat: number }): ChiffresEvenement {
  return { ca: x.ca, marge: x.marge, couts: x.marge - x.redevance - x.resultat, resultat: x.resultat }
}

// Chiffres d'une saisie (réalisé, ou prévu repris à la main) : marge = CA × taux, redevance et publicité sur le CA
export function chiffresSaisis(s: { ca: number; tauxMarge: number; couts: number }, p: Redevances): ChiffresEvenement {
  const ca = pos(s.ca), marge = ca * (fini(s.tauxMarge) ? s.tauxMarge : 0), couts = pos(s.couts)
  return { ca, marge, couts, resultat: marge - ca * (p.tauxRedevance + p.tauxPublicite) - couts }
}

// Prévu d'une simulation gardée : relevé au moment de garder, sinon repris à la main avec le réalisé, sinon inconnu
export function lirePrevu(donnees: Record<string, unknown>, realise: RealiseSaisi | null, p: Redevances): ChiffresEvenement | null {
  const v = donnees._prevu as Partial<ChiffresEvenement> | undefined
  if (v && fini(v.ca) && fini(v.marge) && fini(v.couts) && fini(v.resultat)) return { ca: v.ca, marge: v.marge, couts: v.couts, resultat: v.resultat }
  return realise?.prevu ? chiffresSaisis(realise.prevu, p) : null
}
export function lireRealise(v: unknown): RealiseSaisi | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Partial<RealiseSaisi>
  if (!fini(r.ca) || !fini(r.tauxMarge) || !fini(r.couts)) return null
  const pr = r.prevu
  return {
    ca: r.ca, tauxMarge: r.tauxMarge, couts: r.couts, note: typeof r.note === 'string' ? r.note : undefined,
    prevu: pr && fini(pr.ca) && fini(pr.tauxMarge) && fini(pr.couts) ? { ca: pr.ca, tauxMarge: pr.tauxMarge, couts: pr.couts } : undefined,
  }
}

// Lignes du bilan : prévu, réalisé, écart (réalisé − prévu, en euros et en part du prévu), et l'édition précédente
// avec l'écart du réalisé à elle. Taux de marge en part du CA ; écart du taux en points. Un coût qui monte est défavorable.
export type CleBilan = 'ca' | 'marge' | 'taux' | 'couts' | 'resultat'
export interface LigneBilan {
  cle: CleBilan; prevu: number | null; reel: number | null; ecart: number | null; ecartPart: number | null
  precedent: number | null; ecartPrecedent: number | null; favorable: boolean | null
}
const tauxDe = (c: ChiffresEvenement | null) => (c && c.ca > 0 ? c.marge / c.ca : null)
export function bilanEvenement(prevu: ChiffresEvenement | null, reel: ChiffresEvenement | null, precedent: ChiffresEvenement | null = null): LigneBilan[] {
  const valeur = (c: ChiffresEvenement | null, k: CleBilan) => (!c ? null : k === 'taux' ? tauxDe(c) : c[k])
  return (['ca', 'marge', 'taux', 'couts', 'resultat'] as CleBilan[]).map((cle) => {
    const pv = valeur(prevu, cle), rl = valeur(reel, cle), pr = valeur(precedent, cle)
    const ecart = pv !== null && rl !== null ? rl - pv : null
    const ecartPart = ecart !== null && cle !== 'taux' && pv !== null && Math.abs(pv) >= 0.005 ? ecart / Math.abs(pv) : null
    // Écart à l'édition précédente : du réalisé, ou du prévu tant que rien n'est saisi
    const base = rl ?? pv
    const ecartPrecedent = base !== null && pr !== null ? base - pr : null
    const reference = ecart ?? ecartPrecedent
    const favorable = reference === null || Math.abs(reference) < 0.005 ? null : cle === 'couts' ? reference < 0 : reference > 0
    return { cle, prevu: pv, reel: rl, ecart, ecartPart, precedent: pr, ecartPrecedent, favorable }
  })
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
