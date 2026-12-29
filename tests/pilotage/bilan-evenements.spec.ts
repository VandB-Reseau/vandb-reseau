import { expect, test, type Page } from '@playwright/test'
import { COMPTE, simulerSupabase, textesTropPetits, type OptionsSimulation } from '../supabase-simule'
import { magasinFictif } from './donnees-fictives'
import { simulerPilotage, zonesTropPetites, type MagasinSimule, type OptionsSimulation as OptionsPilotage, type SimulationSimulee } from './supabase-simule'

// Bilan des événements (Joseph, 29/11/2026) : réalisé saisi après l'événement, comparé au prévu et à l'édition de l'an
// passé. Données fictives uniquement.
const NOM = 'Annecy Test'
const magasins: MagasinSimule[] = [{ magasin: NOM, statut: 'en_discussion', hypotheses: magasinFictif, base: magasinFictif, ajustements: {}, maj_le: '2026-10-20T09:30:00Z' }]
const auteur = { auteur: 'autre', auteur_role: 'franchise', auteur_nom: 'Paul MULTI' }
// Édition 2025, réalisé saisi : 1 500 × 60 % = 900 − 45 − 400 = 455 €
const edition2025: SimulationSimulee = {
  id: 3, store_name: NOM, type: 'soiree', nom: 'Fête de la bière en juin', donnees: { nom: 'Fête de la bière', mois: 6 }, resume: 'Gain de 500 €.', ...auteur, cree_le: '2025-04-10T08:00:00Z',
  evenement: 'Fête de la bière', edition: 2025, realise: { ca: 1500, tauxMarge: 0.6, couts: 400 }, realise_nom: 'Paul MULTI', realise_le: '2025-06-30T08:00:00Z',
}
// Édition 2026, gardée avec son prévu relevé : CA 2 000, marge 1 200, coûts 500, résultat 640 €
const edition2026: SimulationSimulee = {
  id: 4, store_name: NOM, type: 'soiree', nom: 'Fête de la bière 2026', donnees: { nom: 'Fête de la bière', mois: 6, _prevu: { ca: 2000, marge: 1200, couts: 500, resultat: 640 } }, resume: 'Gain de 640 €.', ...auteur, cree_le: '2026-04-10T08:00:00Z',
}
// Gardée avant le bilan : pas de prévu relevé
const ancienne: SimulationSimulee = { id: 5, store_name: NOM, type: 'exterieur', nom: 'Club de rugby', donnees: { nom: 'Club de rugby' }, resume: 'Gain de 300 €.', ...auteur, cree_le: '2026-02-01T08:00:00Z' }
const embauche: SimulationSimulee = { id: 6, store_name: NOM, type: 'embauche', nom: 'Vendeur d’été', donnees: {}, resume: '', ...auteur, cree_le: '2026-03-01T08:00:00Z' }
const franchise: OptionsSimulation = { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: [NOM] } }

async function connecter(page: Page, pilotage: OptionsPilotage, vue = 'vue=evenements') {
  await simulerSupabase(page, franchise)
  const ecritures = await simulerPilotage(page, { magasins, role: 'franchise', ...pilotage })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  await page.goto(`./#/magasins/${encodeURIComponent(NOM)}?${vue}`)
  return ecritures
}
const liste = (page: Page) => page.getByRole('region', { name: 'Simulations gardées' })
// Onglet Événements (Joseph, 11/12/2026) : tableau sur PC, lignes sur téléphone
const evenements = (page: Page) => page.getByRole('region', { name: 'Événements du magasin' })
const ligneDe = (page: Page, isMobile: boolean, texte: string) => evenements(page).getByRole(isMobile ? 'listitem' : 'row').filter({ hasText: texte })

test.beforeEach(async ({ page }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  ;(page as unknown as { erreurs: string[] }).erreurs = erreurs
})
test.afterEach(async ({ page }) => {
  expect((page as unknown as { erreurs: string[] }).erreurs, 'aucune erreur JavaScript').toEqual([])
})

