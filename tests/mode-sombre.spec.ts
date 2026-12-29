import { expect, test } from '@playwright/test'
import { COMPTE, simulerSupabase, type OptionsSimulation } from './supabase-simule'
import { magasinFictif } from './pilotage/donnees-fictives'
import { simulerPilotage, type MagasinSimule } from './pilotage/supabase-simule'

// Mode sombre de l'appareil (Joseph, 29/12/2026 : colonne figée des tableaux en blanc, texte illisible sous Chrome) :
// les couleurs calculées dans le code suivent le mode, pas seulement celles des feuilles de style.
const NOM = 'Annecy Test'
const magasins: MagasinSimule[] = [{ magasin: NOM, statut: 'en_discussion', hypotheses: magasinFictif, base: magasinFictif, ajustements: {}, maj_le: '2026-10-20T09:30:00Z' }]
const franchise: OptionsSimulation = { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: [NOM] } }

test('en mode sombre, la colonne figée des tableaux reste sombre et lisible', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await simulerSupabase(page, franchise)
  await simulerPilotage(page, { magasins, role: 'franchise', parametres: { tauxRedevance: 0.02, tauxPublicite: 0.01 } })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  await page.goto(`./#/magasins/${encodeURIComponent(NOM)}?vue=chiffres&partie=simulateurs&sim=prix_fut`)
  const tableau = page.getByRole('table', { name: 'Ce que paie le prix d’un fût' })
  const cellule = tableau.getByRole('cell', { name: 'Achat du fût' })
  await expect(cellule).toBeVisible()
  const { fond, texte } = await cellule.evaluate((c) => ({ fond: getComputedStyle(c).backgroundColor, texte: getComputedStyle(c).color }))
  expect(fond).toBe('rgb(49, 46, 46)')
  expect(texte).toBe('rgb(242, 242, 240)')
  const titre = await tableau.getByRole('columnheader', { name: 'Dans le prix d’un fût' }).evaluate((c) => getComputedStyle(c).color)
  expect(titre).toBe('rgb(180, 180, 186)')
})
