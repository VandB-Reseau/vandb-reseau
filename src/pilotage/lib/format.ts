// Montants arrondis à l'euro (« 640 000 € ») ou en milliers (« 640 k€ ») dans les tableaux serrés
const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, signDisplay: 'negative' })
const centimes = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const kilo = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0, signDisplay: 'negative' })
const pourcent = new Intl.NumberFormat('fr-FR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'negative' })

// Vague 8 (103A) : un seul format de nombre, signe moins typographique (−) et non trait d'union
export const moins = (t: string) => t.replace(/^-/, '−').replace(/(\s|\()-(?=\d)/g, '$1−')
export const montant = (v: number) => moins(euros.format(v))
export const panier = (v: number) => moins(centimes.format(v)) // panier moyen, au centime
// Lot 38 (D4) : cartes et phrases en k€, une décimale sous 10 k€ (« 7,4 k€ ») ; les tableaux restent à l'euro
const kiloFin = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, signDisplay: 'negative' })
const ecartKilo = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0, signDisplay: 'exceptZero' })
const ecartKiloFin = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, signDisplay: 'exceptZero' })
export const milliers = (v: number) => moins(`${(Math.abs(v) < 9_950 ? kiloFin : kilo).format(Math.abs(v) < 9_950 ? Math.round(v / 100) / 10 : v / 1000)} k€`)
export const ecartMilliers = (v: number) => moins(`${(Math.abs(v) < 9_950 ? ecartKiloFin : ecartKilo).format(Math.abs(v) < 9_950 ? Math.round(v / 100) / 10 : v / 1000)} k€`)
export const taux = (v: number) => moins(pourcent.format(v))
// Seuil rond (« 15 % ») : décimale seulement si elle compte (lot 40, règles de calcul)
const pourcentCourt = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 })
export const tauxCourt = (v: number) => moins(pourcentCourt.format(v))

export const MOIS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']
export const MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

// Fiche d'un magasin, à une partie précise si demandée (lot 36 : chaque partie a son adresse)
// Fusion avec l'app réseau : le budget et le suivi d'un magasin sont l'onglet « Budget » de sa fiche
// Refonte (Joseph, 09/11/2026, 3A) : le suivi et les saisies sont dans l'onglet Chiffres de la fiche, le budget dans l'onglet Budget
// (liste recopiée de lib/navigation pour garder ce fichier sans dépendance : le moteur le lit hors navigateur)
const PARTIES_BUDGET = ['budget', 'visualiser', 'echanges', 'depart', 'ventes', 'calendrier', 'investissements', 'equipe', 'fraisBudget', 'resultat', 'tresoBudget', 'travaux']
// Joseph (11/12/2026) : les simulateurs ne sont plus un onglet de la fiche, mais la page Simulateurs du menu
export const lienMagasin = (nom: string, partie = 'synthese') => partie === 'simulateurs' ? `/simulateurs?magasin=${encodeURIComponent(nom)}`
  : `/magasins/${encodeURIComponent(nom)}?vue=${PARTIES_BUDGET.includes(partie) ? 'budget' : 'chiffres'}&partie=${encodeURIComponent(partie)}`

// Instant ISO en heure locale : « 21/10 à 14h32 »
export function dateHeure(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const deux = (n: number) => String(n).padStart(2, '0')
  return `${deux(d.getDate())}/${deux(d.getMonth() + 1)} à ${d.getHours()}h${deux(d.getMinutes())}`
}

// Montant saisi remis en forme à la sortie du champ : « 60000 » → « 60 000 », « 1250,5 » → « 1 250,5 » ; illisible ou vide : tel quel
const saisie = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2, useGrouping: true })
const saisie3 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3, useGrouping: true })
// decimales : 3 pour les barèmes au millième (indemnité kilométrique)
export function enChiffres(v: number, decimales: 2 | 3 = 2): string { return (decimales === 3 ? saisie3 : saisie).format(v).replace(/[\u202f\u00a0]/g, ' ') }
export function miseEnForme(texte: string, lire: (s: string) => number | null): string {
  const v = lire(texte)
  return v === null || Number.isNaN(v) ? texte : enChiffres(v)
}

// Écarts signés : « +2 000 € », « −1,5 % », « +0,8 pt »
const ecartEuros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, signDisplay: 'exceptZero' })
const ecartPourcent = new Intl.NumberFormat('fr-FR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const ecartNombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0, signDisplay: 'exceptZero' })
const ecartPoints = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' })
export const ecartMontant = (v: number) => ecartEuros.format(Math.round(v))
export const ecartTaux = (v: number) => ecartPourcent.format(v)
export const ecartChiffres = (v: number) => ecartNombre.format(Math.round(v)).replace(/[  ]/g, ' ')
export const ecartPts = (v: number) => `${ecartPoints.format(v * 100)} pt`
// Tableaux en k€ (lot 27) : une décimale au plus, sans unité dans la cellule (l'en-tête dit « En k€ »)
const enKilo = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })
export const enMilliers = (v: number) => enKilo.format(Math.round(v / 100) / 10 || 0).replace(/[  ]/g, ' ')
// Libellé d'un quadrimestre de colonne : « Janv. – avr. »
export const QUADRIMESTRES_COURTS = ['Janv. – avr.', 'Mai – août', 'Sept. – déc.']
