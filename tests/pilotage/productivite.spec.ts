import { expect, test, type Page } from '@playwright/test'
import { COMPTE, simulerSupabase, textesTropPetits, type OptionsSimulation } from '../supabase-simule'
import { magasinFictif } from './donnees-fictives'
import { simulerPilotage, zonesTropPetites, type MagasinSimule } from './supabase-simule'

// Productivité et frais de personnel (Joseph, 01/01/2027). Données fictives ; calculs vérifiés dans tests/pilotage/moteur/productivite.spec.ts.
const NOM = 'Annecy Test'
const magasins: MagasinSimule[] = [{ magasin: NOM, statut: 'en_discussion', hypotheses: magasinFictif, base: magasinFictif, ajustements: {}, maj_le: '2026-10-20T09:30:00Z' }]
const franchise: OptionsSimulation = { acces: { role: 'franchise', franchise: 'Paul MULTI', magasins: [NOM] } }
const grille = { coutHoraire: 20, productivite: [{ partBar: 0.53, cible: 95 }, { partBar: 0.46, cible: 102 }, { partBar: 0, cible: 117 }] }

async function connecter(page: Page) {
  await simulerSupabase(page, franchise)
  const ecritures = await simulerPilotage(page, { magasins, role: 'franchise', parametres: { tauxRedevance: 0.02, tauxPublicite: 0.01, simulateurs: grille } })
  await page.goto('./')
  await page.getByLabel('Email').fill(COMPTE.email)
  await page.getByLabel('Mot de passe').fill(COMPTE.motDePasse)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('heading', { level: 1 }).first().waitFor()
  return ecritures
}
const phrase = (page: Page) => page.getByRole('status').first()

test('Productivité : CA des 12 mois, équipe, extras, cible selon la part du bar', async ({ page, isMobile }) => {
  const erreurs: string[] = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  const ecritures = await connecter(page)
  await page.goto(`./#/magasins/${encodeURIComponent(NOM)}?vue=chiffres&partie=simulateurs&sim=productivite`)
  await expect(page.getByRole('heading', { name: 'Productivité et frais de personnel' }).first()).toBeVisible()
  // CA annuel réparti : 12 mois égaux à 20 000 € si le budget n'a pas de saisonnalité, sinon sa saisonnalité ; le total reste 240 000 €
  await page.getByLabel('CA HT de l’année à répartir').fill('240000')
  await page.getByLabel('CA HT de l’année à répartir').blur()
  await page.getByRole('button', { name: 'Répartir sur les mois' }).click()
  const tableau = page.getByRole('table', { name: 'Productivité mois par mois' })
  await expect(tableau.getByRole('row').last()).toContainText(/Année\s*240\s000\s€/)
  // Part du bar à 0 : cible la plus haute de la grille, 117 €
  await page.getByLabel('Part du bar dans le CA').fill('0')
  await page.getByLabel('Part du bar dans le CA').blur()
  await expect(phrase(page)).toContainText(/Productivité \d{4} : .* de frais de personnel pour 240\s000\s€ de CA HT, soit .* € de CA HT par heure \(cible 117\s€\)/)
  // Extras dans l'équipe : 6 h par semaine en décembre seulement (26 h du mois), au taux horaire brut
  await expect(page.getByLabel('Heures d’extras en décembre')).toHaveCount(0)
  await page.getByRole('button', { name: 'Ajouter des extras' }).click()
  await page.getByLabel('Heures par semaine de Extras').fill('6')
  await page.getByLabel('Heures par semaine de Extras').blur()
  await expect(page.getByLabel('Taux horaire brut de Extras')).not.toHaveValue('')
  await page.getByLabel('Arrivée de Extras').click()
  await page.getByRole('option', { name: 'Décembre' }).click()
  await expect(tableau.getByRole('row').filter({ hasText: 'Décembre' })).toContainText('dont 26 d’extras')
  await expect(tableau.getByRole('row').filter({ hasText: 'Novembre' })).not.toContainText('extras')
  await page.getByRole('button', { name: 'Retirer Extras' }).click()
  // Une personne de plus, puis retirée
  const lignes = await page.getByRole('button', { name: /^Retirer / }).count()
  await page.getByRole('button', { name: 'Ajouter une personne' }).click()
  await expect(page.getByRole('button', { name: /^Retirer / })).toHaveCount(lignes + 1)
  await page.getByRole('button', { name: /^Retirer / }).last().click()
  await expect(page.getByRole('button', { name: /^Retirer / })).toHaveCount(lignes)
  await expect(page.getByRole('img', { name: 'CA HT et frais de personnel par mois' })).toBeVisible()
  expect(await textesTropPetits(page)).toEqual([])
  if (isMobile) expect(await zonesTropPetites(page)).toEqual([])
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await expect(page.getByText('Enregistrée', { exact: true })).toBeVisible()
  expect(ecritures.find((e) => e.table === 'simulations' && e.methode === 'POST')?.corps).toMatchObject({ type: 'productivite' })
  expect(erreurs).toEqual([])
})
