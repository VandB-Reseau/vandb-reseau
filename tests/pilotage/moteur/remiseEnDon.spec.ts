import { expect, test } from '@playwright/test'
import { simulerExterieur, type ContratExterieur } from '../../../src/pilotage/moteur/boiteOutils'
import { parametresParDefaut } from '../../../src/pilotage/moteur/parametres'

// Remise en don et achat du CO2 saisi (Joseph, 16/12/2026). Chiffres fictifs vérifiés à la main.
const proche = (v: number | null | undefined, attendu: number, chiffres = 4) => expect(v).toBeCloseTo(attendu, chiffres)
const p = parametresParDefaut // redevance 2 %, publicité 1 %

// Fût à 83 € TTC (69,17 € HT), acheté 42 €, 40 fûts ; remise de 10 € TTC par fût (8,33 € HT)
const contrat: ContratExterieur = {
  futs: 40, prixVente: 83 / 1.2, remise: 0, prixAchat: 42, co2: 0, gobelets: 0, tireuse: 'parc', prixTireuse: 0, dureeTireuse: 5, entretien: 0,
  livraisons: 0, km: 0, prixKm: 0, heures: 0, coutHoraire: 0, don: { type: 'aucun', montant: 0, futs: 0, cerfa: false },
}

test('remise en don : plein prix facturé, don TTC, 60 % de réduction, comparé à la remise commerciale', () => {
  const sans = simulerExterieur(contrat, p, true)
  const r = simulerExterieur({ ...contrat, remiseEnDon: { parFut: 10 / 1.2, tva: 0.2, plafond: 20_000 } }, p, true)
  // CA inchangé : 40 × 69,17 = 2 766,67 €
  proche(r.ca, sans.ca)
  // Don : 40 × 10 € = 400 € ; réduction 240 € ; coût réel 160 €
  proche(r.remiseEnDon.parFut, 10); proche(r.remiseEnDon.valeur, 400); proche(r.remiseEnDon.reduction, 240); proche(r.remiseEnDon.cout, 160)
  proche(sans.gain - r.gain, 160)
  proche(r.geste.coutGain, 160)
  // Même remise en commercial : 40 × 8,33 × 0,97 = 323,33 € ; économie 163,33 €
  proche(r.remiseEnDon.coutRemise, 323.3333); proche(r.remiseEnDon.economie, 163.3333)
  const commercial = simulerExterieur({ ...contrat, remise: 10 / 1.2 }, p, true)
  proche(sans.gain - commercial.gain, 323.3333)
})

test('remise en don : au-delà du plafond, plus de réduction', () => {
  const r = simulerExterieur({ ...contrat, remiseEnDon: { parFut: 10 / 1.2, tva: 0.2, plafond: 300 } }, p, true)
  // 400 € donnés, 300 € sous le plafond : réduction 180 €, coût 220 €
  proche(r.remiseEnDon.horsPlafond, 100); proche(r.remiseEnDon.reduction, 180); proche(r.remiseEnDon.cout, 220)
  proche(simulerExterieur(contrat, p, true).gain - r.gain, 220)
})

test('bouteille de CO2 : le prix d’achat saisi remplace la marge', () => {
  const r = simulerExterieur({ ...contrat, co2Bouteilles: { enPlace: 2, vendues: 3, prixTTC: 40, marge: 0.4, tva: 0.2, achat: 22 } }, p, true)
  // 3 × 40 ÷ 1,2 = 100 € HT ; achat 3 × 22 = 66 € ; marge 34 €
  proche(r.co2.ca, 100); proche(r.co2.achat, 66); proche(r.co2.marge, 34)
})
