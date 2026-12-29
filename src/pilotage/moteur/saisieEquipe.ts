import { nombre } from '../import/caisse'
import { SEMAINES_PAR_MOIS, type Categorie, type Personne } from './equipe'

// Fiche d'une personne de l'équipe en cours de saisie : champs en texte jusqu'à l'enregistrement
export interface ChampsPersonne {
  id?: number
  poste: string
  categorie: Categorie
  heures: string                       // dans l'unité choisie
  heuresSaisie: 'semaine' | 'mois'
  brutMensuel: string
  primes: { mois: number; montant: string }[]
  hausses: { mois: string; taux: string }[]   // lot 35 : mois « AAAA-MM », hausse en %
  entree: string   // « AAAA-MM », « AAAA-MM-JJ » (au jour près, 29/12/2026) ou vide
  sortie: string
  enveloppe: boolean
  tauxHoraire: string              // extras seulement ; vide pour un poste classique
  extra: boolean
}

const enTexte = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',')

export function champsDepuisPersonne(p: Personne): ChampsPersonne {
  return {
    id: p.id, poste: p.poste, categorie: p.categorie, brutMensuel: enTexte(p.brutMensuel),
    heuresSaisie: p.heuresSaisie ?? 'semaine', heures: enTexte(p.heuresSaisie === 'mois' ? p.heuresHebdo * SEMAINES_PAR_MOIS : p.heuresHebdo),
    primes: p.primes.map((x) => ({ mois: x.mois, montant: enTexte(x.montant) })), entree: p.entree ?? '', sortie: p.sortie ?? '',
    hausses: (p.hausses ?? []).map((h) => ({ mois: h.mois, taux: enTexte(h.taux * 100) })),
    enveloppe: !!p.enveloppe, extra: !!p.tauxHoraire, tauxHoraire: p.tauxHoraire ? enTexte(p.tauxHoraire) : '',
  }
}

// Nouveau poste : « Vendeur 3 » s'il y a déjà deux vendeurs, temps plein
export function nouvellePersonne(equipe: Personne[]): ChampsPersonne {
  const n = equipe.filter((p) => /^vendeur/i.test(p.poste)).length + 1
  return { poste: `Vendeur ${n}`, categorie: 'employe', heures: '35', heuresSaisie: 'semaine', brutMensuel: '', primes: [], hausses: [], entree: '', sortie: '', enveloppe: false, extra: false, tauxHoraire: '' }
}

// Primes d'équipe : une enveloppe sans salarié, versée au mois choisi
export function nouvellesPrimesEquipe(): ChampsPersonne {
  return { poste: 'Primes d’équipe', categorie: 'employe', heures: '0', heuresSaisie: 'semaine', brutMensuel: '0', primes: [{ mois: 12, montant: '' }], hausses: [], entree: '', sortie: '', enveloppe: true, extra: false, tauxHoraire: '' }
}

// Extras (29/10/2026) : heures moyennes au mois, taux horaire brut ; le brut du mois en découle
export function nouveauxExtras(): ChampsPersonne {
  return { poste: 'Extras', categorie: 'employe', heures: '', heuresSaisie: 'mois', brutMensuel: '', primes: [], hausses: [], entree: '', sortie: '', enveloppe: false, extra: true, tauxHoraire: '' }
}

// Date au jour près ou au mois : premier et dernier jour couverts (« AAAA-MM-JJ »)
const premierJour = (d: string) => (d.length >= 10 ? d.slice(0, 10) : `${d.slice(0, 7)}-01`)
const dernierJour = (d: string) => {
  if (d.length >= 10) return d.slice(0, 10)
  const [a, m] = d.split('-').map(Number)
  return `${d.slice(0, 7)}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, '0')}`
}
export { premierJour, dernierJour }

// Dates en base (0067) : une arrivée le 1er et un départ le dernier jour du mois se lisent au mois, comme avant
export const dateEntreeLue = (d: string | null, exacte: boolean) => (!d ? null : exacte && d.slice(8, 10) !== '01' ? d.slice(0, 10) : d.slice(0, 7))
export const dateSortieLue = (d: string | null, exacte: boolean) => (!d ? null : exacte && d.slice(0, 10) !== dernierJour(d.slice(0, 7)) ? d.slice(0, 10) : d.slice(0, 7))
// Dates écrites : au mois, le 1er (comme avant 0067) ; dès qu'une date est au jour près, les deux sont exactes (départ au
// mois = dernier jour du mois). colonne : la colonne dates_exactes existe (migration passée)
export function datesEcrites(p: { entree: string | null; sortie: string | null }, colonne = true): { entree: string | null; sortie: string | null; dates_exactes?: boolean } {
  const exactes = (p.entree?.length ?? 0) >= 10 || (p.sortie?.length ?? 0) >= 10
  if (!exactes) return { entree: p.entree ? `${p.entree.slice(0, 7)}-01` : null, sortie: p.sortie ? `${p.sortie.slice(0, 7)}-01` : null, ...(colonne ? { dates_exactes: false } : {}) }
  return { entree: p.entree ? premierJour(p.entree) : null, sortie: p.sortie ? dernierJour(p.sortie) : null, dates_exactes: true }
}
// Mois et jour choisis séparément à l'écran : jour vide = mois entier
export function avecJour(mois: string, jour: string): string {
  if (!mois) return ''
  if (!jour) return mois.slice(0, 7)
  const max = Number(dernierJour(mois.slice(0, 7)).slice(8, 10))
  return `${mois.slice(0, 7)}-${String(Math.min(max, Math.max(1, Number(jour)))).padStart(2, '0')}`
}