test('réalisé saisi après l’événement : comparé au prévu et à l’édition de l’an passé', async ({ page, isMobile }) => {
  const ecritures = await connecter(page, { simulations: [edition2026, edition2025, embauche] })
  // Seuls les événements sont dans l'onglet ; l'édition 2025 affiche son réalisé
  await expect(evenements(page)).toContainText('Fête de la bière')
  await expect(evenements(page)).not.toContainText('Vendeur d’été')
  await expect(ligneDe(page, isMobile, 'Réalisé 2025')).toContainText(/Réalisé 2025 : résultat 455\s€/)
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])

  await page.getByRole('button', { name: 'Saisir le réalisé de Fête de la bière 2026' }).click()
  const panneau = page.getByRole('dialog', { name: /Bilan/ })
  await expect(panneau.getByLabel('Événement', { exact: true })).toHaveValue('Fête de la bière')
  await expect(panneau.getByLabel('Année de l’édition')).toHaveValue('2026')
  // Réalisé prérempli du prévu, puis corrigé : 1 800 × 55 % = 990 − 54 − 620 = 316 €
  await expect(panneau.getByLabel('Réalisé : CA HT de l’événement')).toHaveValue(/2\s?000/)
  await panneau.getByLabel('Réalisé : CA HT de l’événement').fill('1800')
  await panneau.getByLabel('Réalisé : taux de marge').fill('55')
  await panneau.getByLabel('Réalisé : coûts HT').fill('620')
  await panneau.getByLabel('Ce qu’on retient').fill('Pluie à 21 h, moins de monde')
  const tableau = panneau.getByRole('table', { name: 'Prévu, réalisé et édition précédente' })
  await expect(tableau.getByRole('columnheader')).toHaveText(['', 'Prévu', 'Réalisé', 'Écart', '2025', 'Écart à 2025'])
  await expect(tableau.getByRole('row').filter({ hasText: 'Résultat' })).toHaveText(/Résultat640\s€316\s€−\s?324\s€455\s€−\s?139\s€/)
  await expect(tableau.getByRole('row').filter({ hasText: 'CA HT' })).toHaveText(/2\s000\s€1\s800\s€−\s?200\s€1\s500\s€\+\s?300\s€/)
  await expect(panneau.getByRole('status')).toContainText(/Résultat réalisé 316\s€, −\s?324\s€ par rapport au prévu .* par rapport à 2025/)
  if (isMobile) for (const b of await panneau.getByRole('button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  expect(await textesTropPetits(page)).toEqual([])

  await panneau.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(panneau).toHaveCount(0)
  const patch = ecritures.find((e) => e.table === 'simulations' && e.methode === 'PATCH')!
  expect(patch.corps).toEqual({ evenement: 'Fête de la bière', edition: 2026, realise: { ca: 1800, tauxMarge: 0.55, couts: 620, note: 'Pluie à 21 h, moins de monde' } })
  const ligne = ligneDe(page, isMobile, 'Réalisé 2026')
  await expect(ligne).toContainText(/Réalisé 2026 : résultat 316\s€, −\s?324\s€ par rapport au prévu · 2025 : 455\s€/)
  await expect(ligne.getByRole('button', { name: 'Ouvrir Fête de la bière 2026' })).toBeVisible()
})

test('simulation gardée avant le bilan : le prévu se reprend à la main', async ({ page }) => {
  const ecritures = await connecter(page, { simulations: [ancienne] })
  await page.getByRole('button', { name: 'Saisir le réalisé de Club de rugby' }).click()
  const panneau = page.getByRole('dialog', { name: /Bilan/ })
  await expect(panneau.getByRole('region', { name: 'Prévu' })).toBeVisible()
  await panneau.getByLabel('Prévu : CA HT de l’année').fill('3000')
  await panneau.getByLabel('Prévu : taux de marge').fill('40')
  await panneau.getByLabel('Prévu : coûts HT').fill('600')
  await panneau.getByLabel('Réalisé : CA HT de l’année').fill('2500')
  await panneau.getByLabel('Réalisé : taux de marge').fill('40')
  await panneau.getByLabel('Réalisé : coûts HT').fill('600')
  // Prévu 1 200 − 90 − 600 = 510 ; réalisé 1 000 − 75 − 600 = 325
  await expect(panneau.getByRole('table').getByRole('row').filter({ hasText: 'Résultat' })).toHaveText(/Résultat510\s€325\s€−\s?185\s€/)
  await expect(panneau.getByText('Pas encore d’édition précédente de « Club de rugby » gardée pour ce magasin.')).toBeVisible()
  await panneau.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(panneau).toHaveCount(0)
  const patch = ecritures.find((e) => e.table === 'simulations' && e.methode === 'PATCH')!
  expect((patch.corps as { realise: unknown }).realise).toEqual({ ca: 2500, tauxMarge: 0.4, couts: 600, prevu: { ca: 3000, tauxMarge: 0.4, couts: 600 } })
})

