import { expect, test } from '@playwright/test'
import { plafondMecenat, prixFutMarche, simulerExterieur, type ContratExterieur } from '../../../src/pilotage/moteur/boiteOutils'
import { parametresParDefaut } from '../../../src/pilotage/moteur/parametres'

// Plafond du mécénat (Joseph, 29/12/2026) : 20 000 € de dons ou 0,5 % du CA HT, le plus élevé, sur chaque don des
// simulations. Chiffres fictifs vérifiés à la main.
const proche = (v: number | null | undefined, attendu: number) => expect(v).toBeCloseTo(attendu, 4)
const p = parametresParDefaut

test('plafond : 20 000 € de dons, ou 0,5 % du CA HT s’il est plus haut', () => {
  proche(plafondMecenat(0), 20_000)
  proche(plafondMecenat(1_500_000), 20_000) // 0,5 % = 7 500 €
  proche(plafondMecenat(6_000_000), 30_000)
})

const contrat: ContratExterieur = {
  futs: 40, prixVente: 83 / 1.2, remise: 0, prixAchat: 42, co2: 0, gobelets: 0, tireuse: 'parc', prixTireuse: 0, dureeTireuse: 5, entretien: 0,
  livraisons: 0, km: 0, prixKm: 0, heures: 0, coutHoraire: 0, don: { type: 'argent', montant: 25_000, futs: 0, cerfa: true },
}

test('contrat extérieur : le don au-delà du plafond n’ouvre pas de réduction', () => {
  const r = simulerExterieur({ ...contrat, plafondMecenat: 20_000 }, p, true)
  // 25 000 € donnés : 20 000 € retenus, réduction 12 000 €, coût 13 000 €
  proche(r.don.horsPlafond, 5_000); proche(r.don.reduction, 12_000); proche(r.don.cout, 13_000)
  // Sans plafond transmis : réduction pleine (compatibilité)
  proche(simulerExterieur(contrat, p, true).don.reduction, 15_000)
})

test('contrat extérieur : don et remise en don partagent le même plafond', () => {
  const r = simulerExterieur({ ...contrat, don: { ...contrat.don, montant: 19_800 }, remiseEnDon: { parFut: 10 / 1.2, tva: 0.2, plafond: 20_000 }, plafondMecenat: 20_000 }, p, true)
  // 19 800 € + 400 € = 20 200 € : 200 € de la remise en don au-delà
  proche(r.don.horsPlafond, 0); proche(r.remiseEnDon.horsPlafond, 200); proche(r.remiseEnDon.reduction, 120)
})

test('prix du fût d’un gros marché : billet en don plafonné', () => {
  const x = { futs: 100, prixAchat: 50, couts: [], tva: 0.2, billet: { type: 'don' as const, montant: 30_000, cerfa: true }, marge: { mode: 'taux' as const, valeur: 0.1 } }
  const r = prixFutMarche({ ...x, plafondMecenat: 20_000 }, p)
  proche(r.billet.horsPlafond, 10_000); proche(r.billet.reduction, 12_000); proche(r.billet.cout, 18_000)
  proche(prixFutMarche({ ...x, billet: { ...x.billet, cerfa: false }, plafondMecenat: 20_000 }, p).billet.reduction, 0)
})