export function lirePersonne(c: ChampsPersonne): { personne: Personne | null; erreurs: string[] } {
  const erreurs: string[] = []
  const lues = c.enveloppe ? 0 : nombre(c.heures)
  const heures = lues === null || Number.isNaN(lues) ? lues : c.heuresSaisie === 'mois' ? lues / SEMAINES_PAR_MOIS : lues
  const tauxHoraire = c.extra ? nombre(c.tauxHoraire) : null
  const brut = c.enveloppe ? 0 : c.extra
    ? (tauxHoraire === null || Number.isNaN(tauxHoraire) || heures === null || Number.isNaN(heures) ? tauxHoraire : tauxHoraire * heures * SEMAINES_PAR_MOIS)
    : nombre(c.brutMensuel)
  if (!c.poste.trim()) erreurs.push(c.enveloppe ? 'Le nom des primes est à renseigner.' : 'Le poste est à renseigner.')
  // Les extras additionnent plusieurs personnes : jusqu'à 150 heures par semaine
  const max = c.extra ? 150 : 70
  if (heures === null || Number.isNaN(heures) || heures < 0 || heures > max) {
    erreurs.push(c.heuresSaisie === 'mois' ? `Les heures par mois sont à renseigner (entre 0 et ${Math.round(max * SEMAINES_PAR_MOIS)}).` : `Les heures par semaine sont à renseigner (entre 0 et ${max}).`)
  }
  if (c.extra && (tauxHoraire === null || Number.isNaN(tauxHoraire) || tauxHoraire <= 0 || tauxHoraire >= 1000)) erreurs.push('Le taux horaire brut est à renseigner.')
  else if (brut === null || Number.isNaN(brut) || brut < 0) erreurs.push(c.categorie === 'gerant_tns' ? 'La rémunération mensuelle est à renseigner.' : 'Le salaire brut mensuel est à renseigner.')
  const primes = c.primes.map((x) => ({ mois: x.mois, montant: nombre(x.montant) }))
  // Une prime laissée vide est ignorée
  if (primes.some((x) => x.montant !== null && (Number.isNaN(x.montant) || x.montant < 0))) erreurs.push('Le montant d’une prime est illisible.')
  if (c.enveloppe && !primes.some((x) => x.montant)) erreurs.push('Le montant d’au moins une prime est à renseigner.')
  // Hausse laissée vide : ignorée ; une baisse reste possible, jusqu'à −50 %
  const hausses = c.enveloppe ? [] : (c.hausses ?? []).map((h) => ({ mois: h.mois, taux: nombre(h.taux) }))
  if (hausses.some((h) => h.taux !== null && (Number.isNaN(h.taux) || h.taux < -50 || h.taux > 100))) erreurs.push('Une hausse de salaire est illisible (entre −50 % et 100 %).')
  if (c.entree && c.sortie && dernierJour(c.sortie) < premierJour(c.entree)) erreurs.push('Le départ est avant l’arrivée.')
  if (erreurs.length) return { personne: null, erreurs }
  return {
    personne: {
      id: c.id, poste: c.poste.trim(), categorie: c.categorie, heuresHebdo: heures!, brutMensuel: brut!,
      primes: primes.filter((x) => x.montant).map((x) => ({ mois: x.mois, montant: x.montant! })),
      entree: c.entree || null, sortie: c.sortie || null,
      ...(hausses.some((h) => h.taux) ? { hausses: hausses.filter((h) => h.taux).map((h) => ({ mois: h.mois, taux: Math.round(h.taux! * 100) / 10_000 })).sort((a, b) => a.mois.localeCompare(b.mois)) } : {}),
      ...(c.heuresSaisie === 'mois' && !c.enveloppe ? { heuresSaisie: 'mois' as const } : {}),
      ...(c.enveloppe ? { enveloppe: true } : {}),
      ...(c.extra ? { tauxHoraire: tauxHoraire! } : {}),
    },
    erreurs,
  }
}