test('garder un événement relève son prévu ; avant la mise à jour 0056, pas de bilan', async ({ page }) => {
  const ecritures = await connecter(page, { simulations: [edition2026], sansBilan: true }, 'vue=chiffres&partie=simulateurs&sim=soiree')
  await expect(liste(page)).toContainText('Fête de la bière 2026')
  await expect(page.getByRole('link', { name: /dans le marché extérieur/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(page.getByText('Enregistrée', { exact: true })).toBeVisible()
  const ecrite = ecritures.find((e) => e.table === 'simulations' && e.methode === 'POST')!.corps as { donnees: { _prevu: Record<string, number> } }
  const pv = ecrite.donnees._prevu
  for (const k of ['ca', 'marge', 'couts', 'resultat']) expect(Number.isFinite(pv[k])).toBe(true)
  // Les coûts se déduisent pour retomber sur le résultat du simulateur : marge − 3 % du CA − coûts
  expect(pv.marge - pv.ca * 0.03 - pv.couts).toBeCloseTo(pv.resultat, 6)
  // Charges ligne à ligne relevées (11/12/2026) : leur somme fait les coûts
  const lignes = (pv as unknown as { lignes: { montant: number }[] }).lignes
  expect(lignes.length).toBeGreaterThan(0)
  expect(lignes.reduce((a, l) => a + l.montant, 0)).toBeCloseTo(pv.couts, 6)
})

// Charges ligne à ligne (Joseph, 11/12/2026) : prévu détaillé, réalisé saisi sur les mêmes lignes, heures de l'équipe
// valorisées au coût d'une heure du prévu, redevance et publicité en ligne, plus gros dépassement
const detaillee: SimulationSimulee = {
  id: 7, store_name: NOM, type: 'soiree', nom: 'Soirée Beaujolais', resume: 'Gain de 390 €.', ...auteur, cree_le: '2026-09-01T08:00:00Z', evenement: 'Soirée Beaujolais', edition: 2026,
  // CA 2 000, marge 1 200, redevance 60, charges 750 (sécurité 300, location 150, équipe 300 pour 12 h) → 390 €
  donnees: { nom: 'Soirée Beaujolais', mois: 11, _prevu: { ca: 2000, marge: 1200, couts: 750, resultat: 390, lignes: [
    { cle: 'securite', libelle: 'Sécurité', montant: 300 }, { cle: 'location', libelle: 'Location (matériel, salle)', montant: 150 },
    { cle: 'equipe', libelle: 'Heures de l’équipe en place', montant: 300, heures: 12 },
  ] } },
}

test('charges de l’événement ligne à ligne : prévu, réalisé, heures de l’équipe, plus gros dépassement', async ({ page, isMobile }) => {
  const ecritures = await connecter(page, { simulations: [detaillee] })
  await page.getByRole('button', { name: 'Saisir le réalisé de Soirée Beaujolais' }).click()
  const panneau = page.getByRole('dialog', { name: /Bilan/ })
  const charges = panneau.getByRole('region', { name: 'Réalisé : charges HT' })
  await expect(charges).toContainText(/Charges HT · 750\s€/)
  await expect(panneau.getByLabel('Réalisé : coûts HT')).toHaveCount(0)
  // Réalisé : sécurité 480, location 150, équipe 14 h à 25 € = 350 → 980 ; 1 200 − 60 − 980 = 160
  await panneau.getByLabel('Réalisé : Sécurité', { exact: true }).fill('480')
  await panneau.getByLabel('Réalisé : Heures de l’équipe en place, heures').fill('14')
  await expect(charges).toContainText(/Charges HT · 980\s€/)
  await expect(charges).toContainText(/350\s€ à 25\s€ l’heure/)
  const tableau = panneau.getByRole('table', { name: 'Prévu, réalisé et édition précédente' })
  await expect(tableau.getByRole('row').filter({ hasText: 'Redevance et publicité' })).toHaveText(/60\s€60\s€/)
  await expect(tableau.getByRole('row').filter({ hasText: 'Charges de l’événement' })).toHaveText(/750\s€980\s€\+\s?230\s€/)
  await expect(tableau.getByRole('row').filter({ hasText: 'Sécurité' })).toHaveText(/Sécurité300\s€480\s€\+\s?180\s€/)
  await expect(tableau.getByRole('row').filter({ hasText: 'Heures de l’équipe' })).toHaveText(/\(12 h → 14 h\)300\s€350\s€\+\s?50\s€/)
  await expect(tableau.getByRole('row').filter({ hasText: 'Résultat' })).toHaveText(/Résultat390\s€160\s€−\s?230\s€/)
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
  await panneau.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(panneau).toHaveCount(0)
  const patch = ecritures.find((e) => e.table === 'simulations' && e.methode === 'PATCH')!
  expect((patch.corps as { realise: unknown }).realise).toEqual({ ca: 2000, tauxMarge: 0.6, couts: 980, lignes: [
    { cle: 'securite', libelle: 'Sécurité', montant: 480 }, { cle: 'location', libelle: 'Location (matériel, salle)', montant: 150 },
    { cle: 'equipe', libelle: 'Heures de l’équipe en place', montant: 350, heures: 14 },
  ] })
  await expect(ligneDe(page, isMobile, 'Soirée Beaujolais')).toContainText(/plus gros dépassement : sécurité \+\s?180\s€/)
})

test('simulations gardées : un événement mène à l’onglet Événements', async ({ page }) => {
  await connecter(page, { simulations: [detaillee, embauche] }, 'vue=chiffres&partie=simulateurs&sim=soiree')
  await expect(liste(page).getByRole('link', { name: 'Suivre Vendeur d’été dans le marché extérieur' })).toHaveCount(0)
  await liste(page).getByRole('link', { name: 'Suivre Soirée Beaujolais dans le marché extérieur' }).click()
  await expect(evenements(page)).toContainText('Soirée Beaujolais')
})

test('aucun événement gardé : l’onglet propose d’en simuler un', async ({ page }) => {
  await connecter(page, { simulations: [embauche] })
  await expect(page.getByText('Aucun événement pour l’instant')).toBeVisible()
  await page.getByRole('button', { name: 'Simuler un événement' }).click()
  // Joseph (11/12/2026) : le simulateur s'ouvre dans l'onglet, la fiche reste ouverte ; un bouton ramène à la liste
  await expect(page).toHaveURL(/magasins\/.+vue=evenements&partie=simuler&sim=soiree/)
  await expect(page.getByRole('tab', { name: 'Marché extérieur', selected: true })).toHaveCount(1)
  await expect(liste(page)).toBeVisible()
  await page.getByRole('button', { name: 'Retour aux événements' }).click()
  await expect(page.getByText('Aucun événement pour l’instant')).toBeVisible()
})

// Joseph (11/12/2026) : un clic sur l'événement le rouvre (détail de la simulation, réalisé), et il se supprime
test('un événement se rouvre d’un clic : détail de la simulation, puis le simulateur', async ({ page, isMobile }) => {
  const avecIndicateurs = { ...edition2026, donnees: { ...edition2026.donnees, _indicateurs: [{ libelle: 'Gain de la soirée', valeur: '640 €' }, { libelle: 'Couverts à atteindre', valeur: '80' }] } }
  await connecter(page, { simulations: [avecIndicateurs] })
  await expect(page.getByRole('heading', { name: 'Marché extérieur', level: 2 })).toBeVisible()
  await ligneDe(page, isMobile, 'Fête de la bière').getByText(/Fête de la bière/).first().click()
  const panneau = page.getByRole('dialog', { name: /Bilan/ })
  const simulation = panneau.getByRole('region', { name: 'La simulation' })
  await expect(simulation).toContainText('Gardée par Paul MULTI le 10/04/2026')
  await expect(simulation).toContainText('Gain de 640 €.')
  await expect(simulation).toContainText(/Couverts à atteindre\s*80/)
  // Pas son auteur ni Directeur : pas de suppression
  await expect(panneau.getByRole('button', { name: 'Supprimer' })).toHaveCount(0)
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
  await simulation.getByRole('button', { name: 'Voir dans le simulateur' }).click()
  await expect(page).toHaveURL(/vue=evenements&partie=simuler&sim=soiree$/)
  await expect(page.getByLabel('Nom de l’événement')).toHaveValue('Fête de la bière')
})

test('supprimer un événement : confirmation, puis il disparaît', async ({ page, isMobile }) => {
  const mien = { ...edition2026, auteur: '00000000-0000-0000-0000-000000000001' }
  const ecritures = await connecter(page, { simulations: [mien, edition2025] })
  await page.getByRole('button', { name: 'Saisir le réalisé de Fête de la bière 2026' }).click()
  const panneau = page.getByRole('dialog', { name: /Bilan/ })
  await panneau.getByRole('button', { name: 'Supprimer' }).click()
  const confirmation = page.getByRole('dialog', { name: 'Supprimer cet événement ?' })
  await expect(confirmation).toContainText('« Fête de la bière 2026 » disparaît du magasin')
  await confirmation.getByRole('button', { name: 'Garder' }).click()
  await expect(confirmation).toHaveCount(0)
  expect(ecritures.filter((e) => e.methode === 'DELETE')).toEqual([])
  await panneau.getByRole('button', { name: 'Supprimer' }).click()
  await confirmation.getByRole('button', { name: 'Supprimer' }).click()
  await expect(panneau).toHaveCount(0)
  expect(ecritures.filter((e) => e.table === 'simulations' && e.methode === 'DELETE')).toHaveLength(1)
  await expect(ligneDe(page, isMobile, 'Fête de la bière 2026')).toHaveCount(0)
  await expect(evenements(page)).toContainText('Fête de la bière')
})
